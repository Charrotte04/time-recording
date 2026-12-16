import assert from 'node:assert/strict'
import test from 'node:test'
import {parseBulkActivities} from '../src/activityBulk.js'

test('parses both colon styles, blank lines and indented bullet items',()=>{
  assert.deepEqual(parseBulkActivities('活动 A：\r\n\r\n  - 活动 A-1\r\n  - 活动 A-2\r\n\r\n活动 B:\r\n* 活动 B-1\r\n• 活动 B-2'),[
    {title:'活动 A',activities:['活动 A-1','活动 A-2']},
    {title:'活动 B',activities:['活动 B-1','活动 B-2']},
  ])
})

test('keeps standalone activities in input order around groups',()=>{
  assert.deepEqual(parseBulkActivities('- 整理桌面\n邮件：\n- 回邮件\n预约时间\n收拾文件'),[
    {activities:['整理桌面']},
    {title:'邮件',activities:['回邮件']},
    {activities:['预约时间']},
    {activities:['收拾文件']},
  ])
})

test('rejects empty groups and titles without losing line numbers',()=>{
  assert.throws(()=>parseBulkActivities('空分组：\n\n另一个分组：\n- 任务'),/空分组/)
  assert.throws(()=>parseBulkActivities('标题：\n-'),/第 2 行/)
  assert.throws(()=>parseBulkActivities('先添加活动\n'+'字'.repeat(161)),/第 2 行/)
  assert.deepEqual(parseBulkActivities('\n \t '),[])
})

test('a plain heading followed by bullets starts a group without a colon',()=>{
  assert.deepEqual(parseBulkActivities('活动 A\n  - 活动 A-1\n  - 活动 A-2\n\n活动 B\n\n- 活动 B-1\n- 活动 B-2'),[
    {title:'活动 A',activities:['活动 A-1','活动 A-2']},
    {title:'活动 B',activities:['活动 B-1','活动 B-2']},
  ])
})
