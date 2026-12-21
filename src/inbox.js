// The to-do inbox: things to do that are not tied to a day. An item is open, then done, then archived.
export const INBOX_TEXT_MAX=200
export const INBOX_ITEM_MAX=5000
export const emptyInbox=()=>({items:[]})
const isTime=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))
export function validateInbox(value){
 if(!value||typeof value!=='object'||!Array.isArray(value.items)||value.items.length>INBOX_ITEM_MAX)throw new Error('待办事项数据无效。')
 const ids=new Set()
 const items=value.items.map(item=>{
  if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.text!=='string'||!item.text.trim()||item.text.length>INBOX_TEXT_MAX||!isTime(item.createdAt))throw new Error('待办事项无效。')
  const doneAt=item.doneAt??null,archivedAt=item.archivedAt??null
  if((doneAt!==null&&!isTime(doneAt))||(archivedAt!==null&&!isTime(archivedAt))||(archivedAt!==null&&doneAt===null))throw new Error('待办事项的完成或归档时间无效。')
  ids.add(item.id)
  return {id:item.id,text:item.text,createdAt:item.createdAt,doneAt,archivedAt}
 })
 return {items}
}
const stamp=now=>(now instanceof Date?now:new Date(now??Date.now())).toISOString()
const change=(data,id,fn)=>({items:data.items.map(item=>item.id===id?fn(item):item)})
const cleanText=text=>{
 const value=String(text??'').trim()
 if(!value)throw new Error('待办内容不能为空。')
 if(value.length>INBOX_TEXT_MAX)throw new Error(`待办内容最多 ${INBOX_TEXT_MAX} 个字符。`)
 return value
}
// New items go first, so what was just typed shows right under the input.
export function addInboxItem(data,text,now,id=crypto.randomUUID()){
 if(data.items.length>=INBOX_ITEM_MAX)throw new Error('待办事项已达上限，请先删除一些已归档的事项。')
 return validateInbox({items:[{id,text:cleanText(text),createdAt:stamp(now),doneAt:null,archivedAt:null},...data.items]})
}
export const renameInboxItem=(data,id,text)=>{const value=cleanText(text);return change(data,id,item=>({...item,text:value}))}
// Unchecking an item brings it back to the open list, also from the archive.
export const toggleInboxItem=(data,id,now)=>change(data,id,item=>item.doneAt?{...item,doneAt:null,archivedAt:null}:{...item,doneAt:stamp(now)})
export const archiveInboxItem=(data,id,now)=>change(data,id,item=>item.doneAt&&!item.archivedAt?{...item,archivedAt:stamp(now)}:item)
export function archiveDoneInboxItems(data,now){const at=stamp(now);return {items:data.items.map(item=>item.doneAt&&!item.archivedAt?{...item,archivedAt:at}:item)}}
export const restoreInboxItem=(data,id)=>change(data,id,item=>({...item,doneAt:null,archivedAt:null}))
export const removeInboxItem=(data,id)=>({items:data.items.filter(item=>item.id!==id)})
const newestFirst=key=>(a,b)=>Date.parse(b[key])-Date.parse(a[key])
export function inboxGroups(data){
 const open=[],done=[],archived=[]
 for(const item of data.items)(item.archivedAt?archived:item.doneAt?done:open).push(item)
 return {open,done:done.sort(newestFirst('doneAt')),archived:archived.sort(newestFirst('doneAt'))}
}
