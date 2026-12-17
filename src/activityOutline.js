import {splitSource} from './activityMerge.js'

export function outlineRows(activities) {
  const selected = activities.filter(activity=>activity.selected)
  const byId = new Map(selected.map(activity=>[activity.id,activity]))
  const groups = new Map()
  for (const activity of activities) {
    for (const source of [splitSource(activity),activity.outlineGroup]) {
      if (source) groups.set(`split:${source.id}`,{id:`split:${source.id}`,title:source.title,note:source.note,splitGroup:source})
    }
  }

  const siblingsByParent = new Map()
  const attach = (activity,parent) => {
    const key = parent?.id??null
    if (!siblingsByParent.has(key)) siblingsByParent.set(key,[])
    siblingsByParent.get(key).push(activity)
  }
  for (const activity of selected) {
    const source = splitSource(activity)
    const preferred = activity.outlineParentId===undefined&&source?`split:${source.id}`:activity.outlineParentId
    const parent = byId.get(preferred)??groups.get(preferred)
    if (parent?.splitGroup&&!siblingsByParent.has(parent.id)) attach(parent,null)
    attach(activity,parent)
  }

  const rows = []
  const visit = (parent,depth) => {
    const siblings = siblingsByParent.get(parent?.id??null)??[]
    let allocated = 0
    let allDone = siblings.length>0
    siblings.forEach((activity,index)=>{
      const row = {
        activity,parent,depth,
        previous:siblings[index-1],
        next:siblings[index+1],
        hasChildren:siblingsByParent.has(activity.id),
      }
      rows.push(row)
      const children = row.hasChildren?visit(activity,depth+1):null
      row.allocated = children?.allocated??0
      row.done = activity.done??children?.allDone??false
      allocated += children?.allocated??activity.estimate
      allDone = allDone&&row.done
    })
    return {allocated,allDone}
  }
  visit(null,0)
  return rows
}

export function plannedTodoRows(activities) {
  return outlineRows(activities).filter(({activity})=>!activity.splitGroup)
}

export function returnOutlineRow(activities,activityId) {
  const rows = outlineRows(activities)
  const start = rows.findIndex(row=>row.activity.id===activityId)
  if(start===-1)return activities

  const returnedIds = new Set([activityId])
  const depth = rows[start].depth
  for(let index=start+1;index<rows.length&&rows[index].depth>depth;index++){
    returnedIds.add(rows[index].activity.id)
  }
  return activities.map(activity=>returnedIds.has(activity.id)?{...activity,selected:false}:activity)
}

export function moveOutlineRow(activities,row,action) {
  const rows = outlineRows(activities)
  const byId = new Map(rows.map(item=>[item.activity.id,item]))
  const current = byId.get(row.activity.id)
  if (!current) return activities
  const {activity,parent,previous,next} = current
  const sibling = action==='up'?previous:action==='down'?next:null
  const indent = action==='indent'&&!activity.splitGroup&&previous&&!previous.retainedMerge
  const outdent = action==='outdent'&&!activity.splitGroup&&parent
  if (!sibling&&!indent&&!outdent) return activities

  const byParent = new Map()
  for (const item of rows) {
    const key = item.parent?.id??null
    if (!byParent.has(key)) byParent.set(key,[])
    byParent.get(key).push(item.activity)
  }
  const currentSiblings = byParent.get(parent?.id??null)
  const index = currentSiblings.indexOf(activity)
  if (sibling) {
    const other = currentSiblings.indexOf(sibling)
    currentSiblings[index] = sibling
    currentSiblings[other] = activity
  } else {
    const destination = indent?previous:byId.get(parent.id).parent
    const key = destination?.id??null
    if (!byParent.has(key)) byParent.set(key,[])
    const destinationSiblings = byParent.get(key)
    currentSiblings.splice(index,1)
    const insertAt = indent?destinationSiblings.length:destinationSiblings.indexOf(parent)+1
    destinationSiblings.splice(insertAt,0,{
      ...activity,
      outlineParentId:key,
      outlineGroup:destination?.splitGroup,
    })
  }

  const ordered = []
  const visit = key => {
    for (const item of byParent.get(key)??[]) {
      if (!item.splitGroup) ordered.push(item)
      visit(item.id)
    }
  }
  visit(null)
  let indexInOrder = 0
  return activities.map(item=>item.selected?ordered[indexInOrder++]??item:item)
}

export function totalPlannedPomodoros(activities) {
  return outlineRows(activities).reduce((total,{activity,hasChildren})=>
    total+(hasChildren?0:activity.estimate),0)
}
