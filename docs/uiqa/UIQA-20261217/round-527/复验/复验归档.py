from pathlib import Path
from collections import Counter
import json,re,struct,sys
p=Path(__file__).resolve().parent
batch=p.parent
site=batch.parents[1]/'UIQA-20261207'
base='../UIQA-20261217/round-527/'
final='index-Qi5eNmuL.js'
views=[[1440,900],[1280,720],[390,844]]
def read(path):return json.loads(path.read_text())
def write(path,x):path.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
def shots(data):return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+\.png',json.dumps(data,ensure_ascii=False))))
def links(data):return ' · '.join(f'[图{i}]({x})'for i,x in enumerate(data,1))
def group(file,single=False):
 a=read(p/(file+'.json'))
 assert [r['view']for r in a]==(views[:1] if single else views)
 for r in a:
  assert r.get('done',r.get('complete')) and not r.get('error') and r['build']==final
  for s in shots(r):
   with (p/s).open('rb')as f:h=f.read(24)
   assert h[:4]==b'\x89PNG' and list(struct.unpack('>II',h[16:24]))==r['view'],s
 return a
def available(body):return re.search(r'可用库存（库存查询）\s*([0-9.]+)',body)[1]
inbound=group('库存口径')
outbound=group('出库回归')
for item in inbound+outbound:
 assert [x['field'] for x in item['steps']]==['UIQA517-P-1440','QA261112-P01','UIQA527-UNKNOWN','']
 for i,z in enumerate(item['steps']):
  for t in ('top','display'):
   b=z[t]['body']
   assert available(b)==('59.00'if i%2 else '0.00')
   assert re.search('库存余额\\s*'+str(i%2)+' 条',b)
   if i%2:assert '59 pcs'in b
   else:assert '暂无库存余额'in b
   if item in inbound:assert '待检库存（库存查询）\n0.00'in b
recovery=group('库存恢复')
for r in recovery:
 assert all(available(r[k]['body'])=='59.00'for k in ['initial','filtered','clear','failed','back','reopen'])
 assert all(t in r['failed']['body']for t in ['库存快照加载失败','上一次查询结果','59 pcs'])
 assert r['keyword']=='UIQA517-P-1440' and available(r['retry']['body'])=='0.00' and '暂无库存余额'in r['retry']['body']
 assert r['reopenField']==''
errors=group('盘点错误位置')
for r in errors:
 assert r['sameRows']and r['filled']['fields']==r['failed']['fields']
 for name in ['position','atEnd']:
  a=r[name];x,y,w,h=a['box']
  assert all(a['hit']) and x>=0 and y>=0 and x+w<=r['view'][0] and y+h<=r['view'][1]
  assert all(k in a['text'] for k in ['盘点单创建失败','网络连接异常，请检查网络后重试'])and 'Failed to fetch'not in a['text']
  assert all(not disabled and hit and y+h<top and bottom<=r['view'][1]for _,disabled,hit,top,bottom in r['footer'])
  assert len(r['footer'])==2
draft=group('盘点草稿',True)[0]
assert draft['before']==21 and draft['after']==22 and draft['token']=='UIQA527-RETRY-01'
assert draft['form']['fields']==draft['failure']['fields'] and not draft['failure']['busy']and draft['pending']['busy']
assert draft['feedback']['messages']==['盘点单已创建'] and draft['stockAfter']==draft['reference']
assert all(k in draft['detail']['text'] for k in ['UIQA517-P-1440','草稿','ST-EWGKXJ','差异：0','pcs\t0\t0\t0'])
assert len(read(p/'结束状态.json')['rows'])==1
proof=shots([inbound,outbound,recovery,errors,draft])
assert len(proof)==88
data=[
 ('入仓','/warehouse/inbound-orders','F02','Q1207-111','输入无库存商品、命中商品、无匹配编号，最后清空查询。','余额条数 0、1、0、1。顶部可用库存 0.00、59.00、0.00、59.00，待检均为 0.00，三档一致。',shots(inbound)),
 ('库存盘点','/warehouse/stocktakes','A02','Q1207-112','填妥测试草稿后断网点击创建，立即检查反馈。','三档均在页脚显示“盘点单创建失败”和“网络连接异常，请检查网络后重试”，无原始英文错误。',shots(errors)),
 ('库存盘点','/warehouse/stocktakes','D09','Q1207-112','三档离线核对草稿和错误位置。桌面复测慢网重试、成功回读。','错误框在按钮上方，初次提示和滚到底部均可见，字段保留。重试期间创建禁用，返回后仅增加一条零差异草稿。',shots([errors,draft])),
]
out=[dict(page=n,route=r,id=k,defect_id=d,result='通过',observed=a,reason=t,bundle=final,evidence=s)for n,r,k,d,a,t,s in data]
write(p/'复验结论.json',out)
report=f"""# UIQA527 修复复验报告

2026-12-17，ego-lite「新裴贸易 三批验收续检」，http://localhost:8080，中文，管理部超级管理员，上海时区。1440×900、1280×720 和 390×844 均为实际 CSS 视口。

**2 个缺陷、3 个失败条款均通过复验。** 全站累计 2016 项，通过 1346、失败 0、不适用 494、未测 176。本组原 185 项中 9 项通过、176 项未测。未宣称整站验收通过。

初验构建 `index-Aek4smUD.js`。初次修复在手机上提示与按钮同排造成换行拥挤，调整后以 `{final}` 重新执行全部原路径。修复代码 `737f5e90`。以下共 {len(proof)} 张不同截图，桌面真实重试单独列出。

|编号|入口|条款|实际操作|判定|截图|
|---|---|---|---|---|---|
"""
for n,r,k,d,a,t,s in data:report+=f"|{d}|{n} `{r}`|{k}|{a}|通过。{t}|{links(s)}|\n"
report+=f"""
## 回归核对

- XP-IN-MVU9CU 和 XP-OUT-33A95C 分别交替查询 UIQA517-P-1440、QA261112-P01、UIQA527-UNKNOWN 和空值。三档可用数量及列表变化一致。空查询不再限于入库单第一行商品。单独筛选单据时库存口径不变。
- 断网搜索时原库存显示为上次查询结果，提示失败并保留重试。联网点击重试后筛选词仍为 UIQA517-P-1440、汇总 0.00、余额 0 条，返回列表及重开时恢复全库汇总 59.00。晚到请求与部分读取失败由自动化回归覆盖。
- 手机盘点初次报错时上沿 630.6 px，下沿 707.8 px，按钮上沿 719.8 px，间距约 12 px。错误框上、中、下三点及两按钮中心可命中。未保存的三档断网草稿全部取消，刷新时列表无变化。
- 桌面慢网重试只保存 UIQA527-RETRY-01 一条零差异草稿 ST-EWGKXJ，总数 21 → 22。QA261112 测试仓库、QA261112-A01、UIQA517-P-1440，账面 0、实盘 0、差异 0。复查库存及流水与原状态相同。未提交、审批或调整库存。未生成真实令牌或改动 MCP 开关。

[入仓四组查询](库存口径.json) · [断网与重试](库存恢复.json) · [盘点可见性测量](盘点错误位置.json) · [桌面草稿回执](盘点草稿.json) · [出库对照](出库回归.json)

### 库存失败与恢复截图

{links(shots(recovery))}

### 出库对照截图

{links(shots(outbound))}

## 工程验证

前端构建含类型检查通过，ESLint 0 错误，5 条既有 tabIndex 警告。保留构建分块大小提示。盘点测试使用关闭动画的模拟环境核对页脚和原稿，真实位置由上述浏览器测量验证。全量回归发现 MCP 设置用例在骨架屏期间过早读取控件，已改为等待开关出现及复制按钮可用。最终 61 个测试文件、569 个用例通过。

[原始缺陷](../统一缺陷清单.md) · [更新后逐项台账](../逐项执行台账.md) · [剩余未测清单](../未测项.md)
"""
(p/'复验报告.md').write_text(report)
print(len(proof),'screenshots')
def key(x):return (x['route'],x['id'])
fix={key(x):x for x in out}
original=read(batch/'逐项结果.json')
reg=read(batch/'新增回归.json')
assert len({key(x) for x in original})==185
assert {key(x)for x in original+reg if x['result']=='失败'}==fix.keys()
for x in original+reg:
 if key(x)not in fix:continue
 check=fix[key(x)]
 x.update(result='通过',observed=check['observed'],reason=check['reason'],scope='三档，桌面联网重试' if x['id']=='D09'else '三档',bundle=final)
 x['evidence']+=['复验/'+s for s in check['evidence']]
assert Counter(x['result']for x in original)==Counter(通过=9,未测=176)
files={};curr={}
for f in site.glob('B0*/matrix.json'):
 a=read(f)
 for pg in a:
  for c in pg['checks']:
   k=pg['route'],c['id']
   if k in fix:
    x=fix[k]
    assert c['result']=='失败'and c['defect_id']==x['defect_id']
    c.update(result='通过',reason='2026-12-17 UIQA527 复验。'+x['reason'])
    c['defect_retest']=dict(date='2026-12-17',bundle=final,result='通过',evidence='../'+base+'复验/复验报告.md')
    c['evidence']+=['../'+base+'复验/'+s for s in ['复验报告.md',*x['evidence']]]
   assert k not in curr
   curr[k]=c['result']
 files[f]=a
totals=Counter(curr.values())
assert totals==Counter(通过=1346,未测=176,不适用=494)and len(curr)==2016
assert all(curr[key(x)]==x['result']for x in original+reg)
print(totals)
summary=read(site/'ledger-summary.json')
stats=dict(通过=9,失败=0,不适用=0,未测=176)
summary.update(results={k:totals[k]for k in summary['results']},observed_bundle_after_login=final,latest_report=base+'复验/复验报告.md',
 latest_defect_retest=dict(ids=['Q1207-111','Q1207-112'],failure_points=3,build=final,report=base+'复验/复验报告.md',business_writes=1),
 latest_standard_results=stats,latest_standard_after_retest=stats,latest_first_time_results=stats,latest_standard_additional_failures=0,
 latest_business_writes=dict(count=40,invoice_notice_drafts=18,delivery_drafts=1,stocktake_drafts=21))
if '--final'in sys.argv:
 def prepend(f,header):f.write_text(header+'\n\n---\n\n'+f.read_text())
 for f,a in files.items():write(f,a)
 write(site/'ledger-summary.json',summary)
 write(batch/'复验后逐项结果.json',original)
 text='Q1207-111、Q1207-112 共 3 个失败条款均已在 8080 通过复验。累计通过 1346 项、失败 0 项、不适用 494 项、未测 176 项。'
 prepend(site/'统一缺陷清单.md','## 2026-12-17 UIQA527 修复完成\n\n'+text+f' 下方保留初验记录。[复验报告与截图]({base}复验/复验报告.md)')
 for n in ['统一缺陷清单','验收报告']:
  prepend(batch/(n+'.md'),'## 2026-12-17 UIQA527 修复完成\n\n'+text+' 下方保留初验记录。[复验报告与截图](复验/复验报告.md)')
 prepend(batch/'业务数据变更清单.md','## 复验补记\n\n本次另在桌面保存零差异测试盘点草稿 ST-EWGKXJ，复验前后库存没有变化。与初验合计新增 40 张测试草稿，均保留，未提交审批或调整库存。[回执](复验/盘点草稿.json) · [可见性测量](复验/盘点错误位置.json)')
 for n in ['逐项执行台账','结果矩阵']:
  target=batch/(n+'.md')
  source=target.read_text()
  (batch/('初验'+n+'.md')).write_text(source)
  header=[l for l in source.splitlines() if l.startswith('|')][:2]
  lines=header.copy()
  if n=='逐项执行台账':
   for title,items in [('',original),('附录 · 另两条回归（不重复计入 185）',reg)]:
    if title:lines+=['','## '+title,'',*header]
    for i,x in enumerate(items,1):
     lines.append(f"|{i}|{x['page']} `{x['route']}`|{x['id']}|{x['scope']}|{x['observed']}|{x['expected']}|{x['reason']}|{x['result']} {x.get('defect_id','')}|{links(x['evidence'])}|")
  else:
   for l in [l for l in source.splitlines() if l.startswith('|')][2:]:
    parts=l.split('|');route=parts[1].split('`')[1]
    parts[3]='、'.join(x['id']for x in original if x['route']==route and x['result']=='通过')or '—'
    parts[4]=parts[6]='—'
    lines.append('|'.join(parts))
  target.write_text('# '+n+' · 复验后\n\n'+text+f' 本组 185 项中通过 9 项，未测 176 项。[复验报告](复验/复验报告.md) · [初验记录](初验{n}.md)\n\n'+'\n'.join(lines)+'\n')
