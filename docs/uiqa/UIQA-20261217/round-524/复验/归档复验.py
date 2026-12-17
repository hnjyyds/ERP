from pathlib import Path
from collections import Counter
import json,re,struct,sys
p=Path(__file__).resolve().parent
batch=p.parent
site=batch.parents[1]/'UIQA-20261207'
base='../UIQA-20261217/round-524/复验/'
build='index-D5rDLm6b.js'
initial='index-DvfqJft1.js'
def read(f): return json.loads(f.read_text())
def write(f,x):f.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
def data(name):return read(p/(name+'.json'))
def shots(items):
 if isinstance(items,dict):return shots(list(items.values()))
 if isinstance(items,list):return [s for t in items for s in shots(t)]
 return [items] if isinstance(items,str) and items.startswith('screenshots/') and items.endswith('.png') else []
def rows(name,route,version=build):
 group=[r for r in data(name) if r['route']==route]
 assert [r['view'] for r in group]==[[1440,900],[1280,720],[390,844]],name
 for r in group:
  assert r['build']==version and r['done'] and not r.get('error')
  for s in shots(r):
   with (p/s).open('rb') as f:header=f.read(24)
   assert header.startswith(b'\x89PNG') and list(struct.unpack('>II',header[16:24]))==r['view'],s
 return group
def links(refs):
 return ' · '.join(f'[图{i}]({s})'for i,s in enumerate(refs,1))
targets=read(batch/'具体复核结论.json')
assert len(targets)==19
routes=list(dict.fromkeys(x['route'] for x in targets if x['id']=='D06'))
assert len(routes)==9
products=rows('产品回填','/sample/requests')
for r in products:
 def values(key):return {k.split('\n')[0]:v for k,v,*_ in r[key]['values'] if k}
 for key,w in [('product',1440),('supplier',1440),('switched',390)]:
  v=values(key)
  assert v['明细产品编号']==f'UIQA517-P-{w}' and v['明细产品名称']==f'UIQA517 测试图册 {w}'
  assert v['明细产品编号'] in v['打样产品'] and v['明细产品名称'] in v['打样产品']
 for k in ['明细产品编号','明细产品名称']:assert not values('reset')[k]
 for key in ['manual','cleared']:
  assert values(key)['明细产品名称']=='UIQA524 手工明细' and values(key)['明细产品编号']=='UIQA517-P-390'
 assert 'P-1440' in values('manual')['打样产品'] and 'P-' not in values('cleared')['打样产品']
 assert r['initial']['values']==r['reopened']['values'] and r['after']['hit']
sample=rows('打样焦点','/sample/requests')
for r in sample:
 assert len(r['attempts'])==2
 for steps in r['attempts']:
  assert len(steps)==7
  for st in steps:assert st['inDialog'] and all(st['hits']) and st['box'][3]<=st['footer'][0]
home=rows('首页日程返回','/')
for r in home:
 assert len(r['attempts'])==3
 for a in r['attempts']:
  e=a['end']
  assert e['focused'] and e['hit'] and 0<=e['box'][1]<e['box'][3]<=r['view'][1]+1
schedule=rows('日程回读','/')+rows('日程回读','/workspace/schedules')
for r in schedule:
 assert r['editFocus']['inside'] and r['editBack']['hit'] and r['restored0']['hit']
 assert r['restored0']['name']==r['editBack']['name']=='UIQA523-个人日程验收'
def controls(a):
 return [s for s in a['steps']+a['reverse'] if s['isControl']]
stats={}
extra=set(r['route']for r in data('底栏复核'))-set(routes)
assert len(extra)==10
for route in extra:
 for r in rows('底栏复核',route,initial):assert r['result']=='无同类固定栏滚动'
for route in routes:
 first=rows('底栏复核',route,initial)
 final=rows('整字段复查',route)
 for r in first+final:
  a=r['attempts'][0]
  assert r['result']=='已执行' and not a.get('block') and a['reverse']
  assert all(s['inside'] and not s['blocked'] and all(s['hits']) for s in controls(a)),route
  if r['build']==build:
   assert a['restored']['hit'] and not a['restored']['inside'] and not a['restored']['mask'],route
   for s in controls(a):
    if s.get('hintEnd'):assert s['hintEnd']<s['bar']
 stats[route]=[]
 for r in final:
  a=r['attempts'][0]
  gaps=[s['bar']-s['box'][3] for s in controls(a)]
  stats[route].append((len(gaps),min(gaps)))
print(stats)
old=read(batch/'底栏复核.json')
out={}
for item in targets:
 route=item['route']
 code=item['id']
 refs=[]
 if code=='D02':
  note='选择 UIQA517-P-1440 后更换为 P-390，首行编号和名称均同步。清空时移除自动值，手改名称后再换选、清空均保留手工明细，取消重开恢复初始状态。'
  refs=[r[k] for r in products for k in ('linesShot','otherShot','resetShot','manualShot','clearedShot','reopenShot')]
 else:
  fields=[]
  for r in rows('整字段复查',route):
   w=r['view'][0]
   a=r['attempts'][0]
   prev=next((v for v in old if v['route']==route and v['view']==r['view'] and v['result']=='重复遮挡'),None)
   if route=='/sample/requests':
    refs.extend(shots(next(v for v in sample if v['view']==r['view'])['attempts'][0]))
    fields=['明细编号、名称、规格、数量、单位和要求']
   elif prev:
    name=prev['attempts'][0]['block']['field'].split('\n')[0]
    hit=next(x for x in a['steps'] if x['field'].split('\n')[0]==name and x.get('shot'))
    fields.append(f'{w} 宽的{name}')
    refs.append(hit['shot'])
   else:refs.append(a['endShot'])
   if code=='G03' and 'closeShot' in a:refs.append(a['closeShot'])
  note='、'.join(fields)+'均重新定位。'
  if code=='D06':
   note+='三档滚至表单末端，输入框与底栏最小间距分别为 '+ ' / '.join(f'{g:.1f}'for n,g in stats[route])+' px。'
  else:note+='逐次 Tab、反向移动并用 Escape 退出，焦点可见，原入口可命中。'
 out[route,code]=dict(page=item['page'],route=route,id=code,defect_id=item['defect_id'],result='通过',reason=note,bundle=build,evidence=refs)
assert len(out)==19
write(p/'复验结论.json',list(out.values()))
print('通过条款',len(out))
initialRows=data('底栏复核')
finalRows=data('整字段复查')
evidence=set(shots([initialRows,finalRows,products,sample,home,schedule]))
assert len(evidence)==495
count=sum(len(controls(r['attempts'][0]))for r in finalRows)
assert count==627
report=f'''# UIQA524 失败点复验

2026-12-17，ego-lite「新裴贸易 三批验收续检」，http://localhost:8080，系统管理员，中文，上海时区。前端提交 `82f0e111`。按 1440×900、1280×720、390×844 的顺序记录 CSS 视口。

**Q1207-104 和 Q1207-105 对应的 19 条失败均已通过三档复验。** 本轮初验通过 481 条，修复复验通过 19 条，合计 500 个不同的页面与条款组合。全站 2016 条中通过 1303 条、失败 0 条、不适用 490 条、未测 223 条。未扩大角色或业务写入范围。

[原始台账](../逐项执行台账.md) · [原问题和截图](../缺陷清单.md) · [复验结论](复验结论.json) · [未测清单](../未测项.md)

## 核验方法

初验构建为 `index-DlplOuHW.js`。在首个修复构建 `{initial}` 中，从关闭按钮开始对 9 个表单逐次 Tab 至底栏并反向返回，另 10 个相邻弹窗未发现相同的固定底栏结构。首轮的手机税率说明仍有截断，寄样关闭后入口上沿位于 839.3 px，继续修复后复测。[首轮测量](底栏复核.json) · [说明截断](screenshots/masterdata-products-tab-1-7-390.png)

最终构建 `{build}` 中，重新从关闭按钮逐次 Tab 到底栏，反向移动并按 Escape 退出。核对控件上、中、下三处命中、边界、说明及关闭后的焦点。9 页共 27 组，{count} 次输入控件定位全部命中，底边与操作区最小间距 {min(g for group in stats.values()for n,g in group):.1f} px。另从客户打样要求起连续进入明细，三档各重开两遍。复验存档含两次构建的 {len(evidence)} 张截图。重复操作和不同视口不重复计算规范项。

[底栏及字段测量](整字段复查.json) · [打样焦点](打样焦点.json) · [选品与取消重开](产品回填.json) · [税率完整说明](screenshots/full-masterdata-products-tab-1-7-390.png)

| 编号 | 页面 | 条款 | 结果 | 实测 | 证据 |
|---|---|---|---|---|---|
'''
for x in out.values():
 report+=f"| {x['defect_id']} | {x['page']} `{x['route']}` | {x['id']} | 通过 | {x['reason']} | {links(x['evidence'])} |\n"
report+=f'''
## 关联回归

- 390 宽寄样弹窗关闭后，新增按钮上沿回到 399.8 px，高 44 px，中心命中。三档均可从原入口继续操作。[关闭后截图](screenshots/full-sample-deliveries-close-1-390.png)
- 工作台第二张日程卡片经鼠标、键盘和重复点击三种方式打开，三档共 9 次退出均恢复到可见且可命中的原卡片。工作台与独立日程页切入编辑时焦点留在弹窗，退出后返回日程。[卡片位置](首页日程返回.json) · [详情及编辑](日程回读.json) · [桌面截图](screenshots/home-click-back-1440.png)
- 打样单仅操作到提交前。两种测试商品均为默认单位 pcs、空规格。非默认单位、规格、报价来源、手改编号不作为 ID 提交由前端单测覆盖。复验没有保存、上传、审批、删除或变更任何业务数据，初验的排期变更见[变更清单](../业务数据变更清单.md)。

前端构建（含类型检查）完成，61 个测试文件共 554 项通过。ESLint 无错误，保留 5 条既有 tabIndex 警告。构建仍有分块较大提示。
'''
(p/'复验报告.md').write_text(report)
totals=Counter()
files={}
checked=set()
for f in site.glob('B0*/matrix.json'):
 pages=read(f)
 for page in pages:
  for item in page['checks']:
   key=page['route'],item['id']
   if key in out:
    x=out[key]
    assert item['result']=='失败' and item['defect_id']==x['defect_id']
    item['result']='通过'
    item['reason']='2026-12-17 UIQA524 三档复验。'+x['reason']
    item['defect_retest']=dict(date='2026-12-17',bundle=x['bundle'],result='通过',evidence='../'+base+'复验报告.md')
    item['evidence']+=['../'+base+n for n in ['复验报告.md',*x['evidence']]]
    checked.add(key)
   totals[item['result']]+=1
 files[f]=pages
assert totals==Counter(通过=1303,失败=0,不适用=490,未测=223) and checked==out.keys()
summary=read(site/'ledger-summary.json')
summary.update(results={k:totals[k] for k in summary['results']},observed_bundle_after_login=build,latest_report=base+'复验报告.md',
 latest_defect_retest=dict(ids=['Q1207-104','Q1207-105'],failure_points=19,result='通过',build=build,initial_build=initial,report=base+'复验报告.md',business_writes=0),
 latest_standard_after_retest=dict(通过=500,失败=0,未测=223,不适用=0))
orig=read(batch/'已判定规范项.json')
assert len(set((x['route'],x['id']) for x in orig))==500
assert {(x['route'],x['id']) for x in orig if x['result']=='失败'}==out.keys()
assert sum(x['result']=='通过' for x in orig)==481
if '--final' in sys.argv:
 def prepend(f,s):f.write_text(s+'\n\n---\n\n'+f.read_text())
 for f,pages in files.items():write(f,pages)
 write(site/'ledger-summary.json',summary)
 prepend(site/'统一缺陷清单.md',f'''# 2026-12-17 UIQA524 修复完成

Q1207-104 打样首行回填、Q1207-105 九页底栏遮挡共 19 个失败点通过复验。另修复手机税率提示、寄样退出和首页日程返回。全站通过 1303 项、失败 0 项、不适用 490 项、未测 223 项。下方保留初验记录。

[复验报告与截图]({base}复验报告.md)''')
 for n in ['验收报告','已判定规范项','缺陷清单','页面覆盖矩阵','逐项执行台账']:
  prepend(batch/(n+'.md'),'''## 2026-12-17 修复复验

Q1207-104、Q1207-105 的 19 条失败均已通过三档复验。本轮 500 项现已通过，全站仍有 223 项未测。下方保留初验记录。[复验报告与截图](复验/复验报告.md)''')
print(totals)
