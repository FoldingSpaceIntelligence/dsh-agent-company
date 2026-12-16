import test from 'node:test'
import assert from 'node:assert/strict'
import {diagnostic,recordAudit,tracks} from './efficiency.js'
const now=Date.now(), ago=ms=>new Date(now-ms).toISOString()
test('multiplication: missing, zero, fractional, uncapped, deduplicated and negative conclusions',()=>{
  const e={factors:{model:{score:2.5},tools:{score:3},data:{score:4}},iterations:[]}
  const read=()=>diagnostic({efficiency:e}).score
  assert.equal(read(),null);e.factors.feedback={score:2};assert.equal(read(),0)
  e.iterations=Array.from({length:23},(_,id)=>({id:`test${id}`,verdict:id%2?'refuted':'validated',evidence:'control'}))
  e.iterations.push(e.iterations[0],{id:'a',verdict:'validated',evidence:'待补'},{id:'b',verdict:'running',evidence:'sample'})
  assert.equal(read(),1380);e.factors.data.score=0;assert.equal(read(),0);e.factors.model.score=6;assert.equal(read(),null)
})
test('rolling samples reject reversed, invalid, future and expired timestamps, distinguish missing from zero',()=>{
  const a={status:'answered',createdAt:ago(5000),answeredAt:ago(4000),commissionId:'a',firstReportAt:ago(4000)}
  const c={asks:[a,{...a,createdAt:ago(9000),firstReportAt:undefined},...[ago(6000),ago(-1),'bad',ago(32*86400000)].map(answeredAt=>({...a,answeredAt})),{status:'open',createdAt:ago(90000000)}],commissions:[{id:'a',status:'active',dependsOn:['b']},{id:'c',status:'done',evidence:'check',createdAt:ago(9000),completedAt:ago(2100)}]}
  const f=diagnostic(c,now).flow
  assert.deepEqual([f.decision,f.sync,f.execution],[{n:2,ms:3000},{n:1,ms:0},{n:1,ms:6900}]);assert.equal(f.late,1);assert.equal(f.waiting,1)
})
test('infrastructure requires evidence, expires, and ranks only by evidence gap; self ratings and receipts do not imply sales',()=>{
  const e={},c={efficiency:e,asks:[{reminderAt:ago(50),reminder:'sent'}]},r={focus:'获客成交',rows:[{id:'a',name:'获客成交',assigned:true,status:'受阻',jobStatus:'active'}]}
  const read=()=>diagnostic(c,now), audit={metric:'0/5',evidence:'log #1',track:'routing',level:0}
  assert.equal(read().points,4);assert.equal(read().ranked[0],'routing');assert.equal(read().infra[3].level,null)
  const reviewed=diagnostic({...c,review:r},now); assert.equal(reviewed.focus,undefined); assert.equal(reviewed.ranked[0],'routing')
  assert.throws(()=>recordAudit(e,{...audit,evidence:' '},ago(5),'test'));recordAudit(e,audit,ago(5),'test');assert.equal(read().assessed,2);assert.equal(read().points,4)
  for (const track in tracks) recordAudit(e,{...audit,track,level:5},ago(10),'test')
  assert.equal(read().points,100);assert.equal(read().ranked.length,0);assert.equal(diagnostic(c,now+32*86400000).assessed,0)
})
