from pathlib import Path
import os,sys,json,re,struct
from collections import Counter
os.chdir(Path(__file__).resolve().parent)
exec(Path('核对.py').read_text())
meta='2026-12-18，ego-lite「新裴贸易 三批验收续检」，http://localhost:8080，构建 `'+build+'`。系统管理员，管理部，超级管理员，中文，上海时区。三档为 1440×900、1280×720、390×844。'
def table(items):
 s='|序号|页面与路径|条款|操作范围|实际操作|预期|实际及限制|判定|截图|\n|---:|---|---|---|---|---|---|---|---|\n'
 for j,x in enumerate(items,1):
  s+=f"|{j}|{x['page']} `{x['route']}`|{x['id']}|{x['scope']}|{x['observed']}|{x['expected']}|{x['reason']}|{x['result']} {x.get('defect_id','')}|{links(x['evidence'])}|\n"
 return s
reg=[]
def issue(id,route,page,k,action,expected,reason,proof):
 reg.append(dict(route=route,page=page,id=k,defect_id=id,result='失败',observed=action,expected=expected,reason=reason,scope='三档',evidence=shots(proof)))
loc=all3('消息定位','/workspace/notifications')
cross=all3('跨入口','/workspace/notifications')
for r in loc:
 assert r['unread']==r['endUnread']
 assert [i['id']for i in r['items']]==['PR-GZN8H6','PR-ZAWWF6','FPR-G7WTAX','QA261112-RB01']
 for i in r['items'][:3]:
  assert i['noCode'] and i['id']in i['message'] and '已读'in i['message']
  assert i['landing']['route'] in ['/finance/fees','/finance/payments'] and i['id'] in i['actual']['body']
  assert i['invoice']in i['actual']['body']
proof=[[y for y in r['steps'] if re.fullmatch(r'(message|target)[789]',y['key'])]for r in cross]
assert all(len(y)==6 for y in proof)
issue('Q1207-115','/workspace/notifications','消息工作区','C08','从已读审批通知点查看单据，记录落地地址及申请编号，再从关联发票打开申请列表。','能直接核对原审批对象或有明确的关联单据定位。','两笔货款和一笔合作方费用申请均进入未筛选的发票列表，未呈现来源申请号。按关联发票手动进入才找到原申请。',[proof,loc])
for t in checks:
 if t['id']=='F01' and t['route']in ['/finance/reimbursements','/finance/payments','/finance/fees']:
  t['evidence']=shots([t['evidence'],[[i for i in x['items']if i['landing']['route']==t['route']]for x in loc]])
 if t['id']=='F01' and t['route']=='/finance/reports':
  t['evidence']=shots([t['evidence'],[y for r in cross for y in r['steps']if y['key'] in ['message7','message8','message9']]])
  t['reason']='货款和费用报表可见已审批申请，报表来源按发票筛选，工作台首页没有同笔申请的对应记录，消息入口的定位问题另记 Q1207-115。'
 if t['id'] in ['A06','C08']and t['route']=='/organization/users':
  t['evidence']=shots([t['evidence'],group('状态入口',t['route'])])
 if t['id']=='D01':t['evidence']=shots([t['evidence'],group('状态入口',t['route'])])
 if t['id']=='F04' and t['route']=='/finance/tax':
  t['evidence']=shots([t['evidence'],group('终态与异常','/finance/port-data')])
 if t['id']=='C05':
  t['reason']='四个业务下拉均可选择末项并还原。两种日期框分别点击图标和尝试 Alt+↓；截图和可访问树均未取得原生日历面板位置及可点击日期证据。'
for r,label in [('/quality/inspections','QC 中心'),('/quality/tasks','我的 QC 任务')]:
 trace=all3('QC往返',r)
 extra=all3('终态与异常',r)
 for z in trace:
  steps=[i['data']for i in z['steps']]
  assert [i['body'].split('已逾期\n')[1][0] for i in steps]==list('10110')
  assert steps[1]['route']==steps[-1]['route']==r+'?q=QC-8TXV57'
  assert all('当前任务 · QC-8TXV57' in i['body'] and '任务状态：已完成' in i['body'] for i in steps[2:4])
 issue('Q1207-116',r,label,'A03','查询已完成 QC-8TXV57，查看详情、刷新详情、返回列表，再与逾期任务 QC-YWXN9M 对照。','查询范围变化时，页首明确说明统计范围，避免误认为当前任务逾期。','入口显示已逾期 1，筛选后为 0，进入详情和刷新均为 1，返回恢复为 0。详情未指明计数覆盖的任务范围。当前任务已完成的文案正确。',[trace,extra])
 for t in checks:
  if key(t)==(r,'F04'):
   t.update(reason='分别查询待查验、已完成任务，未见非零不良量、异常问题或可核对的负值。逾期汇总的范围问题另记 Q1207-116。',scope='三档',observed='分别检索两张任务，打开详情检查不良数量、异常区及排期，刷新并返回。',evidence=shots([t['evidence'],trace]))
for t in checks:
 r,c=key(t)
 if (r,c)==('/finance/overview','A06'):
  g=all3('终态与异常',r)
  for z in g:
   assert [s['key'] for s in z['steps']]==['approved','approvedLast','draft','draftLast','received','receivedLast','readBack']
   for s in z['steps']:
    v=s['info']
    assert v['width']==z['view'][0] and '出运利润明细'in v['body'] and '开票和付款状态'in v['body']
    assert 'SP-DAEPEG QA261112 测试客户 已审批' in v['tables'][0]['rows'][1]['row'] and v['tables'][0]['rows'][1]['row'].endswith('USD 210.00 102.4%')
    assert 'SP-66Y9HW QA261112 测试客户 草稿'in v['tables'][0]['rows'][0]['row']
    assert '已收票 1 CNY 0.01'in str(v['tables'][2])
  t.update(result='通过',scope='三档',observed='在经营总览逐行核对已审批和草稿出运利润明细，横向查看末列，再查看已收票统计，刷新读回。',reason='SP-DAEPEG 已审批，行内可读客户、日期、应收 USD 205.00、利润 USD 210.00 和利润率 102.4%，与 SP-66Y9HW 草稿分列。已收票 1 笔 CNY 0.01。当前报表在本页直接展示只读明细，未将其他模块的单据下钻计入。',evidence=shots([t['evidence'],g]))
 if (r,c)==('/finance/port-data','A06'):
  t.update(scope='三档',observed='查看已导入批次，从前端同时查询报关单号和回单号，横向核对状态与金额，刷新回查。',reason='QA261112-PORT01 显示已导入，QA261112-CD01 与 QA261112-CR01 组合检索仍为未匹配。导入完成不能代替已匹配的终态。')
 if (r,c)==('/reporting','F01'):
  t.update(scope='三档',observed='切换审批状态到已审批，核对两份合同与首页采购跟单、审批通知和原合同。',reason='PC-HR36RU 和 EC-F8D7RX 在审批列表及原单均为已审批，工作台展示的是采购跟单节点，未显示同一审批状态、负责人及时效全貌。',evidence=shots([t['evidence'],[i for x in cross for i in x['steps'] if i['key']in ['message0','message1','object0','object1']]]))
 if c in ['D04','D05']:
  t['observed']+='，尝试清空日期、移焦并恢复原值，不点击业务提交。'
  t['evidence']=shots([t['evidence'],all3('状态入口',r)])
 if c=='A06' and r=='/workspace/todos':
  t.update(scope='三档',observed='切换全局待办及我创建的，分别展开类型与截止状态选项，核对是否有归档查看入口。',reason='两组时效筛选均只有全部、已逾期、今日到期、未到期、未排期。未见可核对已完成任务的入口，未修改任务状态。')
for t in checks:
 if t['id']=='F04' and t['route']in ['/finance/port-data','/finance/tax']:
  t['evidence']=shots([t['evidence'],headers(all3('状态','/finance/tax')),all3('终态与异常','/finance/port-data')])
 if t['id'] in ['A06','C08'] and t['route']=='/organization/users':
  t['observed']='检查用户数和状态，搜索停用，清空搜索，再核对部门与角色。'
  t['scope']='三档'
 if t['id']=='F01' and t['route']=='/reporting':
  t['evidence']=shots([t['evidence'],all3('核对范围','/'),all3('终态与异常','/reporting')])
 if t['id']=='C08' and t['route']=='/finance/reports':
  t['observed']='切换各类财务报表，从货款、费用支付情况点击来源，再打开来源单据。'
  t['scope']='三档'
 if t['id']=='D09' and t['route']=='/workspace/notifications':
  t['observed']='仅从已读消息查看关联单据，复查未读数。没有执行标记、删除或全部已读。'
  t['scope']='三档'
 if t['id']=='A05' and t['route'] in ['/workspace/todos','/warehouse/stocktakes']:
  t['scope']='桌面重试，三档检索清空'
completed=[x for x in checks if x['result']!='未测']
remain=[x for x in checks if x['result']=='未测']
stats={k:sum(x['result']==k for x in checks) for k in ['通过','失败','不适用','未测']}
print('本轮结果',stats,Counter(x['id']for x in remain))
assert len(checks)==172 and len(set(map(key,checks+reg)))==len(checks+reg)
assert set(map(key,checks))==set(key(x)for x in prior if x['result']=='未测')
assert get('结束状态')['build']==build
initial=read('入口.json')
assert len(initial['menus'])==37 and len(initial['other'])==5
assert set(y[0] for y in initial['menus']+initial['other'])==set(t['route']for t in checks)
for x in checks+reg:
 assert x['observed'] and x['reason'] and x['evidence'] and x['result'] in stats
images=shots([checks,reg])
for shot in images:
 assert list(struct.unpack('>II',Path(shot).read_bytes()[16:24])) in views,shot
save('逐项结果.json',checks)
save('新增回归.json',reg)
md('逐项执行台账','# UIQA529 · 原未测 172 项执行台账\n\n'+meta+'\n\n各条款按路由去重。未测项的实际操作只代表已执行的部分，缺口列在同一行。历史通过项另列，不从原未测队列扣减。\n\n'+table(checks)+'\n## 历史通过项的新增回归\n\n'+table(reg))
md('未测项',f'# UIQA529 · 仍有 {len(remain)} 项未测\n\n'+meta+'\n\n'+'，'.join(f'{k} {n} 项' for k,n in Counter(x['id']for x in remain).most_common())+'。\n\n'+table(remain))
m='# UIQA529 · 42 页实际覆盖矩阵\n\n'+meta+'\n\n表内只统计这次原未测条款。另查失败独立列出。每页三档入口不代表每个业务场景全部执行，范围见[台账](逐项执行台账.md)。\n\n|批次|页面|路径|目标|本轮通过|本轮失败|未测|另查失败|三档初始视图|\n|---|---|---|---:|---|---|---|---|---|\n'
for r in dict.fromkeys(x['route']for x in checks):
 a=[x for x in checks if x['route']==r]
 def ids(group):return '、'.join(x['id']for x in group if x['route']==r)or '—'
 m+=f"|{a[0]['batch']}|{a[0]['page']}|`{r}`|{len(a)}|{ids(x for x in a if x['result']=='通过')}|{ids(x for x in a if x['result']=='失败')}|{ids(remain)}|{ids(reg)}|{links(headers(all3('状态',r)))}|\n"
md('结果矩阵',m)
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
    assert c['result']==('通过' if x in reg else '未测')or c['reason'].startswith('2026-12-18 UIQA529。'),k
    refs=['../'+prefix+s for s in [('统一缺陷清单.md' if x['result']=='失败' else '逐项执行台账.md'),*x['evidence']]]
    c['evidence']=[s for s in c['evidence']if not s.startswith('../'+prefix)]+refs
    c['reason']='2026-12-18 UIQA529。'+x['reason']
    c['result']=x['result']
    if x['result']=='失败':c['defect_id']=x['defect_id']
   totals[c['result']]+=1
  closed+=int(not any(c['result']in ['未测','失败'] for c in pg['checks']))
 files[f]=data
assert found==set(bykey)
assert totals==Counter(通过=1350+stats['通过']-len(reg),失败=len(reg)+stats['失败'],未测=len(remain),不适用=494)
print('全站',totals,closed,'引用截图',len(images))
defecttext=f"""# UIQA529 · 统一缺陷清单

{meta} 仅通过前端查看已有数据，以下按共同现象归并。

## Q1207-115 · P2 · 付款审批消息未定位原申请

**影响**　消息工作区 `/workspace/notifications` 下钻到付款管理 `/finance/payments` 和付费管理 `/finance/fees`。用户按申请号核对审批结果时需要猜测发票。付款列表第一张发票与目标申请无关，两笔申请同为 RMB 60.00，靠金额也无法区分。未发现证据表明审批记录被篡改或丢失。

**前置及步骤**　滚至 2026 年 11 月 12 日的已读审批通知。分别点击 PR-GZN8H6、PR-ZAWWF6、FPR-G7WTAX 的“查看单据”，检查跳转后的 URL、筛选值及申请号。再按已核实的关联发票打开申请列表，核对原始编号和状态。三档各两轮，另对照已审批出运计划 SP-DAEPEG。

**预期**　能打开原申请，或在关联发票详情中明确定位该申请并可只读核对。**实际**　两笔付款均跳至通用付款页，合作方费用跳至通用付费页，均无定位条件或可见的目标申请号。手动进入 QA261112-INV01 可见两条付款，进入 QA261112-FEE01 可见一条合作方费用申请。出运对照按 SP-DAEPEG 筛选并能打开同号单据。

**建议**　使消息携带可用于定位申请的上下文。目标页应核实对应发票和申请并显示已审批结果，若来源不可见则明确提示。根因待定位。按消息 C08 记录一次回归，未把另两个页面无法完成的 F01 四处核对直接改判失败或通过。

|视口|申请|原消息|点击后|按申请号搜索|从发票找到原申请|
|---|---|---|---|---|---|
"""
for r in loc:
 for x in r['items'][:3]:
  defecttext+=f"|{r['view'][0]}×{r['view'][1]}|{x['id']}|[已读消息]({x['messageShot']})|[落地页]({x['landingShot']})|[搜索]({x['searchShot']})|[原申请]({x['actualShot']})|\n"
qc_issue='''
## Q1207-116 · P3 · 已完成 QC 任务详情页未说明逾期数的统计范围

涉及 QC 中心 `/quality/inspections` 和我的 QC 任务 `/quality/tasks` 共用的详情页。当前有待查验且已逾期的 QC-YWXN9M 和已完成的 QC-8TXV57。两个入口先检索已完成单号，再查看详情、刷新并返回。三个视口都出现「全部列表 1 → 已完成记录筛选结果 0 → 详情 1 → 刷新 1 → 返回原筛选 0」。当前任务标题仍为已完成，合同最新任务另标为待查验。

**影响**　顶部红色“已逾期 1”没有说明统计范围，用户无法直接区分它是本条、原筛选还是全部任务的统计。未认定后端多计或原任务状态错误。建议明确显示统计对象和筛选范围，或维持来源列表的筛选条件。复验需从两个入口重复同一组筛选、详情刷新、返回步骤。与已修复的 Q1207-110 当前任务和同合同最新任务的文案问题分开。

[两个入口往返](QC往返.json) · [逾期及完成任务的对照](终态与异常.json)

'''
md('统一缺陷清单',defecttext+'\n[首次跨入口核对](跨入口.json) · [二次核对及对照样本](消息定位.json)\n\n'+table(reg[:1])+qc_issue+table(reg[1:]))
md('业务数据变更清单','# UIQA529 · 数据变更\n\n本轮没有新增、修改或删除业务记录，没有上传文件。临时输入用于检索、取消重开及焦点核对，没有正式提交。未切换 MCP、修改账号、启动查验、处理未读通知或执行审批、资金、库存操作。未重复保存上一轮的 SP-66Y9HW。仅针对当前浏览器标签页模拟网络失败，已恢复网络和视口。')
def groupcount(*codes):
 return sum(i['id']in codes for i in remain)
md('验收报告',f"""# UIQA529 · 本轮未测项续验

**全站未完成验收。** 原 172 项中，通过 {stats['通过']}，失败 {stats['失败']}，不适用 {stats['不适用']}，未测 {len(remain)}。另外 3 个历史通过项本轮失败，合并为 2 个缺陷。全站 2016 项累计通过 {totals['通过']}、失败 {totals['失败']}、不适用 {totals['不适用']}、未测 {totals['未测']}。

{meta} 37 个菜单入口和 5 个补充入口，均核对三档。仅通过前端操作。按页面及编号计数，视口、重复尝试、共享证据和业务样本不计入新增完成数。没有修改业务代码或写入业务数据。

## 本轮发现

- [Q1207-115](统一缺陷清单.md) · P2。三条财务审批通知的“查看单据”只到无筛选的发票列表。二次实测按申请号搜索没有匹配结果，手动按发票号定位后才找到申请。三档复现，未处理未读通知。
- [Q1207-116](统一缺陷清单.md) · P3。已完成 QC 的详情顶部缺少逾期统计范围，两个来源入口均能复现。
- 桌面逐一打开 21 张采购合同、21 张出口报价和 21 张打样单，另两档各查每页首尾样本。63 份详情未见可打开的原图或现有附件。打样费用均为空。详见[逐单记录](样本实查.md)。
- 已操作 15 个列表的每页条数，确认最小 20 条，当前只有 1 或 2 条，无法实测第二页。未为凑页数批量提交影响业务统计的单据。

- 首屏恢复中，28 个入口一次点击重试恢复，入仓两处错误分别重试，付款管理通过主动查询重试。{sum('清空返回' in t['reason'] for t in checks)} 个页面另核对无匹配后清空。三档已查的 4 类报表业务下拉可选末项。浏览器原生日历仍缺展开选日证据。
- 采证时曾因“查询”按钮定位不匹配未能点击口岸和老板看板的查询，已改用页面实际可见文字重新操作三档并核对返回行。采证日志保留初次定位失败记录。

## 本轮新完成的规范项

{table(completed) if completed else '本轮没有新增可完整判定的原未测项。'}

|仍缺条件|项数|实际缺口|
|---|---:|---|
|首次未建档 A05|{groupcount('A05')}|现有角色已有业务记录。联网重试、无匹配和清空不能代替首次建档，需空白测试账套。|
|分页及不同状态 C06、C08、A06|{groupcount('C06','C08','A06')}|数据不足第二页、缺另一种可打开的状态或终态样本。|
|提交及失败恢复 D08、D09|{groupcount('D08','D09')}|缺可独立安全提交的业务对象，或涉及真实资金、库存、组织权限、通知读写、服务开关。|
|跨入口 F01|{groupcount('F01')}|需同一对象在首页、列表、详情及提醒有可比的状态、负责人和时效。|
|异常 F04|{groupcount('F04')}|需要可核实的既有异常业务样本，不主动制造异常账务。|
|文件 E01 至 E06|{groupcount('E01','E02','E03','E04','E05','E06')}|当前没有查验中且可编辑的 QC 任务。另需有真实附件的记录，生成打印件不替代下载。|
|表单与其他|{len(remain)-groupcount('A05','C06','C08','A06','D08','D09','F01','F04','E01','E02','E03','E04','E05','E06')}|第二来源、空值校验、编辑切换、费用核算、原生日历浮层和完整流程等，逐项见未测表。|

[范围与执行前矩阵](页面覆盖矩阵.md) · [实际矩阵](结果矩阵.md) · [逐项台账](逐项执行台账.md) · [未测清单](未测项.md) · [业务数据变更](业务数据变更清单.md)

[角色及入口](入口.json) · [三档状态](状态.json) · [单据详情](单据对照.json) · [跨入口](跨入口.json) · [消息复查](消息定位.json) · [终态与异常](终态与异常.json) · [表单操作](补充操作.json) · [状态入口](状态入口.json) · [结束环境](结束状态.json)

台账及额外回归共引用 {len(images)} 张去重截图。缩略图用于检查采集位置，关键处放大核对，配合视口、可见文案和交互前后状态。实际操作范围以各行记录为准。上轮出货日期和通知时间的[修复复验](../round-528/复验/复验报告.md)仍保留。
""")
for f in Path('.').glob('*.md'):
 for t in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  assert (f.parent/t).exists(),(f,t)
summary=read(root/'ledger-summary.json')
summary.update(date='2026-12-18',results=dict(totals),active_batch='B01 至 B03 · UIQA529',latest_report=prefix+'验收报告.md',latest_standard_targets=172,latest_standard_concluded=len(completed),latest_standard_unmeasured=len(remain),latest_standard_results=stats,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=len(reg),latest_first_time_concluded=len(completed),latest_first_time_results=stats,latest_primary_targets=172,latest_supplemental_regressions=len(reg),latest_reopened=len(reg),latest_business_changes=prefix+'业务数据变更清单.md',latest_business_writes=dict(count=0),latest_standard_after_retest=None,initial_standard_results=stats,observed_bundle_after_login=build,pages_accepted=closed)
if '--write'in sys.argv:
 for f,a in files.items():save(f,a)
 save(root/'ledger-summary.json',summary)
 f=root/'统一缺陷清单.md'
 if not f.read_text().startswith('## 2026-12-18 UIQA529'):
  f.write_text(f"""## 2026-12-18 UIQA529 · 新增回归

Q1207-115（P2）消息工作区 C08。付款和费用申请的已读审批通知无法定位目标申请。Q1207-116（P3）两个 QC 入口 A03，详情未说明逾期统计范围。全站累计通过 {totals['通过']}、失败 {totals['失败']}、不适用 {totals['不适用']}、未测 {totals['未测']}。

[缺陷与复现截图]({prefix}统一缺陷清单.md) · [本轮报告]({prefix}验收报告.md)

---

"""+f.read_text())
