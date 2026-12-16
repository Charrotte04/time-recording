export const KEEP_MERGED = 'keep-merged'

export function splitSource(activity) {
  if (activity.splitFrom!==undefined) return activity.splitFrom??undefined
  const sources = activity.mergeSources??[]
  if (sources.length===0) return undefined
  const [parent,...siblings] = sources.map(splitSource)
  return parent&&siblings.every(source=>source?.id===parent.id)?parent:undefined
}

export function combineActivities(activity, sources) {
  const splitFrom = splitSource({mergeSources:sources})
  return {
    ...activity,
    parts: sources.flatMap(source=>source.parts??[source.title]),
    mergeSources: sources,
    ...(splitFrom?{splitFrom}:{}),
  }
}

export function completedMergeSlots(activity) {
  return [
    ...(activity.marks??[]).map(slot=>({slot})),
    ...Array.from({length:activity.extra??0},()=>({extra:true})),
  ]
}

export function restoreMergedActivities(activity, sources, assignments) {
  const completed = completedMergeSlots(activity)
  const available = new Set(sources.map(source=>source.id))
  if (assignments.length!==completed.length ||
      assignments.some(id=>id!==KEEP_MERGED&&!available.has(id))) {
    throw new Error('请为每个已完成的番茄选择一项活动，或留在合并项。')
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
    const marks = new Set(source.marks??[])
    for (let slot=0; slot<source.estimate&&remaining>0; slot++) {
      if (marks.has(slot)) continue
      marks.add(slot)
      remaining--
    }
    return {...source,selected:true,marks:[...marks],extra:(source.extra??0)+remaining}
  })

  if (kept.length===0) return restored
  const {mergeSources:_sources,...retained} = activity
  const splitFrom = splitSource(activity)
  return [...restored,{
    ...retained,
    selected:true,
    retainedMerge:true,
    ...(splitFrom?{splitFrom}:{}),
    marks:kept.filter(slot=>!slot.extra).map(slot=>slot.slot),
    extra:kept.filter(slot=>slot.extra).length,
  }]
}
