// Pure read model. Never infer a customer event from a message, task or model call.
export const tracks = {
  routing:['模型与 Token 路由','记录任务、模型和 Token 用量','按难度分流，设置预算与回退','同一批样本对比质量和成本','统计每次验收通过的成本与延迟','持续监测质量退化并验证回滚'],
  harness:['电脑与 Harness 工具','在目标电脑完成一次可核验操作','关键流程权限与故障清单','重复测试成功率与人工接管率','验证中断恢复、幂等和回滚','版本升级自动回归并追踪事故'],
  assets:['公司数据资产','委托有来源、时间与证据','业务对象可按唯一标识追溯','校验去重、权限、时效和覆盖率','抽样检索比对原始记录','持续监控漂移，验证恢复与复用'],
  outcomes:['真实业务反馈','真实外部事件与原始回执关联','来源、结果和损失可对账','排除内部测试，复核转化分母','对照实验确认改动对业务的影响','持续复测并将偏差回写决策'],
  im:['IM 系统接入','消息接口有受理回执','入站事件正确归属到委托','请求、答复、执行回传逐项关联','补测超时、重放、去重和权限','监控漏达、延迟和备用通道'],
}
const keys = ['model','tools','data','feedback']
const day=86400000
export const proof=v=>typeof v==='string' && !!v.trim() && !/^(无|未知|待补|待核实|待验证|暂无|—|-|n\/a)$/i.test(v.trim())
const stamp=s=>typeof s==='string'?Date.parse(s):NaN
export function recordAudit(e, item, now, by) {
  const {track,level,evidence,metric}=item||{}
  if (!Object.hasOwn(tracks,track) || !Number.isInteger(level) || level<0 || level>5 || !proof(metric) || !proof(evidence) || metric.length>240 || evidence.length>500)
    throw Error('基建复核须指定维度、0–5 整数等级、实测结果（≤240 字）及可复核依据（≤500 字）')
  e.audits=[...(e.audits||[]).filter(a=>a.track!==track),{track,level,evidence:evidence.trim(),metric:metric.trim(),at:now,by}]
}
export function diagnostic(c,now=Date.now()) {
  const e=c.efficiency||{}, jobs=c.commissions||[], asks=c.asks||[]
  const recent=s=>stamp(s)<=now && stamp(s)>=now-30*day
  const range=(a,b)=>recent(b)&&stamp(b)>=stamp(a)
  const median=xs=>{
    const a=xs.sort((x,y)=>x-y), n=a.length
    return {n,ms:n?(a[Math.floor(n/2)]+a[Math.floor((n-1)/2)])/2:null}
  }
  const done=jobs.filter(j=>j.status==='done'&&proof(j.evidence)&&range(j.createdAt,j.completedAt))
  const live=jobs.filter(j=>['active','blocked'].includes(j.status))
  const decided=asks.filter(a=>a.status==='answered' && range(a.createdAt,a.answeredAt))
  const linked=decided.filter(a=>a.commissionId && jobs.some(j=>j.id===a.commissionId))
  const synced=linked.filter(a=>range(a.answeredAt,a.firstReportAt))
  const open=asks.filter(a=>a.status==='open')
  const flow={execution:median(done.map(j=>stamp(j.completedAt)-stamp(j.createdAt))),
    decision:median(decided.map(a=>stamp(a.answeredAt)-stamp(a.createdAt))),
    sync:median(synced.map(a=>stamp(a.firstReportAt)-stamp(a.answeredAt))),
    linked:linked.length,open:open.length,live:live.length,blocked:live.filter(j=>j.status==='blocked').length,
    waiting:live.filter(j=>j.dependsOn?.some(id=>jobs.find(x=>x.id===id)?.status!=='done')).length,
    covered:live.filter(j=>[j.progress,j.evidence,j.source,j.next].every(proof)).length,
    late:open.filter(a=>now-stamp(a.createdAt)>day).length}
  const values=keys.map(k=>e.factors?.[k]?.score).map(v=>Number.isFinite(v)&&v>=0&&v<=5?v:null)
  const count=new Set((e.iterations||[]).filter(i=>i.id&&['validated','refuted'].includes(i.verdict)&&proof(i.evidence)).map(i=>i.id)).size
  const score=values.includes(null)?null:Number(values.reduce((p,v)=>p*v,count).toFixed(4))
  const sample=jobs.filter(j=>recent(j.reportedAt)&&proof(j.source)&&proof(j.evidence))
  const receipts=asks.filter(a=>a.reminder==='sent' && recent(a.reminderAt))
  const signals={assets:sample.length?`${sample.length} 项委托已记录来源和带日期证据`:null,im:receipts.length?`${receipts.length} 次飞书接口受理，非已读或成交`:null}
  const infra=Object.entries(tracks).map(([track,[name,...checks]])=>{
    const audit=e.audits?.find(a=>a?.track===track&&Number.isInteger(a.level)&&a.level>=0&&a.level<=5&&proof(a.evidence)&&proof(a.metric))
    const current=audit && recent(audit.at)
    const level=current?audit.level:signals[track]?1:null
    const reason=audit&&!current?'实测已过期，需重新取证':level===null?'缺少当前实测基线':level===5?'已达当前最高档，保持复测':'已实测，仍有可验证的缺口'
    return {track,name,checks,level,audit,stale:!!audit&&!current,signal:signals[track],reason,priority:5-(level??0),
      next:level===5?'保持复测，监控退化':checks[level??0]}
  })
  const ranked=infra.filter(r=>r.priority>0).sort((a,b)=>b.priority-a.priority)
  const points=infra.reduce((s,r)=>s+4*(r.level??0),0), assessed=infra.filter(r=>r.level!==null).length
  return {flow,values,score,count,infra,points,assessed,ranked:ranked.map(r=>r.track)}
}
export function labBrief(c) {
  const d=diagnostic(c), p=d.infra.find(r=>r.track===d.ranked[0]), f=d.flow
  const time=x=>x.n?`${Math.round(x.ms/1000)} 秒（${x.n} 样本）`:'待测'
  return [`Agent 公司实际能力指数（自评 × 有证据的迭代）：${[...d.values,d.count].map(x=>x??'—').join(' × ')} = ${d.score??'待评'}。非百分制。`,
    `近30天中位时长：执行 ${time(f.execution)}，决策 ${time(f.decision)}，答复至首次证据回传 ${time(f.sync)}。在办回传齐全 ${f.covered}/${f.live}，等待前置 ${f.waiting}。`,
    `AI 基建完善度${d.assessed<5?'（已知下限）':''} ${d.points}/100，覆盖 ${d.assessed}/5：${d.infra.map(r=>r.name+' '+(r.level??'待测')).join('、')}。`,
    p?`优先${p.level===null?'取证':'改善'}：${p.name}，${p.reason}。${p.next}。先核对投入与预期收益，不得因此扩大授权。`:'保持复核。']
}
