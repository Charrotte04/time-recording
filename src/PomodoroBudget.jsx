import {useState} from 'react'
import {estimatePomodoroBudget,selectedBudgetHours} from './pomodoroBudget.js'

const hourLabel = hour => `${String(hour).padStart(2, '0')}:00`

export default function PomodoroBudget({completed, budget, onBudgetChange}) {
  const [status, setStatus] = useState('')

  const onChange = patch => {
    const next = {...budget, ...patch}
    try {
      onBudgetChange(next)
      setStatus('')
    } catch {
      setStatus('浏览器无法保存这次估算。')
    }
  }

  const halfHours = budget.halfHours??[]
  const onToggleHour = hour => {
    if (budget.hours.includes(hour)) {
      onChange({hours:budget.hours.filter(value=>value!==hour),halfHours:[...halfHours,hour]})
    } else if (halfHours.includes(hour)) {
      onChange({halfHours:halfHours.filter(value=>value!==hour)})
    } else {
      onChange({hours:[...budget.hours,hour]})
    }
  }
  const {capacity, available} = estimatePomodoroBudget(budget)

  return <section className="card pomodoro-budget" aria-label="时间格容量估算">
    <h2>时间格容量</h2>
    <p aria-live="polite">已选 {selectedBudgetHours(budget)} 小时 · 预计 {capacity} 个 · 可安排 {available} 个 · 当日已确认 {completed ?? '—'} 个</p>
    <div className="pomodoro-budget-timeline">
      <p className="pomodoro-budget-hint">点选空闲时段 · 1 小时 → 0.5 小时 → 取消</p>
      <div className="pomodoro-budget-scroll">
        <div className="pomodoro-budget-track">
          <div className="timeline-bar" role="group" aria-label="空闲小时">
            {Array.from({length: 24}, (_, hour) => {
              const label = `${hourLabel(hour)}–${hourLabel(hour + 1)}`
              const selected = budget.hours.includes(hour)
              const halfSelected = halfHours.includes(hour)
              const selectionLabel = selected?'已选 1 小时':halfSelected?'已选 0.5 小时':'未选择'
              return <button key={hour} type="button" className="timeline-gap" title={`${label} · ${selectionLabel}`}
                aria-label={`${label}，${selectionLabel}`} aria-pressed={halfSelected?'mixed':selected} onClick={() => onToggleHour(hour)}>
                {selected||halfSelected?'✓':null}
              </button>
            })}
          </div>
          <div className="timeline-ticks">
            {Array.from({length: 13}, (_, index) => index * 2).map(hour =>
              <span key={hour} style={{left: `${hour / 24 * 100}%`}}>{hour}</span>
            )}
          </div>
        </div>
      </div>
    </div>
    <div className="pomodoro-budget-fields">
      <label className="pomodoro-budget-pace">
        <span>每小时时间格数</span>
        <input type="range" min="10" max="20" step="1" value={budget.pace}
          aria-valuetext={`${budget.pace / 10} 个时间格`}
          onChange={event => onChange({pace: Number(event.target.value)})}/>
        <output aria-hidden="true">{(budget.pace / 10).toFixed(1)}</output>
      </label>
      <label className="pomodoro-budget-option">
        <input type="checkbox" checked={budget.reservePlanning}
          onChange={event => onChange({reservePlanning: event.target.checked})}/>
        预留 1 个时间格做计划
      </label>
    </div>
    {status && <p role="alert">{status}</p>}
  </section>
}
