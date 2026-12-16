import assert from 'node:assert/strict'
import test from 'node:test'
import {moveOutlineRow,outlineRows,plannedTodoRows,totalPlannedPomodoros} from '../src/activityOutline.js'

const activity = (id,estimate,extra={})=>({id,title:id,estimate,selected:true,...extra})
const row = (activities,id)=>outlineRows(activities).find(item=>item.activity.id===id)

test('indenting under the previous sibling creates a parent budget without counting it twice',()=>{
  const original = [activity('A',5),activity('B',2),activity('C',3)]
  const withB = moveOutlineRow(original,row(original,'B'),'indent')
  const withC = moveOutlineRow(withB,row(withB,'C'),'indent')
  assert.deepEqual(outlineRows(withC).map(({activity,parent})=>[activity.id,parent?.id]),[['A',undefined],['B','A'],['C','A']])
  assert.equal(row(withC,'A').allocated,5)
  assert.equal(totalPlannedPomodoros(withC),5)
})

test('moving a parent moves its subtree; outdent restores a sibling after the parent',()=>{
  const items = [activity('A',5),activity('B',2,{outlineParentId:'A'}),activity('C',3,{outlineParentId:'A'}),activity('D',1)]
  const moved = moveOutlineRow(items,row(items,'A'),'down')
  assert.deepEqual(outlineRows(moved).map(({activity})=>activity.id),['D','A','B','C'])
  const outdented = moveOutlineRow(items,row(items,'B'),'outdent')
  assert.deepEqual(outlineRows(outdented).map(({activity,parent})=>[activity.id,parent?.id]),[['A',undefined],['C','A'],['B',undefined],['D',undefined]])
})

test('adding children preserves prior recorded work on a former standalone task',()=>{
  const items = [activity('A',5,{marks:[0]}),activity('B',2,{outlineParentId:'A'})]
  assert.deepEqual(plannedTodoRows(items).map(({activity})=>activity.id),['A','B'])
  assert.equal(totalPlannedPomodoros(items),2)
})

test('split activities appear below an inline parent and their budget does not add to the total',()=>{
  const parent = {id:'group',title:'活动 A'}
  const items = [activity('A-1',2,{splitFrom:parent}),activity('B',1),activity('A-2',3,{splitFrom:parent})]
  assert.deepEqual(outlineRows(items).map(({activity,depth})=>[activity.id,depth]),[
    ['split:group',0],['A-1',1],['A-2',1],['B',0],
  ])
  assert.equal(row(items,'split:group').allocated,5)
  assert.deepEqual(plannedTodoRows(items).map(({activity})=>activity.id),['A-1','A-2','B'])
  assert.equal(totalPlannedPomodoros(items),6)
})

test('inline groups move as a unit and support indenting into and out of the group',()=>{
  const parent = {id:'group',title:'活动 A'}
  const items = [activity('A-1',2,{splitFrom:parent}),activity('B',1),activity('A-2',3,{splitFrom:parent})]
  const moved = moveOutlineRow(items,row(items,'split:group'),'down')
  assert.deepEqual(outlineRows(moved).map(({activity})=>activity.id),['B','split:group','A-1','A-2'])
  const indented = moveOutlineRow(items,row(items,'B'),'indent')
  assert.deepEqual(outlineRows(indented).map(({activity,depth})=>[activity.id,depth]),[
    ['split:group',0],['A-1',1],['A-2',1],['B',1],
  ])
  const outdented = moveOutlineRow(indented,row(indented,'A-1'),'outdent')
  assert.deepEqual(outlineRows(outdented).map(({activity,depth})=>[activity.id,depth]),[
    ['split:group',0],['A-2',1],['B',1],['A-1',0],
  ])
})
