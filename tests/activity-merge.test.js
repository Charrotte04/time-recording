import assert from 'node:assert/strict'
import test from 'node:test'
import {combineActivities,KEEP_MERGED,restoreMergedActivities,splitSource} from '../src/activityMerge.js'

const sources = [
  {id:'outline',title:'列提纲',estimate:3,selected:false,marks:[1],splitFrom:{id:'report',title:'写报告'}},
  {id:'email',title:'回邮件',estimate:1,selected:false,marks:[0],extra:1},
]
const combined = combineActivities({id:'combined',title:'报告和联络',estimate:2,selected:true},sources)

test('undoing an unstarted merge restores the original activity settings',()=>{
  assert.deepEqual(restoreMergedActivities(combined,combined.mergeSources,[]),sources)
})

test('unmerging distributes new work while preserving prior work and retained marks',()=>{
  const completed = {...combined,marks:[0,1],extra:2}
  const [outline,email,retained] = restoreMergedActivities(
    completed,combined.mergeSources,['outline',KEEP_MERGED,'email',KEEP_MERGED],
  )
  assert.deepEqual(outline,{...sources[0],selected:true,marks:[1,0],extra:0})
  assert.deepEqual(email,{...sources[1],selected:true,extra:2})
  assert.deepEqual(retained.marks,[1])
  assert.equal(retained.extra,1)
  assert.equal(retained.retainedMerge,true)
  assert.equal(retained.mergeSources,undefined)
})

test('assigning all work removes the merged row and counts excess on the recipient',()=>{
  const completed = {...combined,marks:[0],extra:1}
  const restored = restoreMergedActivities(completed,combined.mergeSources,['email','email'])
  assert.equal(restored.length,2)
  assert.deepEqual(restored[0],sources[0])
  assert.deepEqual(restored[1],{...sources[1],selected:true,extra:3})
})

test('rejecting missing or invalid destinations prevents silently losing work',()=>{
  const completed = {...combined,marks:[0]}
  assert.throws(()=>restoreMergedActivities(completed,combined.mergeSources,[]))
  assert.throws(()=>restoreMergedActivities(completed,combined.mergeSources,['missing']))
})

test('merging sibling activities keeps their common parent, including older saved merges',()=>{
  const parent = {id:'report',title:'写报告'}
  const siblings = [sources[0],{...sources[1],splitFrom:parent}]
  assert.deepEqual(combineActivities({id:'combined'},siblings).splitFrom,parent)
  assert.deepEqual(splitSource({mergeSources:siblings}),parent)
  assert.deepEqual(splitSource({mergeSources:[{mergeSources:siblings},siblings[0]]}),parent)
  assert.equal(splitSource(combined),undefined)
})
