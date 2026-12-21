import {useState} from 'react'
import {Plus,Check,Pencil,Trash2,Archive,ArchiveRestore,ChevronDown,Inbox as InboxIcon} from 'lucide-react'
import {emptyInbox,addInboxItem,renameInboxItem,toggleInboxItem,archiveInboxItem,archiveDoneInboxItems,restoreInboxItem,removeInboxItem,inboxGroups,INBOX_TEXT_MAX} from './inbox.js'
const ARCHIVE_PAGE=50
const dayLabel=iso=>{const d=new Date(iso);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
export default function Inbox({data=emptyInbox(),onChange}){
 const {open,done,archived}=inboxGroups(data)
 const [text,setText]=useState(''),[editing,setEditing]=useState(null),[error,setError]=useState('')
 const [showArchive,setShowArchive]=useState(false),[archiveLimit,setArchiveLimit]=useState(ARCHIVE_PAGE)
 const run=fn=>{try{onChange(fn());setError('');return true}catch(e){setError(e?.name==='QuotaExceededError'?'保存失败，浏览器存储空间不足。':e?.message||'待办保存失败。');return false}}
 const add=e=>{e.preventDefault();if(!text.trim())return;if(run(()=>addInboxItem(data,text)))setText('')}
 const finishEdit=()=>{
  if(!editing)return
  const item=data.items.find(x=>x.id===editing.id)
  if(!item||editing.text.trim()===item.text||run(()=>renameInboxItem(data,editing.id,editing.text)))setEditing(null)
 }
 const row=(item,kind)=><li key={item.id} className={`inbox-row inbox-row-${kind}`}>
  <button type="button" className="inbox-check" role="checkbox" aria-checked={Boolean(item.doneAt)}
   aria-label={item.doneAt?`标为未完成：${item.text}`:`完成：${item.text}`} title={item.doneAt?'标为未完成':'完成'}
   onClick={()=>run(()=>toggleInboxItem(data,item.id))}>{item.doneAt&&<Check size={13} strokeWidth={3} aria-hidden="true"/>}</button>
  {editing?.id===item.id?<input className="inbox-edit" aria-label="编辑待办事项" autoFocus maxLength={INBOX_TEXT_MAX}
   value={editing.text} onChange={e=>setEditing({...editing,text:e.target.value})} onBlur={finishEdit}
   onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();finishEdit()}if(e.key==='Escape'){e.preventDefault();setEditing(null)}}}/>
   :<span className="inbox-text">{item.text}</span>}
  {kind!=='open'&&<time className="inbox-date" dateTime={item.doneAt} title="完成日期">{dayLabel(item.doneAt)}</time>}
  <div className="inbox-tools">
   {kind==='open'&&<button type="button" className="icon-btn" aria-label={`编辑：${item.text}`} title="编辑"
    onClick={()=>setEditing({id:item.id,text:item.text})}><Pencil size={14} aria-hidden="true"/></button>}
   {kind==='done'&&<button type="button" className="icon-btn" aria-label={`归档：${item.text}`} title="归档"
    onClick={()=>run(()=>archiveInboxItem(data,item.id))}><Archive size={14} aria-hidden="true"/></button>}
   {kind==='archived'&&<button type="button" className="icon-btn" aria-label={`放回待办：${item.text}`} title="放回待办"
    onClick={()=>run(()=>restoreInboxItem(data,item.id))}><ArchiveRestore size={14} aria-hidden="true"/></button>}
   <button type="button" className="icon-btn" aria-label={`删除：${item.text}`} title="删除" onMouseDown={e=>e.preventDefault()}
    onClick={()=>{if(run(()=>removeInboxItem(data,item.id))&&editing?.id===item.id)setEditing(null)}}><Trash2 size={14} aria-hidden="true"/></button>
  </div>
 </li>
 return <div className="inbox-page">
  <section className="card inbox-card">
   <form className="inbox-add" onSubmit={add}>
    <Plus size={18} aria-hidden="true"/>
    <input aria-label="添加待办事项" placeholder="添加要做的事，按回车保存" maxLength={INBOX_TEXT_MAX} value={text} onChange={e=>setText(e.target.value)}/>
    <button type="submit" className="primary" disabled={!text.trim()}>添加</button>
   </form>
   {error&&<p className="form-error" role="alert">{error}</p>}
   <div className="inbox-section-title"><h2><InboxIcon size={16} aria-hidden="true"/>待办</h2><span>{open.length} 项</span></div>
   {open.length?<ul className="inbox-list">{open.map(item=>row(item,'open'))}</ul>
    :<p className="inbox-empty">{data.items.length?'都做完了。想到新的事情，随时写在上面。':'这里用来随手记下要做的事。写在上面，按回车就加进来。'}</p>}
  </section>
  {done.length>0&&<section className="card inbox-card">
   <div className="inbox-section-title"><h2><Check size={16} aria-hidden="true"/>已完成</h2><span>{done.length} 项</span>
    <button type="button" className="secondary inbox-archive-all" onClick={()=>run(()=>archiveDoneInboxItems(data))}><Archive size={14} aria-hidden="true"/>全部归档</button></div>
   <ul className="inbox-list">{done.map(item=>row(item,'done'))}</ul>
  </section>}
  {archived.length>0&&<section className="card inbox-card inbox-archive">
   <button type="button" className="inbox-archive-toggle" aria-expanded={showArchive} aria-controls="inbox-archive-list" onClick={()=>setShowArchive(!showArchive)}>
    <Archive size={16} aria-hidden="true"/><span>已归档</span><small>{archived.length} 项</small><ChevronDown size={16} aria-hidden="true" className={showArchive?'is-open':''}/>
   </button>
   {showArchive&&<div id="inbox-archive-list">
    <ul className="inbox-list">{archived.slice(0,archiveLimit).map(item=>row(item,'archived'))}</ul>
    {archived.length>archiveLimit&&<button type="button" className="secondary inbox-more" onClick={()=>setArchiveLimit(archiveLimit+ARCHIVE_PAGE)}>再显示 {Math.min(ARCHIVE_PAGE,archived.length-archiveLimit)} 项</button>}
   </div>}
  </section>}
 </div>
}
