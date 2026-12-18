from pathlib import Path
exec(Path('核对.py').read_text())
def table(items):
 s='|序号|页面与路径|条款|操作范围|实际操作|预期|实际及限制|判定|截图|\n|---:|---|---|---|---|---|---|---|---|\n'
 for j,x in enumerate(items,1):
  s+=f"|{j}|{x['page']} `{x['route']}`|{x['id']}|{x['scope']}|{x['observed']}|{x['expected']}|{x['reason']}|{x['result']} {x.get('defect_id','')}|{links(x['evidence'])}|\n"
 return s
reg=[]
def issue(id,route,page,k,action,expected,reason,proof):
 reg.append(dict(route=route,page=page,id=k,defect_id=id,result='失败',observed=action,expected=expected,reason=reason,scope='三档',evidence=shots(proof)))
meta='2026-12-18，ego-lite「新裴贸易 三批验收续检」空间 5，http://localhost:8080，构建 `'+build+'`。管理部超级管理员、中文、上海时区。三档均指 1440×900、1280×720、390×844 的 CSS 视口。'
assert get('结束状态')['build']==build
qc=all3('提醒对照','/workspace/notifications')
bell=all3('工作台通知','/')
for x in qc:
 assert [y['desc']for y in x['pairs']]==['已逾期 1 天','还剩 0 天']
 assert all('QC-YWXN9M' in str(y['measure']['samples']) for y in x['pairs'])
 assert '2026/12/17 09:00' in x['detail']['body'] and '待查验'in x['detail']['body']
for x in bell:
 assert all('出库日期」已逾期 '+str(i)+' 天'in str(x['bell']['popup']) for i in [10,11])
for r in ['/reporting','/sales/shipments']:
 for x in all3('统计口径',r):
  assert [z['choice']for z in x['filters']]==['草稿','已审批','全部状态']
  assert all('USD '+v in z['result']['body']for v,z in zip(['10.25','205.00','215.25'],x['filters']))
issue('Q1207-113','/sales/shipments','出货明细','F01','对照 SP-66Y9HW 的列表、详情提醒、出货商品行，刷新后复查，再对照 SP-DAEPEG 及来源合同。','同一计划日跨入口一致。如为不同日期，界面应说明各自含义。','列表、出货提醒为 2026-12-18，明细同名列为 2026-11-25，与合同日期相同。对照单各处均为 11 月 25 日。',dates)
issue('Q1207-114','/workspace/notifications','消息工作区','F01','在消息中心查找 QC-YWXN9M 的两个提醒，比较我的 QC 任务、详情、待办及工作台铃铛。','同一对象的当前时效清楚，历史提醒可识别生成时间。','排期 12 月 17 日，当日为 18 日。消息列表同时有已逾期 1 天和还剩 0 天，未见消息生成日期。铃铛中同一采购跟单出库日期亦有 11 天和 10 天两种逾期提示。',[qc,bell,group('核对范围','/workspace/notifications')])
for t in checks:
 if t['id']=='A05' and t['route']=='/finance/payments':
  t.update(observed='菜单重入显示缓存，另在隔离网络时点击查询，再联网点击重试',scope='三档查询重试，桌面核对空态')
 if t['id']=='A05' and t['route']=='/warehouse/inbound-orders':t['scope']='三档重试，桌面核对空态'
 if t['id']=='D09' and t['route']=='/workspace/notifications':t['evidence']=shots([t['evidence'],qc])
 if t['id']=='F01' and t['route']=='/finance/settlement':t['evidence']=shots([t['evidence'],group('出货联动',t['route'])])
 if t['id']=='F01':t['evidence']=shots([t['evidence'],[x['bellShot'] for x in bell]])
 if t['id']=='C08' and t['route']=='/finance/settlement':t['reason']='出运单选择器有两个来源，已锁定结算只有一条，不能用来源状态替代两种结算状态。'
 if t['id']=='D03' and t['route']=='/sales/shipments':t['reason']='合同只提供 EC-F8D7RX。可清空，缺另一可选出口合同用于切换。'
 if t['id']=='D01':t['reason']='新增待办默认负责人为系统管理员，取消重开正常。本人待办 UIQA525 只有改派入口，仅显示新负责人，未取得完整编辑回填场景。'
 if t['id']=='A06' and t['route']=='/finance/overview':t['evidence']=shots([t['evidence'],group('统计口径',t['route'])])
new=[t for t in checks if t['result']=='通过']
fail=[t for t in checks if t['result']=='失败']
remain=[t for t in checks if t['result']=='未测']
assert (len(new),len(fail),len(reg),len(remain))==(3,1,2,172)
assert len({key(x)for x in checks+reg})==178
save('逐项结果.json',checks)
save('新增回归.json',reg)
md('逐项执行台账','# UIQA528 · 176 项执行台账\n\n'+meta+'\n\n本轮首测通过 3 项、失败 1 项、未测 172 项。操作范围表示实际取得的证据范围，未测表示仍缺少判定该条款所需的步骤或样本。相同截图可支持多个观察。\n\n'+table(checks)+'\n## 另查的历史通过项\n\n'+table(reg))
md('未测项','# UIQA528 · 仍未完成的 172 项\n\n'+meta+'\n\n'+'，'.join(f'{k} {n} 项'for k,n in Counter(x['id']for x in remain).most_common())+'。\n\n'+table(remain))
m='# UIQA528 · 实际覆盖矩阵\n\n'+meta+'\n\n每个页面均有三档初始视图。结果仅计本轮目标，另查的两个 F01 单列。保存和具体交互的范围见[台账](逐项执行台账.md)。\n\n|批次|页面|路径|目标|通过|失败|未测|另查失败|三档初始视图|\n|---|---|---|---:|---|---|---|---|---|\n'
for r in dict.fromkeys(x['route']for x in checks):
 a=[x for x in checks if x['route']==r]
 def ids(group):return '、'.join(x['id']for x in group if x['route']==r)or '—'
 m+=f"|{a[0]['batch']}|{a[0]['page']}|`{r}`|{len(a)}|{ids(new)}|{ids(fail)}|{ids(remain)}|{ids(reg)}|{links(headers(all3('状态',r)))}|\n"
md('结果矩阵',m)
md('统一缺陷清单',f"""# UIQA528 · 待修复 2 个问题，涉及 3 条规范项

{meta} 原未测 1 项失败，历史通过 2 项改判失败。均已在三档重现，尚未修复或复验。以下只描述前端可见现象。

## Q1207-113 · P2 · 同一出货单的计划出运日有两个值

[填写时](screenshots/UIQA528-SP-01-draft-1440.png) · [列表](screenshots/date-list-0-1440.png) · [手机同屏对照](screenshots/date-item-0-390.png) · [刷新后](screenshots/date-reload-0-1440.png) · [原始比对](日期交叉.json)

在出货明细打开现有草稿 SP-66Y9HW，不需要再次保存。将出货提醒与下方“出货商品明细”的“计划出运日”列对照，窄屏向右滚动。两处相差 23 天，可能导致跟单人员按不同日期排期。若货品行展示合同约定日期，应在列名中明确区分。若展示本次出货计划，应使用对应出货单日期。尚不能据此推断存储错误。

{table(fail+reg[:1])}
## Q1207-114 · P2 · 相同任务跨日提醒缺少时间标识

[已逾期](screenshots/qc-time-0-390.png) · [还剩 0 天](screenshots/qc-time-1-390.png) · [排期详情](screenshots/qc-one-1440.png) · [工作台铃铛](screenshots/home-notice-1440.png) · [三档观察](提醒对照.json)

打开消息中心并滚动到同一任务的两条通知，不点击处理或删除。旧消息可能保留当时快照，但“排期”日期无法说明通知的生成时间，用户难以判断该按哪条催办。建议显示生成日期、注明历史时效或折叠旧提醒，并保留当前任务的权威截止时间。未判定后台逾期算法有误。复验应选择跨自然日仍未完成的任务。

{table(reg[1:])}
""")
md('业务数据变更清单',f"""# UIQA528 · 保留一条演示出货草稿

{meta}

- 经前端在演示合同 EC-F8D7RX 下生成 SP-66Y9HW。标识 UIQA528-SP-01，QA261112 测试客户，QA261112-P01 × 1 pcs，USD 10.25，计划出运日 2026-12-18。离线失败后联网重试一次，刷新仅新增这一条。未提交审批，未发运，未删除。
- [首次表单及回执](出货草稿.json) · {links(shots(sp))}
- 保存前后，该合同已出货仍为 20 pcs，入仓可用量仍为 59 pcs，出库计划无新增。对照的是页面显示值。未实际收付、核销、锁定结算、出入库、审批、启动查验或修改账号及服务配置。未上传文件。
- 全部状态包含草稿。出货明细、经营总览的应收由 USD 205.00 增至 USD 215.25，预计利润由 USD 210.00 增至 USD 220.25。出货明细和老板看板切到草稿为 USD 10.25，已审批为 USD 205.00，全部为 USD 215.25。统计口径有可见影响，未将其定为计算错误，未追加 19 条分页草稿。
- [保存前](状态.json) · [保存后](财务对照.json) · [三档筛选与合计](统计口径.json) · [出货与结算入口](出货联动.json)

{links(shots(get('统计口径')))}
""")
images=set(shots([checks,reg,get('统计口径')]))
for s in images:
 data=Path(s).read_bytes()
 assert data.startswith(b'\x89PNG') and len(data)>2000,s
bykey={key(x):x for x in checks+reg}
found=set();totals=Counter();files={};closed=0
for f in sorted(root.glob('B0*/matrix.json')):
 data=read(f)
 for pg in data:
  for c in pg['checks']:
   k=pg['route'],c['id']
   if k in bykey:
    assert k not in found
    x=bykey[k];found.add(k)
    assert c['result']==('通过' if x in reg else '未测')or c['reason'].startswith('2026-12-18 UIQA528。'),k
    refs=['../'+prefix+s for s in [('统一缺陷清单.md' if x['result']=='失败' else '逐项执行台账.md'),*x['evidence']]]
    assert all((f.parent/z).is_file()for z in refs)
    c['evidence']=[s for s in c['evidence']if not s.startswith('../'+prefix)]+refs
    c['reason']='2026-12-18 UIQA528。'+x['reason']
    c['result']=x['result']
    if x['result']=='失败':c['defect_id']=x['defect_id']
   totals[c['result']]+=1
  closed+=int(not any(c['result']in ['未测','失败'] for c in pg['checks']))
 files[f]=data
assert found==set(bykey)
assert totals==Counter(通过=1347,失败=3,未测=172,不适用=494),totals
print(totals,closed,len(images))
md('验收报告',f"""# UIQA528 · 剩余规范验收

**未全部完成。** 先前 176 项中，3 项通过、1 项失败、172 项缺少完整证据。另有 2 项历史通过改为失败。两项问题影响三个条款。未将重复视口、截图数量或局部验证计作新增完成项。

## 范围与结果

{meta} 登录后按[执行前矩阵](页面覆盖矩阵.md)核对 37 个菜单入口、财务摘要父入口及 4 个工作台子页，共 42 个页面的 126 组初始状态。仅通过页面交互，未操作业务接口或数据库，未改业务代码。[账号及菜单](入口.json) · [结束状态](结束状态.json)

|范围|通过|失败|不适用|未测|共计|
|---|---:|---:|---:|---:|---:|
|本轮原未测|3|1|0|172|176|
|另查历史通过|0|2|0|0|2|
|全站最新|1347|3|494|172|2016|

- 出货明细 C08、D09 及结算核算 D03 已通过。[三档状态切换及结算回填](出货联动.json)。
- Q1207-113 影响出货明细 D08、F01。草稿 SP-66Y9HW 的计划出运日在列表和提醒为 12 月 18 日，明细为 11 月 25 日。
- Q1207-114 影响消息工作区 F01。QC-YWXN9M 旧提醒与当天提醒并存，缺少生成时间。两个问题尚未修复。上轮 Q1207-111、112 的[原复验记录](../../UIQA-20261217/round-527/复验/复验报告.md)保留。
- **业务影响** 保留一张未审批测试草稿，全部状态下的应收、预计利润各增加 USD 10.25。已审批出货应收仍为 USD 205.00。未批量保存或清理。

## 未测条件

|条款|项数|已做及还需条件|
|---|---:|---|
|A05|30|逐页核对加载失败及重试，25 页核验无结果清空。入仓三档两个区域依次恢复。还需未建档的空白账套。|
|C06、C08、A06|31|15 张表未达到 21 条，另 16 项需要不同状态的可查看单据、停用或终态记录。|
|D08、D09|29|缺可独立提交的对象或涉及正式业务、资金、库存、账户权限、消息状态等操作。需分别满足业务条件和授权。|
|F01|23|从已读通知下钻 6 类单据，尚缺同一对象在首页、列表、详情、提醒同时可比的状态、负责人和截止时间。|
|F04|22|未找到可完整对照的异常记录。需要现存超额、负值等异常对象及相应入口。|
|E01 至 E06|15|缺可编辑的查验中 QC 任务和已有可打开附件。上传已获授权，未启动查验。|
|其余|22|缺跨单编辑、可提交校验、非零打样费用等。财务报表 4 个业务下拉三档均可选末项，浏览器原生日期面板未能取证。逐项见未测表。|

## 台账及证据

[42 页结果矩阵](结果矩阵.md) · [逐项执行台账](逐项执行台账.md) · [未测项](未测项.md) · [统一缺陷清单](统一缺陷清单.md) · [数据变更清单](业务数据变更清单.md) · [截图目录](screenshots/)

上述结果文件直接引用 {len(images)} 张不同截图。缩略图用于检查取证时机，异常位置放大核对，并结合真实操作、页面文字、视口和控件测量。三档入口检查不表示每个子场景都完成三档验证。

[初始状态](状态.json) · [单据对照](单据对照.json) · [跨入口](跨入口.json) · [加载恢复](加载恢复.json) · [入仓重试](双重重试.json) · [付款重试](付款失败.json) · [检索空态](检索空态.json) · [报表下拉](报表浮层.json) · [日期控件](日期与金额.json) · [补充操作](补充操作.json) · [补验](补验.json) · [核对范围](核对范围.json) · [基础资料](基础资料.json) · [采证日志](采证进度.log)
""")
summary=read(root/'ledger-summary.json')
stats=dict(通过=3,失败=1,未测=172,不适用=0)
summary.update(results=dict(totals),date='2026-12-18',login_verified_at='2026-12-18',pages_accepted=closed,status='in_progress',active_batch='B01 至 B03 · UIQA528',latest_report=prefix+'验收报告.md',latest_standard_targets=176,latest_standard_concluded=4,latest_standard_unmeasured=172,latest_standard_results=stats,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=2,latest_first_time_concluded=4,latest_first_time_results=stats,latest_primary_targets=176,latest_supplemental_regressions=2,latest_reopened=2,latest_business_changes=prefix+'业务数据变更清单.md',latest_business_writes=dict(count=1,shipment_drafts=1),latest_standard_after_retest=None,initial_standard_results=stats,observed_bundle_after_login=build)
for f in Path('.').glob('*.md'):
 for target in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  assert Path(target).exists(),(f,target)
if '--final' in sys.argv:
 for f,a in files.items():save(f,a)
 save(root/'ledger-summary.json',summary)
 f=root/'统一缺陷清单.md'
 if not f.read_text().startswith('## 2026-12-18 UIQA528'):
  f.write_text(f"""## 2026-12-18 UIQA528 · 2 个待修复问题

Q1207-113（P2）出货明细 D08、F01，计划出运日在列表、提醒与商品行不一致。Q1207-114（P2）消息工作区 F01，同一任务跨日提醒缺少生成时间。原未测 176 项中 3 项通过、1 项失败，另有历史通过 2 项改判失败。全站通过 1347、失败 3、不适用 494、未测 172。

[缺陷及复现截图]({prefix}统一缺陷清单.md) · [本轮报告]({prefix}验收报告.md) · [草稿影响]({prefix}业务数据变更清单.md)

---

"""+f.read_text())
