from 汇总 import *
def md(n,s):Path(n+'.md').write_text(s.strip()+'\n')
for x in checks:
 if 'result'in x:continue
 r=x['route'];c=x['id'];evidence=[y for y in g('联动')if y['route']==r]
 reason=x['last_observation']
 if c=='F04':
  reason='未取得可核对的既有异常数值，正常、待办或零余额不代表异常展示。没有为测试制造超付或负库存。'
 elif c=='D03' and r==qt:
  reason='已在两张任务间切换，第二张无上一张备注。每张只有一行商品，无法在同张单据内切换两个商品并清空。';evidence=qtforms
 elif r=='/system/mcp':
  reason='独立业务审批授权未包含开启 MCP 服务或修改接入配置。保持关闭。'
 elif c=='A06' and r.endswith('port-data'):
  reason='缺与这批出运单同号、已匹配的报关回单。没有伪造匹配结果。'
 elif c=='C08' and r.endswith('settlement'):
  reason='21 笔结算均为已锁定，无法验证另一种状态。'
 elif c=='C08' and r==fu:
  reason='待核验两种可分别打开的计划状态。节点状态不替代计划状态。'
 x.update(result='未测',reason=reason,observed='沿用上轮缺口，本轮未完成指定场景。',scope='待补条件',evidence=shots(evidence))
assert len(set(map(k,checks+reg)))==len(checks)+len(reg)
bykey={k(t):t for t in checks+reg}
for x in checks+reg:
 if x['result']!='未测':assert x['evidence'],k(x)
 for z in x['evidence']:assert Path(z).is_file(),z
codes=['通过','失败','未测','不适用']
def cnt(rows):return {c:sum(x['result']==c for x in rows)for c in codes}
def stats(rows):return '、'.join(f'{c} {v}'for c,v in cnt(rows).items())
def tbl(aa):
 lines=['|序号|页面|条款|范围|实际操作|预期|观测或未测原因|结论|证据|','|---:|---|---|---|---|---|---|---|---|']
 for j,t in enumerate(aa,1):
  links=' '.join(f'[图{i+1}]({a})'for i,a in enumerate(t['evidence']))or '[基线](覆盖矩阵.json)'
  lines.append(f"|{j}|{t['page']} `{t['route']}`|{t['id']}|{t['scope']}|{t['observed']}|{t['expected']}|{t['reason']}|{t['result']} {t.get('defect_id','')}|{links}|")
 return '\n'.join(lines)
pending=[x for x in checks if x['result']=='未测']
fails=[x for x in checks+reg if x['result']=='失败']
meta='2026-12-18，ego-lite「新裴贸易 三批验收续检」，中文，构建 `index-CFy18dfB.js`。独立账套 18530，127.0.0.1 为系统管理员，localhost 为模拟审批人。三档为 1440×900、1280×720、390×844。仅有桌面证据的操作不外推到手机。'
print('本轮',cnt(checks),'追加',len(reg))
save('逐项结果.json',checks);save('新增回归.json',reg)
md('逐项执行台账',f'# UIQA532 · 原队列与追加回归\n\n{meta}\n\n原队列 {stats(checks)}。同一条款多个视口只计算一次。\n\n'+tbl(checks)+'\n\n## 追加回归\n\n'+tbl(reg))
md('未测项',f'# UIQA532 · 尚未覆盖 {len(pending)} 项\n\n本表保留每一项。截图若仅为入口，不证明完成目标动作。\n\n'+tbl(pending))
issues={
125:'P2 · 默认头像导致测试用户无法保存',
126:'P2 · 财务列表翻至末页，结果离开视口或被固定页头遮挡',
127:'P3 · 组织管理创建时间与上海时区相差八小时',
128:'P2 · 已审批出口合同同时提示无权限，无法分辨受影响的操作',
129:'P2 · 更换或清空出口合同时沿用原合同的出货数量',
130:'P3 · QC 不支持的文件只有顶部提示，缺少就地说明',
131:'P2 · 入仓经办人必填校验缺少错误标识与常驻提示',
133:'P2 · 查验切换关联商品时沿用原问题描述，存在误关联风险',
132:'P1 · 可指派缺少计划查看权的审批人，通知入口无法完成审批'}
body=['# UIQA532 · 统一缺陷清单','',meta,'','以下是界面观测。数据范围和权限对照只用于复现，未改产品代码。']
for n in sorted(set(int(x['defect_id'].split('-')[-1]) for x in fails)):
 group=[x for x in fails if x['defect_id']==f'Q1207-{n}']
 body+=['',f'## Q1207-{n} · '+issues[n],'',tbl(group)]
md('统一缺陷清单','\n'.join(body))
base=Path('基线总表')
files={};allchecks=[];touched=set();closed=[];matrix=['# UIQA532 · 结果覆盖矩阵','','|分批|页面|通过|失败|未测|不适用|全页状态|','|---|---|---:|---:|---:|---:|---|']
for f in sorted(root.glob('B0*/matrix.json')):
 pp=read(f)
 for p in pp:
  for c in p['checks']:
   key=p['route'],c['id']
   if key in bykey:
    x=bykey[key]
    assert key not in touched
    touched.add(key)
    assert c['result']==('通过' if x in reg else '未测')or c['reason'].startswith('2026-12-18 UIQA532。'),key
    if x['result']!='未测':
     paths=['../'+prefix+z for z in [('统一缺陷清单.md' if x['result']=='失败'else '逐项执行台账.md'),*x['evidence']]]
     assert all((f.parent/z).is_file()for z in paths)
     c['evidence']=list(dict.fromkeys(c['evidence']+paths))
     c.update(reason='2026-12-18 UIQA532。'+x['reason'],result=x['result'])
     if x['result']=='失败':c['defect_id']=x['defect_id']
   allchecks.append(c)
  ok=all(c['result']in ['通过','不适用']for c in p['checks'])
  if ok:closed.append(p['route'])
  matrix.append('|'+f.parent.name+'|'+p['page']+'|'+'|'.join(map(str,cnt(p['checks']).values()))+'|'+('按合并台账已覆盖'if ok else'待继续')+'|')
 files[f]=pp
assert len(allchecks)==2016 and set(bykey)==touched
assert cnt(allchecks)['失败']==len(fails) and cnt(allchecks)['未测']==len(pending)
md('结果矩阵','\n'.join(matrix))
print('全站',cnt(allchecks),len(closed))
changes={'roles':1,'users':2,'enabled_reviewers':1,'purchase_approvals':21,'export_approvals':21,'shipment_creations':21,'shipment_approvals':21,'qc_tasks':21,'inbound_plans':21,'outbound_plans':21,'inbound_orders':21,'outbound_orders':21,'approved_inbound':1,'approved_outbound':1,'bank_receipts':21,'claimed_receipts':1,'reimbursements':21,'paid_reimbursements':1,'supplier_invoices':21,'fee_invoices':21,'settlements':21}
for file in ['出货建档','出货审批','QC建档','出库计划','供应商发票','费用发票','结算建档']:
 assert len(g(file))==21 and all(x['done']for x in g(file)),file
for file in ['补入库草稿','补出库草稿']:
 assert len(g(file))==20 and all(x['done']for x in g(file))
from decimal import Decimal
rows=g('../round-530/测试数据/业务链')
totals={col:sum(Decimal(c[col])for c in rows)for col in ['销售金额','采购金额','费用']}
assert totals=={'销售金额':Decimal('4354.70'),'采购金额':Decimal('2620.10'),'费用':Decimal('304.50')}
for i,x in enumerate(g('结算建档')):
 a=rows[i]
 assert Decimal(x['profit'])==Decimal(a['销售金额'])-Decimal(a['采购金额'])-Decimal(a['费用'])
 assert 'CNY '+x['profit']+' ' in x['line']
assert '1,430.10'in g('结算复读')['info']['body']
docs=['# 18530 业务数据变更清单','',meta,'','仅操作测试数据。没有外部支付、真实物流、负库存授权、用户删除、业务数据清理或 MCP 开关操作。新增测试角色 UIQA532 测试审批，启用 qa532review、停用状态建档 qa532inactive。曾短暂调整测试角色为全部数据，已恢复本部门。初始 13 项权限，增加查看入库计划、查看出库计划，合计 15 项。未记录初始密码。','',
'沿用之前 42 份草稿，逐份转交测试审批人并审批。采购审批自动生成 21 份跟单和 21 份入库计划。出货单创建并审批 21 张，生成 21 份出库计划。使用公司仓库 / UIQA532-A01。入库和出库单各 21 张，各 20 张保持草稿，首单各审批 10 件。余额 0。','',
'银行水单、报销单、供应商发票、货代费用发票和结算单各 21 张。认领水单 1 张，报销第一笔模拟付款 CNY 2.75。结算按收入 4354.70 减采购 2620.10、合作伙伴费 304.50，得到 1430.10。各单据采用系统显示的业务日期，部分计划与入库日期为 12 月 12 日，操作日为 12 月 18 日。','',
'|组|采购|出口|QC|出货|水单|结算|入库单|出库单|','|---|---|---|---|---|---|---|---|---|']
for i in range(21):
 refs=[str(i+1),contracts[i]['code'],contracts[i+21]['code'],g('QC建档')[i]['qc'],g('出货建档')[i]['sp'],g('财务样本')[21+i]['assigned'],g('结算建档')[i]['assigned'],g('补入库草稿')[i-1]['id']if i else'XP-IN-383Z7V',g('补出库草稿')[i-1]['id']if i else'XP-OUT-5SYNN6']
 docs.append('|'+'|'.join(refs)+'|')
changes.update(purchase_approvals=22,extra_multi_line_contract=1,qc_tasks=22,inbound_plans=22,followup_plans=22,manual_followup_steps=2,qc_started=4,qc_completed=2,qc_issues_resolved=1,qc_photos=4,verification_documents=21,customs_matches=1,customs_imports=1,payment_requests=2,approved_payments=1,fee_requests=1,approved_fees=1)
docs+=['','另建并审批 PC-BAG2EA，新增一笔跟单、一笔入库计划和一笔双商品查验。最终采购、跟单、入库计划、QC 任务各 22 张。4 张 QC 已启动，其中 2 张完成，一通过、一不通过。UIQA532 双行查验只试填，未保存结果。首个跟单计划另登记两个模拟样品节点。','',
'关闭 1 个模拟标签异常，查验和整改凭证各 2 张。复检表单打开后取消。库存正负流水仅对应第 1 组。审批通知有测试已读操作。另登记 21 张核销单，新增 1 个模拟报关批次并将回单 UIQA532-MATCH-01 匹配到 VD-T3MYKC，未实际申报退税。','',
'供应商付款 PR-YTC3HZ 已模拟审批 61.20 元，PR-MW4N4R 保留待审批 67.43 元。费用付款 FPR-A4CTXH 已模拟审批 4.50 元。付款均为测试记账。未执行删除或清理。','',
'[采购及出口审批](审批回执.json) · [双商品](双商品.json) · [QC](QC建档.json) · [出货](出货建档.json) · [报销和收款](财务样本.json) · [发票](供应商发票.json) · [费用](费用发票.json) · [核销](核销建档.json) · [结算](结算建档.json) · [口岸](口岸匹配.json)']
md('业务数据变更清单','\n'.join(docs))
summary=cnt(allchecks)
stats0=cnt(checks)
images=sorted(Path('screenshots').glob('*.png'))
for path in images:
 with path.open('rb')as h:
  header=h.read(24)
  assert header.startswith(b'\x89PNG')and list(struct.unpack('>II',header[16:]))in views,path
md('截图索引','# UIQA532 · 截图索引\n\n'+'\n'.join(f'- [{x.name}]({x})'for x in images))
summaryline=f'原队列 99 项，{stats(checks)}。追加回归 {len(reg)} 项失败。全站合并 2016 项，{stats(allchecks)}。'
md('验收报告',f"""# 18530 独立账套验收 · UIQA532

{meta}

**尚未全量通过。** {summaryline}

检查前有 99 项未测。新判定 70 项（含 2 个无替换交互的 E03），余 29。另有 4 项从历史通过改判失败，失败 15 条合并为 9 个问题。总表中 {len(closed)} 个页面无未测或失败项。合并表沿用其他轮次证据，不能视为这次在 8080 重新验收。

99 项涉及 {len(set(x['route']for x in checks))} 个入口，已取得 70 项结论及 4 个额外回归结论。另有 25 项检查了入口或数据条件但无法判定，MCP 4 项未操作。按页面与条款去重，不累计重复宽度和图片数。共 {len(images)} 张原始截图。部分脚本为有写入的历史取证记录，不能直接重跑。

## 主要实测结果

- [出入库流水](XP-OUT-5SYNN6库存.json)对照同库位、同一商品。已审批 10 件入库再出库 10 件，余额 0，未授权负库存。审批人收到通知却无法查看单据，增加两项计划只读权限后通路恢复。角色范围恢复为本部门。
- [QC 双页复核](整改对比.json)显示问题已关闭，结论仍未通过。列表下一步为“跟进整改”，详情允许发起复检。已打开并取消复检。记录为文案观察，未把单据判成已通过。
- [报表来源](报表来源.json)两张付款申请均能下钻到对应原单。21 张结算收入合计 4354.70 元，毛利合计 1430.10 元。收款、付款、付费、核销、结算均有末页离开视口的情况。
- [未测项](未测项.md)包含异常数据 20 项、原图或附件来源 3 项、结算第二状态 1 项、原生日历 1 项、MCP 接入 4 项。未开启接入服务，没有修改应用代码或提交推送。

[执行前矩阵](页面覆盖矩阵.md) · [结果矩阵](结果矩阵.md) · [逐项执行台账](逐项执行台账.md) · [统一缺陷清单](统一缺陷清单.md) · [业务数据变更清单](业务数据变更清单.md) · [截图索引](截图索引.md)
""")
for f in Path('.').glob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  assert Path(z).exists(),(f,z)
assert len(images)==1099 and summary==dict(通过=1476,失败=15,未测=29,不适用=496)
if '--write'in sys.argv:
 for f,pages in files.items():save(f,pages)
 s=read(root/'ledger-summary.json')
 s.update(date='2026-12-18',status='in_progress',active_batch='B01 至 B03 · UIQA532',results=summary,latest_report=prefix+'验收报告.md',pages_accepted=len(closed),latest_standard_targets=99,latest_standard_concluded=70,latest_standard_unmeasured=29,latest_standard_results=stats0,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=len(reg),latest_first_time_concluded=70,latest_first_time_results=stats0,latest_primary_targets=99,latest_supplemental_regressions=len(reg),latest_reopened=len(reg),latest_business_changes=prefix+'业务数据变更清单.md',latest_business_writes=dict(origin='http://127.0.0.1:18530',**changes),latest_standard_after_retest=None,initial_standard_results=stats0,observed_bundle_after_login=build,browser_blocker=None)
 save(root/'ledger-summary.json',s)
 f=root/'统一缺陷清单.md'
 if not f.read_text().startswith('## 2026-12-18 UIQA532'):
  f.write_text('## 2026-12-18 UIQA532 · 9 个待修复问题\n\n'+summaryline+'\n\n'+'\n'.join(f'- Q1207-{n} {issues[n]}'for n in sorted(issues))+f'\n\n[缺陷与截图]({prefix}统一缺陷清单.md) · [验收报告]({prefix}验收报告.md) · [未测项]({prefix}未测项.md)\n\n---\n\n'+f.read_text())
