import {splitSource} from './activityMerge.js'
import {plannedTodoRows,totalPlannedPomodoros} from './activityOutline.js'
import {Check, X} from 'lucide-react'
import {summarizeDailyTodos} from './ActivityPlanner.jsx'

export default function YesterdayReview({date,activities,quickTodos,completed}) {
  const plannedRows = plannedTodoRows(activities)
  const planned = plannedRows.map(({activity,parent,done})=>({...activity,done,reviewParent:parent?.title}))
  const estimate = totalPlannedPomodoros(activities)
  const {done,total} = summarizeDailyTodos(quickTodos,plannedRows)

  return <section className="card yesterday-review" aria-labelledby="yesterday-review-title">
    <div className="card-title">
      <h2 id="yesterday-review-title">昨日回顾</h2>
      <time dateTime={date}>{date}</time>
    </div>
    <div className="yesterday-review-summary">
      <strong>番茄</strong>
      <span>计划 <b>{estimate}</b> 个</span>
      <span>完成 <b>{completed??'—'}</b>{completed!==null?' 个':''}</span>
    </div>
    <div className="yesterday-review-task-heading">
      <h3>待办明细 <small>{done} / {total} 项完成</small></h3>
    </div>
    {planned.length>0&&<ol className="yesterday-review-list" aria-label="计划活动">
      {planned.map(activity=>{
        const parent = splitSource(activity)
        const marked = Array.from({length:activity.estimate},(_,slot)=>activity.marks?.includes(slot)??false)
        const withinPlan = marked.filter(Boolean).length
        const extra = activity.extra??0
        const status = activity.done?'已完成':withinPlan+extra>0?'部分完成':'未开始'
        return <li key={activity.id}>
          <div className="yesterday-review-task">
            <span>{activity.title}</span>
            {(activity.reviewParent||parent)&&<small>{activity.reviewParent??parent.title}</small>}
            {activity.parts?.length>0&&<small>{activity.parts.join(' · ')}</small>}
          </div>
          <div className="yesterday-review-marks" role="img"
            aria-label={`${status}，完成 ${withinPlan+extra} 个，计划 ${activity.estimate} 个`}>
            {marked.map((done,slot)=><span key={slot} className={done?'is-done':''}>{done&&<X size={9} aria-hidden="true"/>}</span>)}
            {Array.from({length:extra},(_,slot)=><span key={`extra-${slot}`} className="is-extra"><X size={9} aria-hidden="true"/></span>)}
          </div>
        </li>
      })}
    </ol>}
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
    {total===0&&<p className="yesterday-review-empty">昨天没有待办记录。</p>}
  </section>
}
