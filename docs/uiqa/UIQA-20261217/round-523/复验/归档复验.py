from pathlib import Path
from collections import Counter
import json,re,struct,sys
p=Path(__file__).resolve().parent
batch=p.parent
site=batch.parents[1]/'UIQA-20261207'
base='../UIQA-20261217/round-523/复验/'
build='index-DlplOuHW.js'
initial='index-BD59D5Jy.js'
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
def contrast(t):
 def l(val):
  v=[int(x)/255 for x in re.findall(r'\d+',val)]
  return sum(w*(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for w,c in zip([.2126,.7152,.0722],v))
 assert float(t['opacity'])==1
 return (l(t['bg'])+.05)/(l(t['fg'])+.05)
def links(refs):
 return ' · '.join(f'[图{i}]({s})'for i,s in enumerate(refs,1))
qc=[]
labels=[]
for name,flag,n in [('当日排期','今日到期',0),('昨日排期','已逾期',1)]:
 for route in ['/quality/inspections','/quality/tasks','/workspace/todos']:
  group=rows(name,route,initial)
  qc+=group
  for r in group:
   assert 'QC-YWXN9M' in r['row']
   if route=='/workspace/todos':assert flag in r['row']
   else:assert '已逾期\n'+str(n) in r['list']['body']
   if route.endswith('inspections'):
    for k in (1,2):
     t=r['status'+str(k)]
     assert t['text'].startswith(flag) and t['hit']
     if n:labels.append(t)
assert min(map(contrast,labels))>=4.5
changes=data('排期变更')
assert len(changes)==2 and changes[0]['to']==changes[1]['from']=='2026-12-16T09:00'
assert changes[1]['to']==changes[0]['from']=='2026-12-17T09:00'
restore=data('排期恢复')
assert all(s in restore['final']['body'] for s in ['2026/12/17 09:00','待查验','UIQA523 复验完成，恢复原排期'])
search=rows('原单筛选','/quality/inspections')
for r in search:
 for key in ['filtered','refresh']:
  assert all(w in r[key]['body'] for w in ['共 1 条','QC-YWXN9M','今日到期，开始查验','已逾期\n0'])
 assert '共 2 条' in r['end']['body']
notifications=rows('原单筛选','/workspace/notifications')
assert all('QC-YWXN9M 将于 2026-12-17 到期' in r['reminder']['body'] for r in notifications)
quote=rows('报价退出复查','/sales/quotations')
for r in quote:
 assert {e['mode']for e in r['events']}=={'escape','cancel','close'}
 for e in r['events']:
  assert e['after']['path']==e['detail']['path'] and e['trigger']['active']['name']=='载入编辑'
  assert e['after']['active']['name']=='载入编辑' and e['after']['active']['hit'] and not e['after']['active']['mask']
  assert e['tab']['name']=='审批人' and 'QT-9JKQ6X' in e['after']['body']
  assert e['returned']['filter']=='QT-9JKQ6X' and '共 1 条' in e['returned']['body'] and e['returned']['path']==e['filtered']['path']
org=rows('组织颜色','/organization/users')
for r in org:
 for i in ['1','2']:
  assert any(t['txt']=='用户管理' and t['ratio']>=4.5 for t in r['tabs'+i])
  for text in ('部门','角色','密码'):
   assert any(t['txt']==text and not t['cls'] and t['ratio']>=4.5 for t in r['text'+i])
days=rows('倒计时','/workspace/schedules')
for r in days:
 for i in ['1','2']:
  ratios=[c['ratio']for c in r['samples'+i] if 'countdown-' in str(c['cls'])]
  assert ratios and min(ratios)>=4.5
preview=rows('日程首页复查','/')
assert all(t['tiles'+k].find('UIQA523-个人日程验收')<t['tiles'+k].find('已结束') and 'UIQA523-个人日程验收' in t['tiles'+k] for t in preview for k in ['1','2'])
focus=rows('日程回读','/workspace/schedules')+rows('日程回读','/')
for r in focus:
 assert r['restored0']['hit'] and r['restored0']['name']=='UIQA523-个人日程验收'
 if r['route']!='/':assert r['editFocus']['inside'] and r['editBack']['hit'] and r['restored1']['hit']
notes={
 'Q1207-99':('按上海自然日核对。当天 QC-YWXN9M 显示今日到期，两个列表的逾期数为 0。改为昨日后，两个列表均为 1，工作台对应行也为已逾期。恢复原排期后，按单号筛选、刷新与清空均一致。',[qc,search,notifications,restore]),
 'Q1207-100':(f'真实昨日排期下，逾期标签改为深红，三档刷新前后最低对比度为 {min(map(contrast,labels)):.2f}∶1。',rows('昨日排期','/quality/inspections',initial)),
 'Q1207-101':('筛选 QT-9JKQ6X 后从详情进入编辑。三档分别用 Escape、取消、右上角关闭，9 次均回到同一详情及可见的载入编辑按钮，Tab 后为审批人。点击返回列表保留单号和唯一结果。',quote),
 'Q1207-102':('三档首次与刷新后复核选中页签和演示 QC 专员信息。用户管理为 6.88∶1，部门、角色、密码标签为 5.22∶1。',org),
 'Q1207-103':('日程开始前一小时取样。三档刷新前后倒计时的数字和单位对比度均达到 6.00∶1 以上。',days)}
out={}
for x in read(batch/'具体复核结论.json'):
 key=x['route'],x['id']
 code=x['defect_id']
 note,evidence=notes[code]
 refs=list(dict.fromkeys(shots(evidence)))
 assert refs
 out[key]=dict(page=x['page'],route=key[0],id=key[1],defect_id=code,result='通过',reason=note,evidence=refs,bundle=initial if code=='Q1207-100' else build)
assert len(out)==8
print(len(out),len(set(shots(list(out.values()))+shots(focus)+shots(preview)+shots(changes))))
report=f'''# UIQA523 修复复验

2026-12-17，ego-lite，localhost:8080，系统管理员，中文，上海时区。代码提交 `4595f7da`。5 个缺陷对应 8 个失败点，三档 CSS 视口 1440×900、1280×720、390×844，共 24 项视口结论。每条复现路径的多项判定共用截图，共 174 张复验图片。

采用上海自然日。排期当天显示今日到期，次日零点开始算逾期，已完成和已取消不计入。列表、行提示、工作台和提醒采用相同口径。既有提醒仅用于对照，上海午夜后的提醒由自动化测试覆盖，未手动触发真实通知。

初次修复构建 `{initial}` 实测当日和跨日状态。随后仅补修独立日程页的焦点回收，最终构建 `{build}` 重跑恢复后 QC 筛选、刷新、提醒对照和报价、日程、组织管理。两次构建的样式资源均为 `index-Du45c1xw.css`，QC 判断模块均为 `qualityInspectionMeta-1PJBTQIl.js`。昨日排期的红色提示采用初次修复后的实测图，没有第二次改变排期。

| 编号 | 页面 | 条款 | 结果 | 实测 | 证据 |
|---|---|---|---|---|---|
'''
for x in sorted(out.values(),key=lambda t:int(t['defect_id'].split('-')[1])):
 report+=f"| {x['defect_id']} | {x['page']} `{x['route']}` | {x['id']} | 通过 | {x['reason']} | {links(x['evidence'])} |\n"
report+=f'''
## 额外回归

工作台预览优先保留进行中、即将开始和最近结束的日程，完整列表顺序未改。三档首次及重复进入均能看到 UIQA523-个人日程验收。复现并修复了 1440 档末条日程退出后的焦点遮挡。关闭详情和编辑弹窗后三档均回到可命中的原卡片。未提交日程编辑。

[预览记录](日程首页复查.json) · [焦点测量](日程回读.json)

{links(shots(preview)+shots(focus))}

## 变更及检查

只调整原本人测试任务 QC-YWXN9M，12 月 17 日 09:00 临时改为 12 月 16 日 09:00，再恢复原排期。刷新核对仍为待查验，保留两条调整审计记录。未提交真实查验、审批或财务库存变更。[变更回执](排期变更.json) · [恢复记录](排期恢复.json) · {links(shots(changes)+shots(restore))}

前端类型检查与构建成功，60 个测试文件共 549 项通过。模拟环境下新增的报价关闭测试曾受退场动画影响，已只在相应用例关闭动画并复跑。ESLint 无错误，保留 5 条既有 tabIndex 警告，构建仍有分块大小提示。后端 QC、工作台与提醒相关 54 项测试通过，改动文件 Ruff 检查通过。

[当日排期](当日排期.json) · [昨日排期](昨日排期.json) · [恢复后查询](原单筛选.json) · [报价退出](报价退出复查.json) · [组织颜色](组织颜色.json) · [倒计时](倒计时.json)
'''
write(p/'复验结论.json',list(out.values()))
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
    item['reason']='2026-12-17 UIQA523 三档复验。'+x['reason']
    item['defect_retest']=dict(date='2026-12-17',bundle=x['bundle'],result='通过',evidence='../'+base+'复验报告.md')
    item['evidence']+=['../'+base+n for n in ['复验报告.md',*x['evidence']]]
    checked.add(key)
   totals[item['result']]+=1
 files[f]=pages
assert totals==Counter(通过=1292,失败=0,不适用=490,未测=234) and checked==out.keys()
summary=read(site/'ledger-summary.json')
summary.update(results={k:totals[k] for k in summary['results']},observed_bundle_after_login=build,latest_report=base+'复验报告.md',
 latest_defect_retest=dict(ids=list(notes),failure_points=8,result='通过',build=build,initial_build=initial,report=base+'复验报告.md',qc_schedule_changes=2,restored=True))
if '--final' in sys.argv:
 def prepend(f,s):f.write_text(s+'\n\n---\n\n'+f.read_text())
 for f,pages in files.items():write(f,pages)
 write(site/'ledger-summary.json',summary)
 prepend(site/'统一缺陷清单.md',f'''# 2026-12-17 UIQA523 修复完成

Q1207-99 至 Q1207-103 的 8 个失败点均已通过三档复验。全站通过 1292 项、失败 0 项、不适用 490 项、未测 234 项。下方保留原始记录。

[复验报告与截图]({base}复验报告.md)''')
 for n in ['验收报告','已判定规范项','缺陷清单','页面覆盖矩阵','逐项执行台账']:
  prepend(batch/(n+'.md'),'''## 2026-12-17 修复复验

Q1207-99 至 Q1207-103 的 8 个失败点均已修复。日程预览与末条详情退出也已修复。本轮 500 项现已通过，全站仍有 234 项未测。下方保留初验结论。[复验报告及截图](复验/复验报告.md)''')
 prepend(batch/'业务数据变更清单.md','''## 2026-12-17 复验补充

本人测试任务 QC-YWXN9M 临时调整排期验证跨日后恢复。保留两条排期审计记录。[操作回执](复验/排期变更.json) · [恢复确认](复验/排期恢复.json)''')
print(totals)
