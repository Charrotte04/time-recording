import {useId,useState} from 'react'
import {outlineRows,totalPlannedPomodoros} from './activityOutline.js'
import {Check,ChevronDown,ChevronRight,X} from 'lucide-react'
import {summarizeDailyTodos} from './ActivityPlanner.jsx'
import {moodEmoji} from './pomodoro.js'
import {activityPomodoroRounds,completedActivityEstimate,totalActivityEstimate} from './activityPomodoros.js'

export const reviewNumber = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1})

export function ReviewRatings({ratings,compact=false}) {
  const mood=ratings?.mood==null?null:reviewNumber.format(ratings.mood)
  return <dl className={`review-ratings${compact?' review-daily-ratings':''}`}>
    <div><dt aria-label="平均电量"><span aria-hidden="true">🔋</span>{!compact&&' 电量'}</dt><dd>{ratings?.energy==null?'—':reviewNumber.format(ratings.energy)}</dd></div>
    <div><dt aria-label="平均愉悦值"><span aria-hidden="true">{moodEmoji(mood===null?null:Number(mood))}</span>{!compact&&' 愉悦值'}</dt><dd>{mood??'—'}</dd></div>
  </dl>
}

export default function DayReview({date,day,quickTodos,completed,title='昨日回顾',future=false,ratings,mostPomodoros=false,collapsible=false}) {
  const titleId = useId()
  const detailsId = useId()
  const [expanded,setExpanded]=useState(false)
  const showDetails=!collapsible||expanded
  const activities = day?.reviewActivities??day?.activities??[]
  const rows = outlineRows(activities)
  const childrenByParent = Map.groupBy(rows,row=>row.parent?.id??null)
  const estimate = totalPlannedPomodoros(activities,day?.reviewActivities?day.reviewGroupBudgets??day.groupBudgets:day?.groupBudgets)
  const {done,total} = summarizeDailyTodos(quickTodos,rows.filter(({activity})=>!activity.splitGroup))

  const renderActivities = (parentId,label) => (
    <ol className="yesterday-review-list yesterday-review-outline" aria-label={label}>
      {childrenByParent.get(parentId).map(({activity,depth,hasChildren,done})=>{
        const rounds=activityPomodoroRounds(activity)
        const withinPlan = completedActivityEstimate(activity)
        const extra = activity.extra??0
        const status = done?'已完成':withinPlan+extra>0?'部分完成':'未开始'
        return <li key={activity.id} className={hasChildren?'yesterday-review-group':undefined}>
          <div className="yesterday-review-outline-row" style={{paddingInlineStart:8+Math.min(depth,3)*12}}>
            <div className="yesterday-review-task">
              <span className={done?'yesterday-review-status is-done':undefined}>
                {done&&<Check size={12} aria-label="已完成"/>}
                {hasChildren?<strong>{activity.title}</strong>:activity.title}
              </span>
              {activity.parts?.length>0&&<small>{activity.parts.join(' · ')}</small>}
            </div>
            {(!hasChildren||withinPlan+extra>0)&&<div className="yesterday-review-marks" role="img"
              aria-label={`${status}，完成 ${withinPlan+extra} 个，计划 ${totalActivityEstimate(activity)} 个`}>
              {rounds.flatMap(round=>Array.from({length:round.estimate},(_,slot)=>{
                const marked=round.marks.includes(slot)
                return <span key={`${round.index}-${slot}`} data-round={round.color} title={round.label}
                  className={marked?'is-done':''}>{marked&&<X size={9} aria-hidden="true"/>}</span>
              }))}
              {Array.from({length:extra},(_,slot)=><span key={`extra-${slot}`} className="is-extra"><X size={9} aria-hidden="true"/></span>)}
            </div>}
          </div>
          {hasChildren&&renderActivities(activity.id,`${activity.title}的子待办`)}
        </li>
      })}
    </ol>
  )

  return <section className={`card yesterday-review${mostPomodoros?' weekly-review-highlight':''}`} aria-labelledby={titleId}>
    <div className="card-title">
      <h2 id={titleId}>{title}{mostPomodoros&&<span className="weekly-review-badge">🎉 时间格最多</span>}</h2>
      <time dateTime={date}>{date}</time>
    </div>
    <div className="yesterday-review-summary">
      <span className="review-pomodoro-ratio" role="img" aria-label={`时间格，完成 ${completed??'—'}，计划 ${estimate} 个`}>
        时间格 <b className={completed===null?undefined:'pomodoro-metric-count'}>{completed??'—'}</b>/{estimate}
      </span>
      {ratings&&<ReviewRatings ratings={ratings} compact/>}
    </div>
    <div className="yesterday-review-task-heading">
      <h3>待办明细 <small>{done} / {total} 项完成</small></h3>
      {collapsible&&<button type="button" className="icon-btn yesterday-review-toggle" aria-expanded={expanded}
        aria-controls={detailsId} aria-label={expanded?'收起待办明细':'展开待办明细'} title={expanded?'收起待办明细':'展开待办明细'}
        onClick={()=>setExpanded(value=>!value)}>{expanded?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</button>}
    </div>
    <div id={detailsId} hidden={!showDetails}>
    {rows.length>0&&renderActivities(null,'计划活动')}
    {quickTodos.length>0&&<div className="yesterday-review-quick">
      <h4>快捷待办</h4>
      <ul className="yesterday-review-list">
        {quickTodos.map(item=><li key={item.id}>
          <span className="yesterday-review-task">{item.text}</span>
          <span className={`yesterday-review-status${item.done?' is-done':''}`}>
            {item.done&&<Check size={12} aria-hidden="true"/>}{item.done?'已完成':'未完成'}
          </span>
        </li>)}
      </ul>
    </div>}
    {total===0&&<p className="yesterday-review-empty">{future?'暂无待办安排。':'当天没有待办记录。'}</p>}
    </div>
  </section>
}
