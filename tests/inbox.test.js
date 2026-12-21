import test from 'node:test'
import assert from 'node:assert/strict'
import {emptyInbox,validateInbox,addInboxItem,renameInboxItem,toggleInboxItem,archiveInboxItem,archiveDoneInboxItems,restoreInboxItem,removeInboxItem,inboxGroups,INBOX_TEXT_MAX} from '../src/inbox.js'
import {validatePreferences} from '../src/preferences.js'
const T1='2026-12-21T10:00:00.000Z',T2='2026-12-21T11:00:00.000Z',T3='2026-12-21T12:00:00.000Z'
const two=()=>addInboxItem(addInboxItem(emptyInbox(),'买牛奶',T1,'a'),' 写周报 ',T2,'b')
test('adding trims the text and puts the new item first',()=>{
 const data=two()
 assert.deepEqual(data.items.map(x=>x.text),['写周报','买牛奶'])
 assert.deepEqual(data.items[0],{id:'b',text:'写周报',createdAt:T2,doneAt:null,archivedAt:null})
})
test('empty and too long text are refused',()=>{
 assert.throws(()=>addInboxItem(emptyInbox(),'   ',T1))
 assert.throws(()=>addInboxItem(emptyInbox(),'字'.repeat(INBOX_TEXT_MAX+1),T1))
 assert.throws(()=>renameInboxItem(two(),'a',''))
 assert.equal(renameInboxItem(two(),'a',' 买燕麦奶 ').items[1].text,'买燕麦奶')
})
test('an item moves from open to done to archived and back',()=>{
 let data=toggleInboxItem(two(),'a',T3)
 assert.deepEqual(inboxGroups(data).open.map(x=>x.id),['b'])
 assert.deepEqual(inboxGroups(data).done.map(x=>x.id),['a'])
 data=archiveInboxItem(data,'a',T3)
 assert.deepEqual(inboxGroups(data).archived.map(x=>x.id),['a'])
 assert.equal(inboxGroups(data).done.length,0)
 data=restoreInboxItem(data,'a')
 assert.deepEqual(inboxGroups(data).open.map(x=>x.id),['b','a'])
 assert.equal(data.items[1].doneAt,null)
})
test('an open item cannot be archived, and archiving all only takes the done ones',()=>{
 assert.deepEqual(archiveInboxItem(two(),'a',T3),two())
 const data=archiveDoneInboxItems(toggleInboxItem(two(),'b',T3),T3)
 assert.deepEqual(inboxGroups(data).archived.map(x=>x.id),['b'])
 assert.deepEqual(inboxGroups(data).open.map(x=>x.id),['a'])
})
test('unchecking an archived item returns it to the open list',()=>{
 const data=toggleInboxItem(archiveInboxItem(toggleInboxItem(two(),'a',T3),'a',T3),'a',T3)
 assert.deepEqual(data.items.find(x=>x.id==='a'),{id:'a',text:'买牛奶',createdAt:T1,doneAt:null,archivedAt:null})
})
test('done and archived lists show the most recently finished first',()=>{
 const data=toggleInboxItem(toggleInboxItem(two(),'b',T2),'a',T3)
 assert.deepEqual(inboxGroups(data).done.map(x=>x.id),['a','b'])
 assert.deepEqual(inboxGroups(archiveDoneInboxItems(data,T3)).archived.map(x=>x.id),['a','b'])
})
test('removing deletes only that item',()=>assert.deepEqual(removeInboxItem(two(),'b').items.map(x=>x.id),['a']))
test('validation rejects duplicates, bad times and archived items that are not done',()=>{
 const item={id:'a',text:'买牛奶',createdAt:T1,doneAt:null,archivedAt:null}
 assert.throws(()=>validateInbox({items:[item,item]}))
 assert.throws(()=>validateInbox({items:[{...item,createdAt:'昨天'}]}))
 assert.throws(()=>validateInbox({items:[{...item,archivedAt:T2}]}))
 assert.throws(()=>validateInbox({items:[{...item,text:''}]}))
 assert.throws(()=>validateInbox({}))
 assert.deepEqual(validateInbox({items:[{id:'a',text:'买牛奶',createdAt:T1}]}).items[0],item)
})
test('preferences keep the inbox through a JSON roundtrip',()=>{
 const inbox=archiveDoneInboxItems(toggleInboxItem(two(),'a',T3),T3)
 assert.deepEqual(validatePreferences(JSON.parse(JSON.stringify({subtitle:'test',inbox}))).inbox,inbox)
 assert.equal(validatePreferences({subtitle:'test'}).inbox,undefined)
 assert.throws(()=>validatePreferences({subtitle:'test',inbox:{items:[{id:'a'}]}}))
})
test('JSON backup and cloud merge retain the inbox',async()=>{
 const {parseBundle}=await import('../src/backupBundle.js'),{mergeJournal}=await import('../src/syncModel.js'),{DEFAULT_CATEGORIES}=await import('../src/categories.js'),{DEFAULT_PROJECTS}=await import('../src/projects.js'),{defaultRewards}=await import('../src/rewards.js')
 const base={records:[],categories:DEFAULT_CATEGORIES,projects:DEFAULT_PROJECTS,deliverables:[],goals:{},todos:{},rewards:defaultRewards()}
 const inbox=toggleInboxItem(two(),'a',T3),local={...base,preferences:{subtitle:'test',inbox}}
 assert.deepEqual(parseBundle(JSON.stringify({...local,version:'1.4'})).settings.preferences.inbox,inbox)
 assert.deepEqual(mergeJournal(base,local,base).journal.preferences.inbox,inbox)
})
