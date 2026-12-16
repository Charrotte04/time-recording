import assert from 'node:assert/strict'
import test from 'node:test'
import {activitiesForDate,updatePlannedActivities,validateActivityPlanning} from '../src/activityPlanning.js'
import {loadPreferences,PREFERENCES_KEY} from '../src/preferences.js'
import {parseBundle} from '../src/backupBundle.js'
import {DEFAULT_CATEGORIES} from '../src/categories.js'
import {DEFAULT_PROJECTS} from '../src/projects.js'
import {defaultRewards} from '../src/rewards.js'
import {createEncryption,unlockEncryption} from '../src/journalCrypto.js'
import {readDelta,writeDelta} from '../src/deltaSync.js'
import {mergeJournal} from '../src/syncModel.js'

const today='2026-12-16', tomorrow='2026-12-17'
const group={id:'report-group',title:'准备报告'}
const backlog={id:'outline',title:'写下报告提纲',estimate:2,selected:false,splitFrom:group}
const planned={id:'slides',title:'整理会议幻灯片',estimate:3,selected:true,marks:[0,1],extra:1,splitFrom:group}
const datedBudget={hours:[9,10,14],pace:15,reservePlanning:true}
const groupBudgets={[group.id]:5}
const planning={backlog:[backlog],days:{[today]:{activities:[planned],budget:datedBudget,groupBudgets}}}

const memoryStorage=entries=>{
 const map=new Map(entries)
 return {get length(){return map.size},key:index=>[...map.keys()][index]??null,
  getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)}
}

test('existing local work migrates once and unscheduled work appears on the next date',()=>{
 const storage=memoryStorage([
  [`time-recording-activity-plan-v1:${today}`, JSON.stringify([planned,backlog])],
  [`time-recording-pomodoro-budget-v1:${today}`, JSON.stringify(datedBudget)],
  [`time-recording-activity-group-budgets-v1:${today}`, JSON.stringify(groupBudgets)],
 ])
 const preferences=loadPreferences(storage)
 assert.deepEqual(preferences.activityPlanning,planning)
 assert.deepEqual(activitiesForDate(preferences.activityPlanning,tomorrow),[backlog])
 assert.deepEqual(activitiesForDate(preferences.activityPlanning,today),[backlog,planned])
 const moved=updatePlannedActivities(preferences.activityPlanning,tomorrow,[{...backlog,selected:true}])
 assert.deepEqual(activitiesForDate(moved,today),[planned])
 assert.deepEqual(activitiesForDate(moved,tomorrow),[{...backlog,selected:true}])
 storage.setItem(PREFERENCES_KEY,JSON.stringify({...preferences,activityPlanning:moved}))
 assert.deepEqual(loadPreferences(storage).activityPlanning,moved)
 storage.setItem(PREFERENCES_KEY,JSON.stringify({subtitle:'从旧备份恢复'}))
 assert.equal(loadPreferences(storage).activityPlanning,undefined)
})

test('backup validates and preserves the backlog, estimates, hierarchy and marks',()=>{
 const preferences={subtitle:'专注',activityPlanning:planning}
 const decoded=parseBundle(JSON.stringify({version:'1.4',records:[],preferences}))
 assert.deepEqual(decoded.settings.preferences,preferences)
 assert.throws(()=>validateActivityPlanning({...planning,backlog:[{...planned,selected:false}]}),/活动规划/)
})

test('independent planning edits and other preferences changes merge together',()=>{
 const base={records:[],deliverables:[],categories:DEFAULT_CATEGORIES,projects:DEFAULT_PROJECTS,
  goals:{},todos:{},rewards:defaultRewards(),preferences:{subtitle:'原来的副标题'}}
 const local={...base,preferences:{...base.preferences,activityPlanning:planning}}
 const remote={...base,preferences:{subtitle:'另一台设备修改的副标题'}}
 const merged=mergeJournal(base,local,remote)
 assert.deepEqual(merged.conflicts,[])
 assert.deepEqual(merged.journal?.preferences,{...remote.preferences,activityPlanning:planning})
})

test('two devices round-trip new planning data through encrypted incremental sync',async()=>{
 let revision=0
 const stored=new Map()
 const client={async rpc(name,args){
  if(name==='save_journal_delta'){
   assert.equal(args.p_revision,revision)
   assert.ok(!JSON.stringify(args.p_changes).includes(planned.title))
   revision++
   for(const item of args.p_changes)stored.set(item.token,{...item,revision})
   return {data:{revision}}
  }
  assert.equal(name,'read_journal_delta')
  const items=[...stored.values()].filter(item=>item.revision>args.p_since&&item.token>args.p_after)
   .sort((a,b)=>a.token<b.token?-1:a.token>b.token?1:0)
  return {data:{revision:args.p_revision,items,more:false}}
 }}
 const user='planning-sync-test',pass='synthetic-planning-test-passphrase'
 const setup=await createEncryption(user,pass)
 const base={records:[],deliverables:[],categories:DEFAULT_CATEGORIES,projects:DEFAULT_PROJECTS,
  goals:{},todos:{},rewards:defaultRewards()}
 const first=await writeDelta(client,base,0,setup.unlocked,null)
 const other=await unlockEncryption(first.envelope,user,pass)
 const downloaded=await readDelta(client,{revision:first.revision,payload:first.envelope},other,null)
 const updated={...base,preferences:{subtitle:'专注',activityPlanning:planning}}
 const saved=await writeDelta(client,updated,first.revision,setup.unlocked,downloaded)
 const read=await readDelta(client,{revision:saved.revision,payload:saved.envelope},other,
  {encrypted:true,revision:first.revision,base:downloaded.journal})
 assert.deepEqual(read.journal.preferences,updated.preferences)
})
