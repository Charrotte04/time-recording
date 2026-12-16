import {Fragment,useRef,useState} from 'react'
import {ArrowDown,ArrowRight,ArrowUp,Check,CornerUpLeft,GitFork,IndentDecrease,IndentIncrease,ListOrdered,Pencil,Plus,X} from 'lucide-react'
import PomodoroBudget from './PomodoroBudget.jsx'
import {estimatePomodoroBudget} from './pomodoroBudget.js'
import {activitiesForDate,emptyBudget,patchPlanningDay,updatePlannedActivities} from './activityPlanning.js'
import {combineActivities,completedMergeSlots,KEEP_MERGED,restoreMergedActivities,splitSource} from './activityMerge.js'
import {parseBulkActivities} from './activityBulk.js'
import {moveOutlineRow,outlineRows,totalPlannedPomodoros} from './activityOutline.js'

const newActivity = (title, estimate = 1, selected = false) => ({
  id: crypto.randomUUID(), title, estimate, selected,
})

export function summarizeDailyTodos(quickTodos, plannedActivities) {
  const plannedDone = plannedActivities.filter(activity =>
    Array.from({length:activity.estimate},(_,slot)=>slot).every(slot=>activity.marks?.includes(slot)),
  ).length
  return {
    total: quickTodos.length + plannedActivities.length,
    done: quickTodos.filter(item=>item.done).length + plannedDone,
  }
}

export function useDailyActivities(date,planning,onPlanningChange) {
  const [error,setError] = useState(null)
  const activities = activitiesForDate(planning,date)
  const day = planning?.days[date]
  const commit = next => {
    try {
      onPlanningChange(updatePlannedActivities(planning,date,next))
      setError(null)
      return true
    } catch {
      setError({date,message:'浏览器无法保存活动。'})
      return false
    }
  }
  return {
    activities,commit,error:error?.date===date?error.message:'',
    budget:day?.budget??emptyBudget,
    groupBudgets:day?.groupBudgets??{},
    updateDay:patch=>onPlanningChange(patchPlanningDay(planning,date,patch)),
  }
}

function PomodoroCountPicker({label,value,onChange,groupBudget=false}) {
  const options = groupBudget?Array.from({length:49},(_,count)=>count):
    Array.from({length:7},(_,index)=>index+1)
  if (groupBudget&&value>48) options.push(value)

  return <div className="activity-planner-estimate">
    <span className="activity-planner-tomato" aria-hidden="true"/>
    <select aria-label={label} value={value??''} onChange={event=>onChange(event.target.value)}>
      {groupBudget&&<option value="">—</option>}
      {options.map(count=><option key={count} value={count}>{count}</option>)}
    </select>
  </div>
}

function ActivityEstimate({activity,onChange,isBudget=false}) {
  const changeEstimate = estimate => {
    const previousMarks = activity.marks??[]
    const marks = previousMarks.filter(slot=>slot<estimate)
    let extra = (activity.extra??0)+previousMarks.length-marks.length
    for (let slot=activity.estimate;slot<estimate&&extra>0;slot++) {
      marks.push(slot)
      extra--
    }
    onChange(activity.id,{estimate,marks,extra})
  }

  return <PomodoroCountPicker label={`${activity.title}的番茄${isBudget?'预算':'预估'}`}
    value={activity.estimate} onChange={value=>changeEstimate(Number(value))}/>
}

export function PlannedTodos({activityPlan, planning = false, editingStructure = false, onUnmerge, groupBudgets, onGroupBudgetChange}) {
  const {activities,commit,error} = activityPlan
  const rows = outlineRows(activities)
  let order = 0
  const update = (id, patch) => commit(activities.map(activity => activity.id === id ? {...activity,...patch} : activity))
  const move = (row,action) => commit(moveOutlineRow(activities,row,action))
  const mark = (activity, slot) => {
    const marks = activity.marks ?? []
    update(activity.id,{marks:marks.includes(slot)?marks.filter(value=>value!==slot):[...marks,slot]})
  }


  return <>
    <ol className="activity-planner-list activity-planner-queue" aria-label="已安排的番茄活动">
      {rows.map(row=>{
        const {activity,parent,depth,hasChildren} = row
        const source = parent??splitSource(activity)
        const classes = [hasChildren&&'activity-outline-parent',depth>0&&'activity-outline-child'].filter(Boolean).join(' ')
        const marker = depth>0?'-':++order
        if (activity.splitGroup) {
          const id = activity.splitGroup.id
          const budget = groupBudgets?.[id]
          return <li key={activity.id} className="activity-outline-parent activity-outline-group">
            <div className="activity-planner-name">
              <span className="activity-planner-order">{marker}</span><span>{activity.title}</span>
            </div>
            {planning&&<div className="activity-planner-actions planned-todo-actions">
              <PomodoroCountPicker label={`${activity.title}的番茄预算`} value={budget}
                onChange={value=>onGroupBudgetChange(id,value)} groupBudget/>
              {editingStructure&&<>
                <button type="button" className="icon-btn" aria-label={`上移 ${activity.title}`} disabled={!row.previous} onClick={()=>move(row,'up')}><ArrowUp size={16}/></button>
                <button type="button" className="icon-btn" aria-label={`下移 ${activity.title}`} disabled={!row.next} onClick={()=>move(row,'down')}><ArrowDown size={16}/></button>
              </>}
            </div>}
          </li>
        }
        return <li key={activity.id} className={classes}
          style={{'--activity-indent':`${depth*14}px`}}>
        <div className="activity-planner-name">
          <span className="activity-planner-order">{marker}</span>
          <span>{activity.title}
            {source&&!parent&&<small>{source.title}</small>}
            {activity.parts&&<small>{activity.parts.join(' · ')}</small>}
            {activity.retainedMerge&&<small>保留的合并记录</small>}
          </span>
        </div>
        {!planning&&(!hasChildren||Boolean(activity.marks?.length||activity.extra))&&<div className="planned-todo-marks" role="group" aria-label={`${activity.title}的番茄进度`}>
          {Array.from({length:activity.estimate},(_,slot)=>{
            const checked=activity.marks?.includes(slot)??false
            return <button key={slot} type="button" aria-label={`${activity.title}：番茄 ${slot+1}`}
              title={`番茄 ${slot+1}`} aria-pressed={checked} disabled={activity.retainedMerge} onClick={()=>mark(activity,slot)}>
              {checked&&<X size={12} aria-hidden="true"/>}
            </button>
          })}
          {Array.from({length:activity.extra??0},(_,slot)=><button key={`extra-${slot}`} type="button"
            className="planned-todo-extra" aria-pressed="true" disabled={activity.retainedMerge} title={`额外番茄 ${slot+1}`}
            aria-label={`${activity.title}：撤销额外番茄 ${slot+1}`}
            onClick={()=>update(activity.id,{extra:activity.extra-1})}>
            <X size={12} aria-hidden="true"/>
          </button>)}
          {!activity.retainedMerge&&(activity.marks?.length??0)===activity.estimate&&<button type="button" className="planned-todo-add-extra"
            title="记录额外番茄" aria-label={`${activity.title}：记录额外番茄`}
            onClick={()=>update(activity.id,{extra:(activity.extra??0)+1})}>
            <Plus size={12} aria-hidden="true"/>
          </button>}
        </div>}
        {planning&&!activity.retainedMerge&&<div className="activity-planner-actions planned-todo-actions">
          <ActivityEstimate activity={activity} onChange={update} isBudget={hasChildren}/>
          {editingStructure&&<>
          <button type="button" className="icon-btn" aria-label={`上移 ${activity.title}`} disabled={!row.previous} onClick={()=>move(row,'up')}><ArrowUp size={16}/></button>
          <button type="button" className="icon-btn" aria-label={`下移 ${activity.title}`} disabled={!row.next} onClick={()=>move(row,'down')}><ArrowDown size={16}/></button>
          <button type="button" className="icon-btn" title="缩进" aria-label={`缩进 ${activity.title}`}
            disabled={!row.previous||row.previous.retainedMerge} onClick={()=>move(row,'indent')}><IndentIncrease size={16}/></button>
          {parent&&<button type="button" className="icon-btn" title="取消缩进" aria-label={`取消缩进 ${activity.title}`}
            onClick={()=>move(row,'outdent')}><IndentDecrease size={16}/></button>}
          {activity.parts?.length>=2&&<MergeAction activity={activity} onUnmerge={onUnmerge}/>}
          <button type="button" className="icon-btn" aria-label={`退回待整理：${activity.title}`}
            onClick={()=>update(activity.id,{selected:false})}><CornerUpLeft size={16}/></button>
          </>}
        </div>}
      </li>})}
    </ol>
    {error&&<p className="form-error" role="alert">{error}</p>}
  </>
}

function MergeAction({activity,onUnmerge}) {
  const label = completedMergeSlots(activity).length ? '拆开合并项' : '撤销合并'
  return <button type="button" className="icon-btn" title={label} aria-label={`${label}：${activity.title}`}
   onClick={()=>onUnmerge(activity)}><GitFork size={16} style={{transform:'rotate(180deg)'}} aria-hidden="true"/></button>
}

export default function DailyActivityPlanning({completed, activityPlan}) {
  const {budget,updateDay}=activityPlan
  const capacity = budget.hours.length ? estimatePomodoroBudget(budget).available : null
  return <>
    <PomodoroBudget completed={completed} budget={budget} onBudgetChange={next=>updateDay({budget:next})}/>
    <ActivityPlanner capacity={capacity} activityPlan={activityPlan}/>
  </>
}

function ActivityPlanner({capacity,activityPlan}) {
  const {activities,commit,error:storageError,groupBudgets,updateDay}=activityPlan
  const [title, setTitle] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [bulkError, setBulkError] = useState('')
  const [bulkCount, setBulkCount] = useState(0)
  const [editingStructure,setEditingStructure] = useState(false)
  const [mergeIds, setMergeIds] = useState([])
  const [editor, setEditor] = useState(null)
  const splitInput=useRef(null)
  const [error, setError] = useState('')
  const queue = activities.filter(activity => activity.selected)
  const candidates = activities.filter(activity => !activity.selected)
  const splitGroups = new Map()
  for (const activity of activities) {
    const parent = splitSource(activity)
    if (parent) splitGroups.set(parent.id,parent)
  }
  const candidateGroups = new Map()
  for (const activity of candidates) {
    const parent = splitSource(activity)
    const key = parent?.id??activity.id
    const group = candidateGroups.get(key)
    if (group) group.items.push(activity)
    else candidateGroups.set(key,{title:parent?.title,items:[activity]})
  }
  const total = totalPlannedPomodoros(activities)
  const overCapacity = capacity===null?0:Math.max(total-capacity,0)
  const capacityLabel = capacity===null?`已安排 ${total} 个番茄，容量待估计`:
    `已安排 ${total} 个番茄，容量 ${capacity} 个${overCapacity?`，超出 ${overCapacity} 个`:''}`

  const setGroupBudget = (id,value) => {
    const amount = value===''?undefined:Number(value)
    if (amount!==undefined&&(!Number.isSafeInteger(amount)||amount<0)) return
    const next = {...groupBudgets,[id]:amount}
    try {
      if (amount===undefined) delete next[id]
      updateDay({groupBudgets:next})
      setError('')
    } catch {
      setError('浏览器无法保存分组预算。')
    }
  }

  const update = (id, patch) => commit(activities.map(activity => activity.id === id ? {...activity,...patch} : activity))
  const add = event => {
    event.preventDefault()
    if (title.trim() && commit([...activities,newActivity(title.trim())])) setTitle('')
  }
  const addBulk = event => {
    event.preventDefault()
    try {
      const additions = parseBulkActivities(bulkText).flatMap(block=>{
        const splitFrom = block.title?{id:crypto.randomUUID(),title:block.title}:null
        return block.activities.map(title=>splitFrom?{...newActivity(title),splitFrom}:newActivity(title))
      })
      if (!additions.length) return
      if (commit([...activities,...additions])) {
        setBulkText('')
        setBulkError('')
        setBulkCount(additions.length)
      }
    } catch (failure) {
      setBulkError(failure.message)
    }
  }
  const select = activity => {
    if (commit([...activities.filter(item => item.id !== activity.id),{...activity,selected:!activity.selected}])) {
      setMergeIds(ids => ids.filter(id => id !== activity.id))
      if (editor?.id===activity.id) setEditor(null)
    }
  }
  const unmerge = (activity,sources,assignments) => {
    try {
      const restored = restoreMergedActivities(activity,sources,assignments)
      if (!commit(activities.flatMap(item=>item.id===activity.id?restored:[item]))) return
      setMergeIds(ids=>ids.filter(id=>id!==activity.id))
      setEditor(null)
      setError('')
    } catch (failure) {
      setError(failure.message)
    }
  }
  const startUnmerge = activity => {
    const sources = activity.mergeSources??activity.parts.map(part=>newActivity(part))
    const slots = completedMergeSlots(activity)
    if (!slots.length) {
      unmerge(activity,sources,[])
      return
    }
    openEditor({kind:'unmerge',id:activity.id,sources,assignments:slots.map(()=>KEEP_MERGED),distribute:false})
  }
  const saveUnmerge = event => {
    event.preventDefault()
    const activity = activities.find(item=>item.id===editor.id)
    if (!activity) {
      setEditor(null)
      return
    }
    if (completedMergeSlots(activity).length!==editor.assignments.length) {
      startUnmerge(activity)
      setError('番茄进度已变化，请重新确认。')
      return
    }
    unmerge(activity,editor.sources,editor.assignments)
  }
  const addSplitChild = event => {
    event.preventDefault()
    const title = editor.text.trim()
    const source = activities.find(item=>item.id===editor.id)
    const parent = editor.parent??(source&&(splitSource(source)??{id:source.id,title:source.title}))
    if (!title||!parent) return

    const child = {...newActivity(title),splitFrom:parent}
    const last = activities.find(item=>item.id===editor.lastId)??activities.findLast(item=>splitSource(item)?.id===parent.id)
    let next
    if (source) {
      const recorded = completedMergeSlots(source).length>0
      next = activities.flatMap(item=>item.id===source.id?
        (recorded?[{...item,splitFrom:parent},child]:[child]):[item])
    } else {
      next = activities.toSpliced(last?activities.indexOf(last)+1:activities.length,0,child)
    }
    if (!commit(next)) return
    setMergeIds(ids=>ids.filter(id=>id!==source?.id))
    setEditor({kind:'split',parent,lastId:child.id,text:''})
    splitInput.current?.focus()
  }
  const saveEdit = event => {
    event.preventDefault()
    const text = editor.text.trim()
    if (!text) return
    if (editor.kind === 'merge') {
      const sources = candidates.filter(item=>editor.ids.includes(item.id))
      if (sources.length<2) {
        setError('请选择至少两项待整理活动。')
        return
      }
      const merged = combineActivities(newActivity(text),sources)
      if (!commit([...activities.filter(item=>!sources.includes(item)),merged])) return
      setMergeIds([])
    } else if (!update(editor.id,{
      title:text,
      ...(editor.groupId!==undefined?{splitFrom:splitGroups.get(editor.groupId)??null}:{}),
    })) return
    setEditor(null)
  }
  const openEditor = next => {
    setError('')
    setEditor(next)
  }

  const splitEditor = editor?.kind==='split'&&<li className="activity-inline-split-row">
    <form id="activity-inline-split" className="activity-inline-split" onSubmit={addSplitChild}>
      <div className="activity-planner-add">
        <input ref={splitInput} autoFocus maxLength={160} aria-label="子活动名称"
          placeholder="输入子活动名称" value={editor.text}
          onChange={event=>setEditor({...editor,text:event.target.value})}/>
        <button type="submit" className="secondary" disabled={!editor.text.trim()}><Plus size={15}/> 添加</button>
        <button type="button" className="icon-btn" aria-label="收起子活动编辑框" title="收起" onClick={()=>openEditor(null)}>
          <Check size={15} aria-hidden="true"/>
        </button>
      </div>
      {storageError&&<p className="form-error" role="alert">{storageError}</p>}
    </form>
  </li>

  return <section className="card activity-planner" aria-label="活动规划">
    <h2>活动规划</h2>
    <div className="activity-planner-columns">
      <section aria-label="待整理活动">
        <h3>待整理活动</h3>
        <form className="activity-planner-add" onSubmit={add}>
          <input aria-label="活动名称" placeholder="输入活动名称" maxLength={160} value={title} onChange={event=>setTitle(event.target.value)}/>
          <button type="submit" className="secondary" disabled={!title.trim()}><Plus size={15}/> 添加</button>
        </form>
        {candidateGroups.size>0 ? <ul className="activity-planner-list">
          {[...candidateGroups].map(([id,group])=>{
            const addingToGroup=editor?.kind==='split'&&editor.parent?.id===id
            return <Fragment key={id}>
            {group.title&&<li className="activity-planner-split-heading">
              <span>{group.title}</span>
              <button type="button" className="icon-btn" title="添加子活动" aria-label={`向 ${group.title} 添加子活动`}
                aria-expanded={addingToGroup} aria-controls={addingToGroup?'activity-inline-split':undefined}
                onClick={()=>openEditor(addingToGroup?null:{kind:'split',parent:{id,title:group.title},text:''})}>
                <Plus size={14} aria-hidden="true"/>
              </button>
            </li>}
            {group.items.map(activity=>{
              const splitting=editor?.kind==='split'&&editor.id===activity.id
              return <Fragment key={activity.id}>
            <li className={group.title?'activity-planner-split-child':undefined}>
            <div className="activity-planner-name">
              <input type="checkbox" aria-label={`选择合并：${activity.title}`} checked={mergeIds.includes(activity.id)}
                onChange={event=>setMergeIds(ids=>event.target.checked?[...ids,activity.id]:ids.filter(id=>id!==activity.id))}/>
              <span>{activity.title}{activity.parts&&<small>{activity.parts.join(" · ")}</small>}</span>
            </div>
            <div className="activity-planner-actions activity-planner-item-actions">
              {activity.parts?.length>=2?<MergeAction activity={activity} onUnmerge={startUnmerge}/>:
                <button type="button" className="icon-btn" title="拆分" aria-label={`拆分 ${activity.title}`}
                 aria-expanded={splitting} aria-controls={splitting?'activity-inline-split':undefined}
                 onClick={()=>openEditor(splitting?null:{kind:'split',id:activity.id,text:''})}><GitFork size={16} style={{transform:'rotate(180deg)'}} aria-hidden="true"/></button>}
              <button type="button" className="icon-btn" title="编辑" aria-label={`编辑 ${activity.title}`}
                onClick={()=>openEditor({
                  kind:'rename',id:activity.id,text:activity.title,
                  groupId:activity.parts?.length?(splitSource(activity)?.id??''):undefined,
                })}><Pencil size={16} aria-hidden="true"/></button>
              <button type="button" className="icon-btn activity-planner-pick" title="选入今日" aria-label={`选入今日：${activity.title}`}
                onClick={()=>select(activity)}><ArrowRight size={17} aria-hidden="true"/></button>
            </div>
            </li>
            {splitting&&splitEditor}
            </Fragment>})}
            {addingToGroup&&splitEditor}
          </Fragment>})}
        </ul> : <p className="activity-planner-empty">暂无待整理的活动</p>}
        {candidates.length>1&&<button type="button" className="secondary" disabled={mergeIds.length<2}
          onClick={()=>openEditor({kind:'merge',ids:mergeIds,text:''})}>合并所选</button>}
      </section>
      <section aria-label="今日顺序">
        <div className="activity-planner-queue-head">
          <h3>今日顺序</h3>
          <div className="activity-planner-queue-tools">
            <output className={`activity-planner-capacity${overCapacity?' is-over':''}`}
              aria-label={capacityLabel} title={capacityLabel}>
              <span className="activity-planner-tomato" aria-hidden="true"/>
              <span aria-hidden="true">{total} / {capacity??'—'}</span>
              {overCapacity>0&&<span className="activity-planner-capacity-over" aria-hidden="true">+{overCapacity}</span>}
            </output>
            {queue.some(activity=>!activity.retainedMerge)&&<button type="button" className="icon-btn activity-planner-order-toggle"
              aria-label={editingStructure?'完成整理':'整理顺序'} title={editingStructure?'完成整理':'整理顺序'}
              aria-pressed={editingStructure} onClick={()=>setEditingStructure(value=>!value)}>
              {editingStructure?<Check size={16} aria-hidden="true"/>:<ListOrdered size={16} aria-hidden="true"/>}
            </button>}
          </div>
        </div>
        {queue.length>0?<PlannedTodos activityPlan={activityPlan} planning editingStructure={editingStructure} onUnmerge={startUnmerge}
          groupBudgets={groupBudgets} onGroupBudgetChange={setGroupBudget}/>:
          <p className="activity-planner-empty">从待整理活动选入今天要做的事。</p>}
      </section>
    </div>
    {editor?.kind==='unmerge'&&<form className="activity-planner-editor activity-merge-allocation" onSubmit={saveUnmerge}>
      <h3>拆开合并项</h3>
      {!editor.distribute&&<p>已完成的 {editor.assignments.length} 个番茄将留在原合并项。</p>}
      {editor.distribute&&editor.assignments.map((value,index)=><label key={index}>番茄 {index+1}
        <select autoFocus={index===0} value={value}
         onChange={event=>setEditor({...editor,assignments:editor.assignments.map((id,slot)=>slot===index?event.target.value:id)})}>
          <option value={KEEP_MERGED}>留在原合并项</option>
          {editor.sources.map(source=><option key={source.id} value={source.id}>{source.title}</option>)}
        </select>
      </label>)}
      <div className="activity-planner-actions">
        <button type="button" className="guide-link" onClick={()=>{setEditor(null);setError('')}}>取消</button>
        {editor.distribute?
          <button type="button" className="secondary" onClick={()=>setEditor({
           ...editor,distribute:false,assignments:editor.assignments.map(()=>KEEP_MERGED),
          })}>全部留在原项</button>:
          <button type="button" className="secondary" onClick={()=>setEditor({...editor,distribute:true})}>分配到子活动</button>}
        <button type="submit" className="primary">{editor.distribute?'拆开并保存':'拆开并保留记录'}</button>
      </div>
    </form>}
    {(editor?.kind==='merge'||editor?.kind==='rename')&&<form className="activity-planner-editor" onSubmit={saveEdit}>
      <label>{editor.kind==='merge'?'合并后的活动名称':'活动名称'}
        <input autoFocus required maxLength={160} value={editor.text} onChange={event=>setEditor({...editor,text:event.target.value})}/>
      </label>
      {editor.groupId!==undefined&&splitGroups.size>0&&<label>所属活动
        <select value={editor.groupId} onChange={event=>setEditor({...editor,groupId:event.target.value})}>
          <option value="">独立活动</option>
          {[...splitGroups.values()].map(parent=><option key={parent.id} value={parent.id}>{parent.title}</option>)}
        </select>
      </label>}
      <div className="activity-planner-actions">
        {editor.kind==='rename'&&<button type="button" className="guide-link" onClick={()=>{
          if(commit(activities.filter(item=>item.id!==editor.id))) {
            setMergeIds(ids=>ids.filter(id=>id!==editor.id))
            setEditor(null)
          }
        }}>移除活动</button>}
        <button type="button" className="secondary" onClick={()=>{setEditor(null);setError('')}}>取消</button>
        <button type="submit" className="primary">保存</button>
      </div>
    </form>}
    {editor?.kind!=='split'&&(error||storageError)&&<p className="form-error" role="alert">{error||storageError}</p>}
    <details className="activity-planner-editor activity-planner-bulk-section">
      <summary>批量添加活动</summary>
      <form className="activity-planner-bulk" onSubmit={addBulk}>
        <p id="activity-bulk-help">每行一项。标题下一行以「-」开头，就会归到该标题下。</p>
        <textarea id="activity-bulk-input" aria-label="批量添加活动" aria-describedby="activity-bulk-help" rows={5}
          placeholder="在这里输入或粘贴活动清单"
          value={bulkText} onChange={event=>{setBulkText(event.target.value);setBulkError('');setBulkCount(0)}}/>
        <figure className="activity-planner-bulk-example">
          <figcaption>示例</figcaption>
          <pre>{`写周报
- 汇总本周进展
- 写下周计划

准备组会
- 整理实验图表
- 写汇报提纲

预约会议室`}</pre>
        </figure>
        {bulkError&&<p className="form-error" role="alert">{bulkError}</p>}
        <div className="activity-planner-bulk-actions">
          <button type="submit" className="secondary" disabled={!bulkText.trim()}><Plus size={15}/> 批量添加</button>
          {bulkCount>0&&<span role="status">已添加 {bulkCount} 项活动</span>}
        </div>
      </form>
    </details>
  </section>
}
