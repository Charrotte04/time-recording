const ACTIVITY_PREFIX = 'time-recording-activity-plan-v1:'
const BUDGET_PREFIX = 'time-recording-pomodoro-budget-v1:'
const GROUP_BUDGET_PREFIX = 'time-recording-activity-group-budgets-v1:'
export const emptyPlanning = {backlog:[],days:{}}
export const emptyBudget = {hours:[],pace:15,reservePlanning:false}

const object = value => value!==null&&typeof value==='object'&&!Array.isArray(value)
const title = value => typeof value==='string'&&value.trim().length>0&&value.length<=160
const id = value => typeof value==='string'&&value.length>0&&!['__proto__','constructor','prototype'].includes(value)
const natural = value => Number.isSafeInteger(value)&&value>=0
const dateKey = value => /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
const group = value => object(value)&&id(value.id)&&title(value.title)
const optionalGroup = value => value==null||group(value)

function checkActivities(items, selected, seen) {
  if (!Array.isArray(items)) throw new Error('活动规划格式无效。')
  for (const item of items) {
    if (!object(item)||!id(item.id)||seen.has(item.id)||!title(item.title)||
        typeof item.selected!=='boolean'||(selected!==undefined&&item.selected!==selected)||
        !Number.isInteger(item.estimate)||item.estimate<1||item.estimate>7||
        (item.marks!==undefined&&(!Array.isArray(item.marks)||
          item.marks.some(slot=>!natural(slot)||slot>=item.estimate)||new Set(item.marks).size!==item.marks.length))||
        (item.extra!==undefined&&!natural(item.extra))||
        (item.parts!==undefined&&(!Array.isArray(item.parts)||!item.parts.every(title)))||
        !optionalGroup(item.splitFrom)||!optionalGroup(item.outlineGroup)||
        (item.outlineParentId!=null&&!id(item.outlineParentId))||
        (item.retainedMerge!==undefined&&typeof item.retainedMerge!=='boolean')) {
      throw new Error('活动规划中的活动无效。')
    }
    if (item.mergeSources!==undefined) checkActivities(item.mergeSources,undefined,new Set())
    seen.add(item.id)
  }
}

function budgetValid(budget) {
  return object(budget)&&Array.isArray(budget.hours)&&budget.hours.every(hour=>natural(hour)&&hour<24)&&
    new Set(budget.hours).size===budget.hours.length&&Number.isInteger(budget.pace)&&budget.pace>=10&&budget.pace<=20&&
    typeof budget.reservePlanning==='boolean'
}

function groupBudgetsValid(budgets) {
  return object(budgets)&&Object.entries(budgets).every(([key,value])=>id(key)&&natural(value))
}

export function validateActivityPlanning(planning) {
  if (!object(planning)||!object(planning.days)) throw new Error('活动规划格式无效。')
  const seen = new Set()
  checkActivities(planning.backlog,false,seen)
  for (const [date,day] of Object.entries(planning.days)) {
    if (!dateKey(date)||!object(day)) throw new Error('活动规划的日期无效。')
    if (day.activities!==undefined) checkActivities(day.activities,true,seen)
    if (day.budget!==undefined&&!budgetValid(day.budget)) throw new Error('番茄容量设置无效。')
    if (day.groupBudgets!==undefined&&!groupBudgetsValid(day.groupBudgets)) throw new Error('分组番茄预算无效。')
  }
  return structuredClone(planning)
}

export function activitiesForDate(planning, date) {
  return [...(planning?.backlog??[]),...(planning?.days[date]?.activities??[])]
}

export function patchPlanningDay(planning, date, patch) {
  const days = planning?.days??{}
  return {...(planning??emptyPlanning),days:{...days,[date]:{...days[date],...patch}}}
}

export function updatePlannedActivities(planning, date, activities) {
  const next = patchPlanningDay(planning,date,{activities:activities.filter(item=>item.selected)})
  return {...next,backlog:activities.filter(item=>!item.selected)}
}

export function readLegacyActivityPlanning(storage) {
  const planning = {backlog:[],days:{}}
  const seen = new Set()
  for (const key of Array.from({length:storage.length},(_,index)=>storage.key(index)).filter(Boolean).sort()) {
    const prefix = [ACTIVITY_PREFIX,BUDGET_PREFIX,GROUP_BUDGET_PREFIX].find(value=>key.startsWith(value))
    if (!prefix) continue
    const date = key.slice(prefix.length)
    if (!dateKey(date)) continue
    let value
    try {value=JSON.parse(storage.getItem(key))}
    catch {continue}
    if (prefix===ACTIVITY_PREFIX&&Array.isArray(value)) {
      for (const activity of value) {
        try {checkActivities([activity],undefined,seen)}
        catch {continue}
        if (activity.selected) {
          const day=planning.days[date]??={}
          const scheduled=day.activities??=[]
          scheduled.push(activity)
        } else planning.backlog.push(activity)
      }
    } else if (prefix===BUDGET_PREFIX&&budgetValid(value)) {
      const day=planning.days[date]??={}
      day.budget=value
    } else if (prefix===GROUP_BUDGET_PREFIX&&groupBudgetsValid(value)) {
      const day=planning.days[date]??={}
      day.groupBudgets=value
    }
  }
  return planning.backlog.length||Object.keys(planning.days).length?planning:undefined
}
