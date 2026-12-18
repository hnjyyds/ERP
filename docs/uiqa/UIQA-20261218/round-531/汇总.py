from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
exec(Path('台账.py').read_text())
def md(n,s):Path(n+'.md').write_text(s.strip()+'\n')
def regression(path,title,code,issue,action,expect,reason,proof):
 reg.append(dict(route=path,page=title,id=code,result='失败',defect_id='Q1207-'+str(issue),scope='三档双页' if issue==120 else '三档',observed=action,expected=expect,reason=reason,evidence=shots(proof)))
for path,title in [('/finance','财务摘要父入口'),('/finance/overview','经营总览')]:
 regression(path,title,'F03',120,'左侧保留 SR-77JA3W，右侧查看样品费用，刷新后同步对照。','原币分开汇总，除非明确说明折算依据。','打样单为 CNY 10.25、USD 1.01，样品费用却显示 11.26，无单位或折算说明。',money)
regression('/finance/overview','经营总览','A02',121,'把样品费用付款状态与原单对照并刷新。','中文界面明确说明费用状态。','两行支付状态均显示 not_requested，原单为未申请。',money)
regression('/sample/records','样品登记','A02',121,'打开两个样品，滚到跟单节点末列，刷新复查。','使用业务事件名称。','两条确认样的事件字段均显示 sample_completed。',ev)
assert len(set(map(k,checks+reg)))==124
pending=[x for x in checks if x['result']=='未测']
issueRows=[x for x in checks+reg if x['result']=='失败']
stats={key:sum(t['result']==key for t in checks)for key in ['通过','失败','未测','不适用']}
assert stats==dict(通过=15,失败=6,未测=99,不适用=0)
def table(aa):
 lines=['|序号|入口|条款|操作范围|实际操作|预期|实测和未完成原因|判定|证据|','|---:|---|---|---|---|---|---|---|---|']
 for j,t in enumerate(aa,1):
  links=' · '.join(f'[图{i+1}]({a})'for i,a in enumerate(t['evidence']))
  lines.append(f"|{j}|{t['page']} `{t['route']}`|{t['id']}|{t['scope']}|{t['observed']}|{t['expected']}|{t['reason']}|{t['result']} {t.get('defect_id','')}|{links}|")
 return '\n'.join(lines)
meta='2026-12-18，ego-lite「新裴贸易 三批验收续检」，系统管理员，中文，上海时区。三档指 1440×900、1280×720 和 390×844。隔离账套 http://127.0.0.1:18530/ ，零日志对照 http://127.0.0.1:18531/ 。两者均为 `index-C7Yo8kCm.js`，独立数据卷。'
save('逐项结果.json',checks)
save('新增回归.json',reg)
md('逐项执行台账','# UIQA531 · 原未测 120 项\n\n'+meta+'\n\n各项以路由和条款编号计数。范围指当前实际覆盖，未测项证据只说明已做的部分。\n\n'+table(checks)+'\n\n## 额外回归失败 4 项\n\n'+table(reg))
md('未测项','# 仍未完成的 99 项\n\n'+meta+'\n\n'+'，'.join(f'{key} {n}'for key,n in Counter(t['id']for t in pending).most_common())+'。\n\n'+table(pending))
matrix=['# 本轮结果矩阵','',meta,'','34 个原目标入口共 120 项，另查历史通过项单列。没有把初始视图或部分场景计作完成。','','|页面|路径|目标数|通过|失败|未测|另查失败|','|---|---|---:|---|---|---|---|']
for path in dict.fromkeys(x['route'] for x in checks+reg):
 group=[x for x in checks if x['route']==path]
 def names(status,src=group):return '、'.join(t['id']for t in src if t['result']==status and t['route']==path)or '—'
 name=next(x['page']for x in checks+reg if x['route']==path)
 matrix.append(f"|{name}|`{path}`|{len(group)}|{names('通过')}|{names('失败')}|{names('未测')}|{names('失败',reg)}|")
md('结果矩阵','\n'.join(matrix))
desc={
118:('P2','口岸记录和导入批次翻到末页后整行移出视口','两张表都有 21 行。每页从 50 改成 20，在分页栏点击 2，等待布局稳定。两表各剩 1 行，合并后编号和顺序正确，但没有自动回到新结果。1440、1280、390 宽时，报关结果行底边约为 −335、−554、−416 px，批次行底边约为 −46、−226、−172 px。用户会看到另一张表或导入表单，需要往回寻找结果。建议仅在用户主动翻页后将对应表头和结果移入固定页头下方。手机页容量预设在宽屏，点击与观察在手机。','[翻页后](screenshots/port-0-last-390.png) · [手动找回](screenshots/port-0-located-390.png) · [两张表测量](口岸分页.json)'),
119:('P2','结算失败丢失已输入的备注','在隔离账套新增结算，未选出运单，只填 UIQA531-LOCAL 标记。保持浏览器离线，点击锁定结算，让请求在浏览器等待后以断网结束。请求尚未完成时窗口已经关闭。恢复网络后重新打开，备注为空。建议未选来源时先校验，成功后再关闭，异常时保留输入。未实际锁定结算，也未验证有出运单时的行为。','[点击前](screenshots/finance-settlement-recheck-before-390.png) · [断网后](screenshots/finance-settlement-recheck-after-390.png) · [重开](screenshots/finance-settlement-recheck-reopened-390.png) · [同步结果](结算重开.json)'),
120:('P2','样品费用汇总直接相加两种币种','在测试打样单 SR-77JA3W 记录 CNY 10.25、USD 1.01，均未申请付款。两个标签页分别显示原单及财务汇总。摘要和经营总览的样品费用均显示 11.26。分组表保留两种币种，汇总卡却没有币种、汇率或基准日期。建议按币种分列或明确折算规则。','[原始两笔](screenshots/sample-read-1440.png) · [财务摘要](screenshots/finance-summary-390.png) · [经营总览](screenshots/overview-summary-1440.png) · [双页数据](费用双页.json)'),
121:('P3','中文业务页面显示未翻译的付款状态和跟单事件','查看经营总览的样品费用付款和样品登记 SM-B876R3、SM-S38VSW 的跟单节点表。刷新仍显示 not_requested、sample_completed。建议对付款状态和事件类型分别使用业务文案，并保留明确的未知值提示。','[经营总览](screenshots/overview-again-390.png) · [样品跟单事件](screenshots/sample-event-reload-0-390.png) · [事件回查](事件复核.json)'),
122:('P3','改派窗口无法识别当前任务','分别从个人演示甲、乙点击改派。两个窗口标题相同，只有空的新负责人输入框，窄屏遮住了表格左侧任务名称。建议显示任务标题和当前负责人，便于提交前核对。未提交实际改派。','[演示甲](screenshots/task-edit-0-390.png) · [演示乙](screenshots/task-edit-1-390.png) · [窗口记录](待办核验.json)'),
123:('P2','个人待办完成后找不到只读回查入口','先新建两条本人专用任务。完成演示甲并确认，乙保留为对照。刷新后首页和列表显示 1 条，按甲查询无结果，时效下拉没有已完成选项。数量减一符合待办含义，但页面缺少历史入口。建议提供只读的已完成列表。未发现能证明数据库记录被删除的证据。','[完成回执](screenshots/task-complete-ack.png) · [截止状态](screenshots/todo-after-opts-1440.png) · [搜索已完成项](screenshots/todo-after-first-390.png) · [三档核验](待办回查.json)'),
124:('P2','核销单的可退税金额缺少前端必填标记和就地提示','项目 docs/17 核销退税流程规定可退税额必须大于 0。离线留空可退税金额并点击领用。没有必填标记、本地字段提示、错误焦点或 aria-invalid，出现网络反馈。等待提示消失、聚焦、移焦、补填 1.23 后观察。建议增加正数验证和常驻字段错误。这里只判断前端，未测试服务器是否接受空值。','[空值](screenshots/finance-tax-required-after-390.png) · [移焦](screenshots/finance-tax-required-blur-390.png) · [补填](screenshots/finance-tax-required-fixed-390.png) · [字段状态](空值校验.json)')}
issues=['# UIQA531 · 7 个问题，涉及 10 个失败条款','',meta,'','均为前端观察。尚未修复，根因待定位。优先处理影响金额、草稿保留和任务回查的问题。']
for no,(sev,h,body,links)in desc.items():
 group=[t for t in issueRows if t['defect_id']==f'Q1207-{no}']
 assert group
 issues.extend(['',f'## Q1207-{no} · {sev} · {h}','',body,'',links,'',table(group)])
md('统一缺陷清单','\n'.join(issues))
print('原队列',stats,'额外回归',len(reg),'截图引用',len(shots([checks,reg])))
bykey={k(t):t for t in checks+reg}
found=set();total=Counter();files={};closed=[]
for f in sorted(root.glob('B0*/matrix.json')):
 pageset=read(f)
 for p in pageset:
  for c in p['checks']:
   key=(p['route'],c['id'])
   if key in bykey:
    assert key not in found
    found.add(key)
    t=bykey[key]
    assert c['result']==('通过' if t in reg else '未测') or c['reason'].startswith('2026-12-18 UIQA531。'),key
    paths=['../'+prefix+z for z in [('统一缺陷清单.md' if t['result']=='失败'else '逐项执行台账.md'),*t['evidence']]]
    assert all((f.parent/z).exists()for z in paths)
    c['evidence']=list(dict.fromkeys(c['evidence']+paths))
    c.update(reason='2026-12-18 UIQA531。'+t['reason'],result=t['result'])
    if c['result']=='失败':c['defect_id']=t['defect_id']
   total[c['result']]+=1
  if all(c['result']in ['通过','不适用']for c in p['checks']):closed.append(p['route'])
 files[f]=pageset
assert set(bykey)==found and total==Counter(通过=1413,失败=10,未测=99,不适用=494),total
print('全站',total)
for f in Path('.').glob('*.md'):
 for target in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  if not target.startswith('http'):assert Path(target).exists(),(f,target)
if '--write' in sys.argv:
 for f,rows in files.items():save(f,rows)
 s=read(root/'ledger-summary.json')
 s.update(date='2026-12-18',status='in_progress',active_batch='B01 至 B03 · UIQA531',results=dict(total),latest_report=prefix+'验收报告.md',pages_accepted=len(closed),latest_standard_targets=120,latest_standard_concluded=21,latest_standard_unmeasured=99,latest_standard_results=stats,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=4,latest_first_time_concluded=21,latest_first_time_results=stats,latest_primary_targets=120,latest_supplemental_regressions=4,latest_reopened=4,latest_business_changes=prefix+'业务数据变更清单.md',latest_business_writes=dict(origin='http://127.0.0.1:18530',port_batches=21,customs_rows=21,quotes=1,sample_requests=1,sample_costs=2,sample_records=2,sample_delivery_drafts=1,inquiries=1,department=1,todos=2,todo_completed=1,product_images=3),latest_standard_after_retest=None,initial_standard_results=stats,observed_bundle_after_login=build,browser_blocker=None)
 save(root/'ledger-summary.json',s)
 f=root/'统一缺陷清单.md'
 if not f.read_text().startswith('## 2026-12-18 UIQA531'):
  f.write_text(f"""## 2026-12-18 UIQA531 · 待修复 7 个问题

原未测 120 项中通过 15、失败 6、未测 99。另有 4 个历史通过条款改判失败。全站累计通过 1413、失败 10、不适用 494、未测 99。按本轮 18530 隔离环境与 18531 零日志对照统计。

- Q1207-118 口岸切换末页后结果离开视口。
- Q1207-119 结算请求失败丢失备注。
- Q1207-120 两个财务汇总直接相加不同币种的打样费用。
- Q1207-121 经营总览及样品详情显示原始状态或事件代码。
- Q1207-122 改派弹窗无当前任务标识。
- Q1207-123 完成后的个人待办缺少只读回查入口。
- Q1207-124 可退税金额缺必填标记和前端错误提示。

[缺陷清单及截图]({prefix}统一缺陷清单.md) · [报告]({prefix}验收报告.md) · [未测]({prefix}未测项.md)

---

"""+f.read_text())
