from pathlib import Path
import os,json,sys,re,struct
from collections import Counter
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def g(n):return read(n+'.json')
def save(f,x):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
def md(f,s):Path(f+'.md').write_text(s.strip()+'\n')
def shots(o):return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+?\.png',json.dumps(o,ensure_ascii=False))))
def count(rows):return {k:sum(r['result']==k for r in rows)for k in ('通过','失败','未测','不适用')}
rows=g('目标');site=Path('../../UIQA-20261207');prefix='../UIQA-20261219/round-534/'
reg=[]
key=lambda x:(x['route'],x['id'])
views=[[1440,900],[1280,720],[390,844]]
for t in rows:
 t['previous_reason']=t['reason']
 for f in ['result','scope','evidence','reason','observed','records']:t.pop(f,None)
def put(t,status,op,actual,files,scope='桌面操作，三档回读',issue=None):
 files=files.split()
 t.update(result=status,observed=op,reason=actual,scope=scope,records=files,evidence=shots([g(f)for f in files]))
 if issue:t['defect_id']=issue
 assert t['evidence']
for f in ['零金额回查','历史零额','历史已收票','历史费用','付费重查']:
 items=g(f);assert len(items)==3
 for k in ['left','right']:
  assert [x[k]['view']for x in items]==views and all(x[k].get('shot')for x in items)
inv=g('开票边界')
assert inv['rejected']['raw']=='-0.01'and inv['rejected']['under'] and inv['rejected']['focus'] and inv['zero']['under']==False
for x in g('零金额回查'):
 assert any('PIN-UIQA534-ZERO-01' in s and 'CNY 0.00'in s for s in x['right']['rows'])
 assert '通知金额\nCNY 0.00'in x['left']['text']
put(rows[0],'通过','输入 -0.01，检查拦截与焦点。改为 0.00 保存草稿，刷新后两页核对。另查 8080 的 21 张历史记录。','原生校验明确要求大于等于零，未将负数截成零提交。PIN-UIQA534-ZERO-01 单行、明细和列表均 0.00，全部通知合计仍为 30.00。登记税票仅有税票号和日期，未验证历史超收票。','开票边界 零金额回查 历史零额 历史已收票')
fee=g('超额拦截')
assert '付费申请金额不能超过费用发票未付金额'in fee['hint'] and '5.51'in fee['final']
for x in g('付费重查'):
 assert '已付\nCNY 0.00\n未付\nCNY 5.50'in x['left']['text']
 assert any('UIQA532-FEE-02' in s and 'CNY 5.50 CNY 0.00 CNY 5.50 未付款'in s for s in x['right']['rows'])
put(rows[1],'通过','在 UIQA532-FEE-02 对未付 5.50 元输入申请 5.51 元，选择测试审批人后提交，复查详情、发票与应付两表。','明确拦截超过未付余额的申请，保留 5.51。刷新后原票已付 0、未付 5.50，未增加申请。8080 的货代票实付为 USD 20.00，未取得历史超付款。另见 F01 的申请归属问题。','超额拦截 付费重查 历史费用')
for x in g('申请串单'):
 assert x['done'] and 'UIQA532-FEE-02' in x['current']['body'] and 'FPR-A4CTXH'in x['current']['body']
 assert [next(y[1]for y in x[k] if y[0]=='审批金额')for k in ('before','after','reload')]==['5.50','4.50','5.50']
reg.append(dict(route='/finance/fees',page='付费管理',batch=rows[1]['batch'],id='F01',action='跨页核对当前发票、付费申请和审批区',expected='申请、金额和状态应属于当前发票，不能串用另一张。'))
put(reg[0],'失败','两个标签打开 01 与 02 号发票，刷新。点击 02 号详情下的 FPR-A4CTXH，再刷新。','02 号未付 5.50，列表却展示 01 号已审批申请。点选后当前发票仍是 02，审批金额从 5.50 变成 4.50，刷新回到 5.50。审批按钮禁用，未发生资金操作。','发票并排 申请串单','三档双页','Q1207-138')
for x in g('浮层位置'):
 assert [a['selected']['date'] for a in x['dates']]==['2026-12-01','2026-12-31']
 assert all(a['popup']['open'] and len(a['labels'])==42 and a['preselect']['open'] and not a['selected']['open'] for a in x['dates'])
 assert all(0<=y[1]<y[2]<=x['d'][1]and y[3]<=x['d'][0] and y[4]for y in x['cells'])
assert g('人工回读')['values']==['2026-12-01','2026-12-31']
put(rows[2],'通过','三档分别点击两个日历图标，在展开的原生日历中移动到 12 月 1 日和 31 日并回车，实际点击支付状态下拉末项。另由用户鼠标选日并回读。','每个面板读取 42 个日期格，月初和月末在可用网格内，选择后关闭并回填。用户确认两端均可点击无遮挡，接回窗口为 1500×801，值正确。状态末项在手机下缘 y=729 可点击。原生日历不在网页截图中，浮层位置文件含日期格几何与状态。','浮层位置 日期实选 人工回读','三档自动化及用户鼠标复核')
assert all(x['state'][0][1]=='false' for x in g('服务检查'))
for x in rows[3:]:
 put(x,'未测','确认两个环境全局开关均为关闭，18530 三档只读检查聚焦与退出。','没有开关变更授权。关闭页无凭据确认框，未启用、未签发令牌。当前无法核实'+{'D08':'保存后的持久性。','D09':'开关保存中、断网与重试。','D10':'取消确认和焦点返回。','F05':'服务启用和恢复关闭的业务流程。'}[x['id']],'开关基线 服务检查','三档只读前置')
 x['evidence'].append('screenshots/mcp-history.png')
meta='2026-12-19，ego-lite「新裴贸易 三批验收续检」，系统管理员，中文、上海时区。新建和业务操作只在独立账套 127.0.0.1:18530（index-D0JK2XGH.js）进行。localhost:8080（index-OHpWpsQ6.js）只读核对历史。三档为 1440×900、1280×720、390×844。'
def table(ts):
 body=['|页面|条款|范围|动作|标准|实际|结果|证据|','|---|---|---|---|---|---|---|---|']
 for t in ts:
  refs=' '.join(f'[{f}]({f}.json)'for f in t['records'])+' '+' '.join(f'[图{i+1}]({f})' for i,f in enumerate(t['evidence']))
  body.append(f"|{t['page']} `{t['route']}`|{t['id']}|{t['scope']}|{t['observed']}|{t['expected']}|{t['reason']}|{t['result']} {t.get('defect_id','')}|{refs}|")
 return '\n'.join(body)
save('逐项结果.json',rows);save('新增回归.json',reg)
md('逐项执行台账','# UIQA534 · 逐项执行台账\n\n'+meta+'\n\n'+table(rows)+'\n\n## 追加回归\n\n'+table(reg))
md('未测项','# UIQA534 · 未测项\n\n'+meta+'\n\n'+table([t for t in rows if t['result']=='未测']))
md('统一缺陷清单','# UIQA534 · 统一缺陷清单\n\n'+meta+"""

## Q1207-138 · P2 · 费用发票详情混入另一张发票的申请

在付费管理分别打开 UIQA532-FEE-01、UIQA532-FEE-02。第一张为货代 01，已付清 CNY 4.50。第二张为货代 02，未付 CNY 5.50。两张发票下方均出现 FPR-A4CTXH，货代 01、出运单 SP-E3S5WZ。第二张对应的出运单为 SP-57E9J4。

在第二张点击该行，审批金额从 5.50 变为 4.50，当前发票不变；刷新又恢复 5.50。三档均复现。当前审批按钮禁用，未证实发生错误付款。建议申请列表、选中申请和审批表单都按当前发票关联，切换发票时清除不匹配的申请。若需展示跨发票申请，须明确范围和实际审批对象。根因待定位。

"""+table(reg))
files={};found=set();counts=Counter();closed=[];bykey={key(x):x for x in rows+reg}
matrix=['# UIQA534 · 合并页面矩阵','','|批次|页面|通过|失败|未测|不适用|','|---|---|---:|---:|---:|---:|']
for f in sorted(site.glob('B0*/matrix.json')):
 data=read(f)
 for p in data:
  for c in p['checks']:
   k=p['route'],c['id']
   if k in bykey:
    t=bykey[k];assert k not in found;found.add(k)
    assert c['result']==('通过' if t in reg else '未测') or c['reason'].startswith('UIQA534')
    c.update(reason='UIQA534 2026-12-19。'+t['reason'],result=t['result'])
    if t.get('defect_id'): c['defect_id']=t['defect_id']
    paths=['../'+prefix+z for z in [('统一缺陷清单.md'if t in reg else'逐项执行台账.md'),*t['evidence']]]
    assert all((f.parent/z).is_file()for z in paths)
    c['evidence']=list(dict.fromkeys(c['evidence']+paths))
   counts[c['result']]+=1
  if all(c['result']in ['通过','不适用']for c in p['checks']):closed.append(p['route'])
  matrix.append('|'+f.parent.name+'|'+p['page']+'|'+'|'.join(str(v)for v in count(p['checks']).values())+'|')
 files[f]=data
assert set(bykey)==found and sum(counts.values())==2016
md('结果矩阵','\n'.join(matrix))
print(count(rows),counts,len(closed))
images=sorted(Path('screenshots').glob('*.png'))
for f in images:assert f.read_bytes()[:4]==b'\x89PNG'
md('截图索引',f'# UIQA534 · 原图 {len(images)} 张\n\n'+'\n'.join(f'- [{f.stem}]({f})'for f in images))
stats=count(rows)
md('验收报告',f"""# UIQA534 · 七个剩余条款

{meta}

4 个入口，原 7 项中 3 项在记录范围内通过，4 项未测。另发现 1 个历史通过项回归失败。全站 2016 项合并通过 1511、失败 1、不适用 500、未测 4。不是全站通过。

## 证据与边界

- 开票通知 F04 覆盖负值拦截、零额保存、重开和历史小额已收票对照。实际收票表单只有号码与日期，没有独立收票金额，无法判断历史超收金额的展示。
- 付费管理 F04 检查超余额输入、明确错误、保留输入、刷新后的余额。8080 的 QA261112-FEE01 已付与票面均为 USD 20.00。另一模块的供应商超付未用作货代证据。两个账套均未找到已落账的货代超付记录，未人为制造。上述两项仅对已执行的异常场景判定。
- 财务报表 C05 结合系统原生可访问树、三档日期选中结果、用户实际点击及[人工回读](人工回读.json)。网页截图不包含原生日历本体。用户确认月初月末均可点击且无遮挡，自动化单元格点击未能可靠重现，未宣称每档都有手动点击。
- MCP D08、D09、D10、F05 只有关闭状态检查。需要明确授权 18530 的临时开关变更，未将登录权限推定为变更权限。
- 付费管理新增 Q1207-138。当前发票 02 显示了 01 的付款申请，选中后审批金额跟随错误对象变化。未执行审批。

[执行前矩阵](页面覆盖矩阵.md) · [逐项台账](逐项执行台账.md) · [统一缺陷清单](统一缺陷清单.md) · [数据变更](业务变更.md) · [未测项](未测项.md) · [合并矩阵](结果矩阵.md) · [截图 {len(images)} 张](截图索引.md)
""")
for f in Path('.').glob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):assert Path(z).exists(),z
if '--write'in sys.argv:
 for f,data in files.items():save(f,data)
 s=read(site/'ledger-summary.json')
 s.update(date='2026-12-19',status='in_progress',active_batch='B01 至 B03 · UIQA534',results=dict(counts),pages_accepted=len(closed),latest_report=prefix+'验收报告.md',latest_standard_targets=7,latest_standard_concluded=3,latest_standard_unmeasured=4,latest_standard_results=stats,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=1,latest_first_time_concluded=3,latest_first_time_results=stats,latest_primary_targets=7,latest_supplemental_regressions=1,latest_reopened=1,latest_business_changes=prefix+'业务变更.md',latest_business_writes=dict(origin='http://127.0.0.1:18530',invoice_notice_drafts=1),latest_standard_after_retest=None,initial_standard_results=stats,observed_bundle_after_login='index-D0JK2XGH.js',browser_blocker='MCP 开关待授权，保持关闭。')
 save(site/'ledger-summary.json',s)
 f=site/'统一缺陷清单.md'
 if not f.read_text().startswith('## 2026-12-19 UIQA534'):
  f.write_text('## 2026-12-19 UIQA534 · 1 个待修复问题\n\nQ1207-138 费用发票详情混入另一张发票的申请。全站合并通过 1511、失败 1、不适用 500、未测 4。\n\n'+f'[缺陷和截图]({prefix}统一缺陷清单.md) · [验收报告]({prefix}验收报告.md)\n\n---\n\n'+f.read_text())
