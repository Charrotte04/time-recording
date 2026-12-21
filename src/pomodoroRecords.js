import {isUncategorized,isWorkRole,workCategory} from './categories.js'
import {calendarClock} from './historyCalendar.js'
import {POMODORO_PHASES} from './pomodoro.js'
import {addTimedRecords,POMODORO_RECORD_PREFIX} from './timedRecords.js'
import {absoluteInterval,DAY_MINUTES} from './recordIntervals.js'

export const POMODORO_FOCUS_TITLE_PREFIX='计时'
// Records saved before the rename keep the title they were stored with.
const LEGACY_FOCUS_TITLE_PREFIX='番茄专注'
// The goal part of a timer record's title, or null for any other title.
export const focusTitleGoal=title=>{
 const prefix=[POMODORO_FOCUS_TITLE_PREFIX,LEGACY_FOCUS_TITLE_PREFIX].find(item=>title.startsWith(`${item}：`))
 return prefix?title.slice(prefix.length+1):null
}

export function addPomodoroRecords(records,categories,focus,goal,categoryId){
 const category=categories.find(item=>item.id===categoryId)??categories.find(isUncategorized)
 const earliest=focus.finishedAt-POMODORO_PHASES.focus.minutes*60_000
 const startedAt=Number.isFinite(focus.startedAt)?Math.max(earliest,focus.startedAt):earliest
 const title=goal?`${POMODORO_FOCUS_TITLE_PREFIX}：${goal}`:POMODORO_FOCUS_TITLE_PREFIX
 const id=POMODORO_RECORD_PREFIX+focus.id
 if(Number.isFinite(focus.extensionFrom))return extendPomodoroRecord(records,{
  id,title,category,startedAt:focus.extensionFrom,finishedAt:focus.confirmedAt,
 })
 return addTimedRecords(records,{id,title,
  category,startedAt,finishedAt:focus.confirmedAt??focus.finishedAt})
}

function extendPomodoroRecord(records,session){
 const result=addTimedRecords(records,{...session,id:session.id+':extension'})
 if(result.records===records)return result
 const firstAdded=result.records[records.length]
 const extra=absoluteInterval(firstAdded)
 const base=records.find(record=>record.id?.startsWith(session.id+':')&&record.title===firstAdded.title&&
  record.category===firstAdded.category&&absoluteInterval(record).end===extra.start)
 if(!base)return result
 const original=absoluteInterval(base)
 if(extra.end-original.start>=DAY_MINUTES)return result
 const merged={...base,end:firstAdded.end}
 if(typeof base.coreMinutes==='number')merged.coreMinutes+=firstAdded.coreMinutes??0
 return {...result,records:result.records.filter(record=>record!==firstAdded).map(record=>record===base?merged:record)}
}

// Group the selected day's chronological segments without changing recorded time.
export function groupPomodoroSegments(segments){
 const groups=[]
 let occupiedUntil=0
 for(const segment of segments){
  const group=groups.at(-1)
  const previous=group?.at(-1)
  const gap=segment.segmentStart-(previous?.segmentEnd??0)
  if(previous?.id?.startsWith(POMODORO_RECORD_PREFIX)&&segment.id?.startsWith(POMODORO_RECORD_PREFIX)&&
    previous.title===segment.title&&previous.category===segment.category&&
    (previous.project||'')===(segment.project||'')&&(previous.deliverableId||'')===(segment.deliverableId||'')&&
    gap>=0&&gap<=5&&segment.segmentStart>=occupiedUntil){
   group.push(segment)
  }else{
   groups.push([segment])
  }
  occupiedUntil=Math.max(occupiedUntil,segment.segmentEnd)
 }
 return groups
}

export function mergedPomodoroGapRecords(groups,date,categories){
 const auxiliary=workCategory(categories,'research')
 return groups.flatMap(group=>group.slice(1).flatMap((next,index)=>{
  const previous=group[index]
  if(previous.segmentEnd===next.segmentStart)return []
  const isWork=isWorkRole(categories.find(item=>item.name===previous.category)?.kind)
  return [{
   id:`pomodoro-gap:${date}:${previous.segmentEnd}`,
   title:previous.title,date,start:calendarClock(previous.segmentEnd),end:calendarClock(next.segmentStart),
   category:isWork?auxiliary.name:previous.category,project:previous.project,deliverableId:previous.deliverableId,
  }]
 }))
}
