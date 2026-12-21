import {activityPomodoroRounds,updateRoundMarks} from './activityPomodoros.js'

export const KEEP_MERGED = 'keep-merged'

export function incrementalTaskIds(activity) {
  return [...new Set([...(activity.incrementalTaskIds??[]),
    ...(activity.mergeSources??[]).flatMap(incrementalTaskIds)])]
}

export function splitSource(activity) {
  if (activity.splitFrom!==undefined) return activity.splitFrom??undefined
  const sources = activity.mergeSources??[]
  if (sources.length===0) return undefined
  const [parent,...siblings] = sources.map(splitSource)
  return parent&&siblings.every(source=>source?.id===parent.id)?parent:undefined
}

export function combineActivities(activity, sources) {
  const splitFrom = splitSource({mergeSources:sources})
  const taskIds=[...new Set(sources.flatMap(incrementalTaskIds))]
  return {
    ...activity,
    parts: sources.flatMap(source=>source.parts??[source.title]),
    mergeSources: sources,
    ...(taskIds.length?{incrementalTaskIds:taskIds}:{}),
    ...(splitFrom?{splitFrom}:{}),
  }
}

export function completedMergeSlots(activity) {
  return [
    ...activityPomodoroRounds(activity).flatMap(round=>round.marks.map(slot=>
      round.index?{round:round.index,slot}:{slot})),
    ...Array.from({length:activity.extra??0},()=>({extra:true})),
  ]
}

export function restoreMergedActivities(activity, sources, assignments) {
  const completed = completedMergeSlots(activity)
  const available = new Set(sources.map(source=>source.id))
  if (assignments.length!==completed.length ||
      assignments.some(id=>id!==KEEP_MERGED&&!available.has(id))) {
    throw new Error('请为每个已完成的时间格选择一项活动，或留在合并项。')
  }

  const allocated = new Map()
  const kept = []
  completed.forEach((slot,index)=>{
    const destination = assignments[index]
    if (destination===KEEP_MERGED) kept.push(slot)
    else allocated.set(destination,(allocated.get(destination)??0)+1)
  })

  const restored = sources.map(source=>{
    let remaining = allocated.get(source.id)??0
    if (remaining===0) return source
    let updated=source
    for(const round of activityPomodoroRounds(source)){
      const marks=new Set(round.marks)
      for(let slot=0;slot<round.estimate&&remaining>0;slot++){
        if(marks.has(slot))continue
        marks.add(slot)
        remaining--
      }
      updated={...updated,...updateRoundMarks(updated,round.index,[...marks])}
    }
    return {...updated,selected:true,extra:(source.extra??0)+remaining}
  })

  if (kept.length===0) return restored
  const {mergeSources:_sources,...retained} = activity
  const splitFrom = splitSource(activity)
  return [...restored,{
    ...retained,
    selected:true,
    retainedMerge:true,
    ...(splitFrom?{splitFrom}:{}),
    marks:kept.filter(slot=>!slot.extra&&!slot.round).map(slot=>slot.slot),
    ...(activity.estimateRounds?{estimateRounds:activity.estimateRounds.map((round,index)=>({
      ...round,marks:kept.filter(slot=>slot.round===index+1).map(slot=>slot.slot),
    }))}:{}),
    extra:kept.filter(slot=>slot.extra).length,
  }]
}
