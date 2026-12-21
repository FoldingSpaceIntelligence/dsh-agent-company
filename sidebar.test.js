import test from 'node:test'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {diagnostic} from './efficiency.js'
import {readFileSync} from 'node:fs'
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version
test('company import uses an inline panel instead of unsupported browser prompt', () => {
  const source = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /window\.prompt\(/)
  assert.match(source, /function ImportForm\(/)
  assert.match(source, /pack\.inventory\?\.schema !== undefined && pack\.inventory\?\.schema !== 2/)
  assert.match(source, /version\.mismatch[\s\S]*?完全退出并重新打开 DSH[\s\S]*?@local\/dsh-agent-company/)
  assert.match(source, /update\.verifyFailed[\s\S]*?只保留新版 @foldingspaceintelligence\/dsh-agent-company/)
  assert.ok(!source.includes("foreign && h('div', { role:'status', className:'ac-im-notice' }, t('im.bridgeOther'))"), 'redundant foreign-bridge notice stays removed')
  for (const signal of ['function ImBoard(', 'ac-im-board-spokes', 'ac-im-board-detail', 'directory.contacts', 'directory.channels', 'directory.wikis', 'directory.mailboxes']) assert.ok(source.includes(signal), signal)
  assert.ok(source.includes('const RECEIPT_TTL_MS = 10 * 60 * 1000') && source.includes('createdAt:Date.now()'), 'approval receipts carry a timestamp for automatic cleanup')
  assert.ok(source.includes('lastUpdate: data?.update'), 'the persisted update result is passed into the update control')
  assert.ok(source.includes("t('update.lastUpdated')") && source.includes("t('update.lastFailed')") && source.includes("t('update.lastIncomplete')"), 'the control reads all persisted outcomes')
  assert.ok(source.includes('300000'), 'update requests and the confirmation poll wait five minutes for slow GitHub installs')
  for (const signal of [
    "t('ask.addImages')", 'onPaste: pasteImages', 'accept: \'image/png,image/jpeg,image/webp,image/gif\'',
    'onAnswer(ask, answer.trim(), option, event, images.map', 'images.length ? { images } : {}',
    '!value.trim() && !images.length',
  ]) assert.ok(source.includes(signal), signal)
  assert.ok(source.indexOf('          receiptBlock,') > source.indexOf('          switcher,') && source.indexOf('          receiptBlock,') < source.indexOf("          waitingCount > 0 && h('section'"), 'approval receipts render at the top next to approvals')
  assert.match(source, /function CreateForm\([^)]*includeEfficiency, onIncludeEfficiency/)
  assert.ok(source.includes("!!includeEfficiency && h('label'"), 'maintenance consent is shown only when efficiency is enabled')
  assert.ok(source.includes('disabled: busy || (!!includeEfficiency && !grantAccess)'), 'a company without efficiency can be submitted without maintenance consent')
  assert.ok(source.includes('includeEfficiency: createEfficiency, grantEfficiencyMaintenance: createEfficiency && createGrant'), 'creation sends the optional efficiency choice and only grants when enabled')
  assert.ok(!source.includes('ac-runbar'), 'the redundant run explanation strip stays removed')
  assert.ok(!source.includes('ac-chip-run'), 'the company switcher has no external pause/run buttons')
  assert.ok(!source.includes('ac-company-tab'), 'company switcher entries are plain selection chips')
  assert.match(source, /\.ac-run-toggle\.pause \{[^}]*--dsw-alias-state-error-primary/, 'pause uses a red outline')
  assert.match(source, /\.ac-run-toggle\.start \{[^}]*--dsw-alias-state-success-primary/, 'start uses a green outline')
})
test('sidebar and company page: 24h approvals, paused teams, answers, withdrawals and stale states',async()=>{
  let module, state, zh
  globalThis.window={__ModuleLoader__:{load:m=>{module=m}}}
  await import(process.env.CHECK_CLIENT ? pathToFileURL(process.env.CHECK_CLIENT) : './client.js')
  const slots={},react={useState:v=>[v?.loading ? state : typeof v==='function'?v():v,()=>{}],useEffect(){},useRef:current=>({current}),createElement:(tag,props,...children)=>({tag,props,children})}
  const t=k=>zh[k]
  module.factory(()=>react).apply({effect:f=>f(),locale:{register:(n,d)=>{zh=d.zh},bind:()=>t},slots:{inject:(s,f)=>f(),register:(s,c)=>{slots[s.name]=c}}})
  const pulse=wide=>slots['sidebar.panellist.trailing']({wide,t})
  const team=(name,...values)=>({dir:name,company:{name,paused:true,asks:values.map((status,i)=>({id:String(i),status})),positions:[],commissions:[],history:[],partner:{},efficiencyPartner:{name:'效率部合伙人',sessionId:'eff'}}})
  state={data:{reviewTime:false,companies:[team('A','answered'),team('B','open','withdrawn'),team('C','open','open')]}}
  assert.equal(pulse(true).children[0],'待审批 3');assert.equal(pulse(false).props['aria-label'],'待审批 3')
  const page=slots.main({t}), inner=page.children[1]
  const titlebar=inner.children[0].children[0].children[1]
  assert.deepEqual(titlebar.children[0].children,['智能公司'])
  const control=titlebar.children[1]
  assert.equal(control.tag.name,'UpdateControl')
  assert.equal(control.tag(control.props).children[0].children[0].children[0],`v${version}`)
  const updated = control.tag({ ...control.props, lastUpdate: { phase: 'updated', from: '1.24.0', to: version } })
  assert.ok(JSON.stringify(updated).includes(`上次更新 v1.24.0 → v${version} 已完成。`), 'a reloaded panel still shows that the last update finished')
  const failed = control.tag({ ...control.props, lastUpdate: { phase: 'failed', from: version, to: '9.9.9', message: 'boom' } })
  assert.ok(JSON.stringify(failed).includes('上次更新到 v9.9.9 未完成：boom'))
  assert.equal(titlebar.children.length,2)
  const card=inner.children.flat(3).find(node=>node?.tag?.name==='EfficiencyCard')
  const company=card.props.company
  const lab=diagnostic(company)
  const component=card.tag({...card.props,brain:{lab,review:{focus:'获客成交',rows:[{name:'客户需求'}]}}}).children.find(child=>child?.tag?.name==='Lab')
  const output=JSON.stringify(component.tag(component.props))
  for (const s of ['实际能力','AI 基建完善度','模型与 Token 路由','IM 系统接入','待测','基建明细','评分与证据缺口规则']) assert.ok(output.includes(s),s)
  for (const s of ['优先取证','优先改善','运营效率','近 30 天中位时长','仅计有起止时间','协作 · 当前','建议先记录基线']) assert.ok(!output.includes(s),s)
  const explained = component.tag({ ...component.props, d: { ...lab, score: 192, values: [4, 3, 2, 2], count: 4 } })
  const capability = explained.children[0].children[0], infrastructure = explained.children[0].children[1]
  assert.ok(capability.children.length === 3 && capability.children[2].props.className === 'ac-eff-explain', 'the formula explanation belongs inside the capability card')
  const renderText = node => typeof node === 'string' ? node : Array.isArray(node) ? node.map(renderText).join('') : node?.children ? renderText(node.children) : ''
  const capabilityText = renderText(capability)
  for (const s of ['基模 × 工具 × 数据资产 × 反馈保真度 × 已验证迭代次数', '前四项为 0–5 自评', '证实、证伪均须留证，次数不封顶', '最低项：数据资产 / 反馈保真度']) assert.ok(capabilityText.includes(s), s)
  const infrastructureText = renderText(infrastructure)
  assert.ok(infrastructure.children.length === 3 && infrastructure.children[2].props.className === 'ac-eff-explain', 'the infrastructure definition belongs inside the AI infrastructure card')
  for (const s of ['AI 基建是以 Agent 为核心构建的公司神经网络', '在已授权边界内让信息自由流动', '看见事实、使用工具并带回结果', '它是智能公司自主运转的关键基础']) assert.ok(infrastructureText.includes(s), s)
  assert.ok(!infrastructureText.includes('基模 × 工具'), 'infrastructure card stays independent')
  assert.ok(!renderText(explained.children.slice(1)).includes('最低项：'), 'formula explanation is not a detached row below the cards')
  const cardOutput=JSON.stringify(card.tag({...card.props,brain:{lab,review:{focus:'获客成交',rows:[{name:'客户需求'}]}}}))
  for (const s of ['经营命脉','获客成交','客户需求','Business outcomes']) assert.ok(!cardOutput.includes(s),s)
  const queue=inner.children.find(child=>child?.props?.id==='ac-queue');assert.ok(queue);assert.equal(queue.children[0].children[0],'B')
  state.data.companies[1].company.asks[0].status='answered';assert.equal(pulse(true).children[0],'待审批 2')
  state.error='offline';assert.equal(pulse(true).children[0],'待审批 2 !')
  state.error=null;state.data.reviewTime=true;state.data.companies[2]=team('C','withdrawn','answered')
  assert.equal(pulse(true),null);assert.equal(pulse(false),null)
  state.data.companies.push(team('new','open'));assert.equal(pulse(true).children[0],'待审批 1')
  state.data.companies=[team('NoEff','answered')]
  state.data.companies[0].company.efficiencyPartner=null
  const noEff=slots.main({t}), flat=[]
  const walk=node=>{if(!node||typeof node!=='object')return;flat.push(node);for(const child of [node.children].flat(Infinity))walk(child)}
  walk(noEff)
  assert.ok(!flat.some(node=>node?.tag?.name==='EfficiencyCard'), 'no efficiency card for a company created without that department')
  assert.ok(!JSON.stringify(noEff).includes('效率部合伙人尚未授予'), 'no maintenance permission banner without an efficiency partner')
  state.data.companies=[]
  const badge=slots.main({t}).children[1].children[0].children[0].children[1].children[1]
  assert.equal(badge.tag(badge.props).children[0].children[0].children[0],`v${version}`)
})
