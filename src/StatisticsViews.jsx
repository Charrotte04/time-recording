import {useId,useMemo,useState} from 'react'
import {BriefcaseBusiness,ChevronLeft,ChevronRight,ListTodo,Timer} from 'lucide-react'
import {summarizeDailyTodos} from './ActivityPlanner.jsx'
import {plannedTodoRows} from './activityOutline.js'
import {CALENDAR_WEEKDAYS} from './calendar.js'
import {weekBounds} from './checkins.js'
import {dailyResearchDetails,shiftDay} from './rewards.js'
import DayReview from './YesterdayReview.jsx'

const views = [['charts','统计图表'],['weekly','每周回顾']]

function formatWorkTime(duration) {
  const minutes = Math.round(duration)
  const hours = Math.floor(minutes/60)
  const remaining = minutes%60
  return hours||!remaining?`${hours} 小时${remaining?` ${remaining} 分`:''}`:`${remaining} 分钟`
}

function WeeklySummary({days,today,history,records,categories,planning,todos}) {
  const titleId = useId()
  const workByDate = useMemo(()=>dailyResearchDetails(records,categories),[records,categories])
  const elapsed = days.filter(date=>date<=today)
  let pomodoros=0, minutes=0, coreMinutes=0, done=0, total=0
  for(const date of elapsed) {
    pomodoros += history?.byDate[date]??0
    minutes += workByDate[date]?.minutes??0
    coreMinutes += workByDate[date]?.coreMinutes??0
    const day = planning?.days[date]
    const daily = summarizeDailyTodos(todos[date]??[],plannedTodoRows(day?.reviewActivities??day?.activities??[]))
    done += daily.done
    total += daily.total
  }
  const coreShare = minutes?Math.min(1,coreMinutes/minutes):0
  const completion = total?done/total:0

  return <section className="card yesterday-review weekly-review-summary" aria-labelledby={titleId}>
    <div className="card-title"><h2 id={titleId}>本周汇总</h2></div>
    <div className="weekly-summary-metrics">
      <div className="weekly-summary-metric">
        <h3><Timer size={15} aria-hidden="true"/> 本周番茄</h3>
        <strong><span className="pomodoro-metric-count">{pomodoros}</span> <small>个</small></strong>
        <div className="weekly-summary-detail"><span>总共累计</span>
          <span>{history?<><b className="pomodoro-metric-count">{history.total}</b> 个</>:'—'}</span>
        </div>
      </div>
      <div className="weekly-summary-metric">
        <h3><BriefcaseBusiness size={15} aria-hidden="true"/> 工作总时长</h3>
        <strong>{formatWorkTime(minutes)}</strong>
        <div className="weekly-summary-detail">
          <span>核心工作 <b>{formatWorkTime(coreMinutes)}</b></span>
          <span>{minutes?`${Math.round(coreShare*100)}%`:'—'}</span>
        </div>
        <meter aria-label="核心工作占比" min="0" max="1" value={coreShare}/>
      </div>
      <div className="weekly-summary-metric">
        <h3><ListTodo size={15} aria-hidden="true"/> 待办完成</h3>
        <strong>{done} <small>/ {total} 项</small></strong>
        <div className="weekly-summary-detail">
          <span>完成率</span><span>{total?`${Math.round(completion*100)}%`:'—'}</span>
        </div>
        <progress aria-label="待办完成率" max="1" value={completion}/>
      </div>
    </div>
  </section>
}

export default function StatisticsViews({today,planning,todos,pomodoroHistory,records,categories,children}) {
  const id = useId()
  const [active,setActive] = useState('charts')
  const [selectedWeek,setSelectedWeek] = useState(null)
  const thisWeek = weekBounds(today).start
  const start = selectedWeek??thisWeek
  const end = shiftDay(start,6)
  const dates = CALENDAR_WEEKDAYS.map((_,index)=>shiftDay(start,index))

  function handleTabKey(event,index) {
    let next
    switch(event.key) {
      case 'ArrowLeft':
      case 'ArrowRight': next = 1-index; break
      case 'Home': next = 0; break
      case 'End': next = views.length-1; break
      default: return
    }
    event.preventDefault()
    const [view] = views[next]
    setActive(view)
    document.getElementById(`${id}-${view}-tab`)?.focus()
  }

  return <>
    <div className="statistics-view-tabs" role="tablist" aria-label="统计分析视图">
      {views.map(([view,label],index)=><button key={view} type="button" className="secondary"
        role="tab" id={`${id}-${view}-tab`} aria-controls={`${id}-${view}-panel`}
        aria-selected={active===view} tabIndex={active===view?0:-1}
        onClick={()=>setActive(view)} onKeyDown={event=>handleTabKey(event,index)}>{label}</button>)}
    </div>
    <div role="tabpanel" id={`${id}-charts-panel`} aria-labelledby={`${id}-charts-tab`} hidden={active!=='charts'}>
      {children}
    </div>
    <div role="tabpanel" id={`${id}-weekly-panel`} aria-labelledby={`${id}-weekly-tab`} hidden={active!=='weekly'}>
      {active==='weekly'&&<>
        <div className="weekly-review-toolbar">
          <p role="status"><time dateTime={start}>{start}</time> 至 <time dateTime={end}>{end}</time></p>
          <div className="weekly-review-navigation" role="group" aria-label="切换回顾周">
            <button type="button" className="secondary" aria-label="上一周" title="上一周"
              onClick={()=>setSelectedWeek(shiftDay(start,-7))}><ChevronLeft size={16} aria-hidden="true"/></button>
            <button type="button" className="secondary" disabled={start===thisWeek}
              onClick={()=>setSelectedWeek(null)}>回到本周</button>
            <button type="button" className="secondary" aria-label="下一周" title="下一周" disabled={start>=thisWeek}
              onClick={()=>{
                const next = shiftDay(start,7)
                setSelectedWeek(next<thisWeek?next:null)
              }}><ChevronRight size={16} aria-hidden="true"/></button>
          </div>
        </div>
        <div className="weekly-review-grid">
          <WeeklySummary days={dates} today={today} history={pomodoroHistory} records={records}
            categories={categories} planning={planning} todos={todos}/>
          {dates.map((date,index)=>{
            const future = date>today
            return <DayReview key={date} date={date} title={`周${CALENDAR_WEEKDAYS[index]}${date===today?' · 今天':''}`}
              day={planning?.days[date]} quickTodos={todos[date]??[]} future={future}
              completed={future?null:pomodoroHistory?.byDate[date]??0}/>
          })}
        </div>
      </>}
    </div>
  </>
}
