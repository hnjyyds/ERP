from pathlib import Path
from collections import Counter
import json,struct,sys,re
p=Path(__file__).resolve().parent
batch=p.parent
site=batch.parents[1]/'UIQA-20261207'
base='../UIQA-20261217/round-525/'
final='index-Ck1qdGfq.js'
saved='index-B1uEYwPv.js'
views=[[1440,900],[1280,720],[390,844]]
def read(path):return json.loads(path.read_text())
def write(path,x):path.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
def shots(data):
 return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+\.png',json.dumps(data,ensure_ascii=False))))
def links(data):
 return ' · '.join(f'[图{i}]({x})'for i,x in enumerate(data,1))
def group(file,key=None):
 a=[r for r in read(p/(file+'.json'))if not key or r['id']==key]
 assert [r['view']for r in a]==views,(file,key)
 for r in a:
  assert r.get('done') and not r.get('error') and r['build']==final
  for s in shots(r):
   assert list(struct.unpack('>II',(p/s).read_bytes()[16:24]))==r['view'],s
 return a
org=group('组织')
for x in org:
 assert '加载失败'in x['later']['body']and '首次录入'not in x['later']['body'] and not x['delayedToast']
 assert '用户\n7'in x['recover']['body']and '新裴贸易'in x['recover']['body']
 assert '没有匹配的结果'in x['query']['body'] and '用户\n7'in x['reset']['body']
new=group('配件','D02')
extra=group('配件','追加配件')
for x in new+extra:
 assert x['first']['businessCode']=='UIQA517-S-17' and x['second']['businessCode']=='UIQA517-S-18'
 assert x['second']['unclipped']and x['noMatch']['hint']=='无匹配结果'
 assert x['clear']['selected']=='输入关键词搜索'and not x['clear'].get('businessCode')
sample=group('样品')
w=read(p/'样品保存.json')
assert w['build']==saved and w['pending']['busy'] and not w['offline']['busy']
assert w['offline']['values']==w['draft']['values'] and '已新增样品 SM-XP6S7Q'in w['feedback']['feedback']
assert len(w['before']['tables'][0]['rows'])==2 and all(len(x['list']['tables'][0]['rows'])==3 and x['code']=='SM-XP6S7Q'for x in w['readback'])
assert [x['view']for x in w['readback']]==views
for x in sample:
 assert all(s in x['detail']['body'] for s in ['SM-XP6S7Q','UIQA525-SM-01','客户提供','UIQA517-C-01','UIQA517-P-1440'])
 assert [x[k]['values']['来源单号']for k in ['customer','unlinked','supplier','contract','returned']]==['UIQA517-C-01','','UIQA517-S-17','PC-HR36RU','UIQA517-C-01']
 assert x['again']['values']['样品来源']=='无关联来源'and not x['again']['values']['客户货号']
ec=group('合同图')
gallery=group('商品图')
for x in ec+gallery:
 assert x['after']['width']==80 and x['zoom']['width']==120 and not x['end']['dialogs']
 assert x['after']['images'][-1][0]==x['before']['images'][0][0]
 assert x['zoom']['boxes'][0][4:]==[0,0]
 assert x['zoom']['boxes'][1][1]+x['zoom']['boxes'][1][3]<x['zoom']['boxes'][0][1]
proof=shots([org,new,extra,sample,w,ec,gallery])
print(len(proof),'复验图')
for s in proof:assert (p/s).is_file()
items=[
 ('组织管理','/organization/users','A05','Q1207-106','断网重新进入，提示消失后仍显示加载失败与重试，未显示首次录入或虚假零值。恢复连接点重试，7 名用户及公司抬头恢复。无匹配搜索与清空正常。',shots(org)),
 ('样品登记','/sample/records','D08','Q1207-107','桌面保存 UIQA525-SM-01 后得到 SM-XP6S7Q，总数 2 到 3。三档刷新后详情的客户、来源编号、货号和商品一致。关联切换时清空旧来源，取消重开无残留。',shots([w,sample])),
 ('商品资料','/masterdata/products','D02','Q1207-108','新增商品和已有商品追加配件均可按编号搜索并选中供应商。可见档案名称及完整业务编号，窄屏编号未裁切。',shots([x[k] for x in new+extra for k in ['startShot','firstShot','secondShot']])),
 ('商品资料','/masterdata/products','D03',None,'两个配件入口从 UIQA517-S-17 换到 S-18，搜索不存在的供应商显示无匹配，清空后名称和编号均移除。未保存配件。',shots([x[k] for x in new+extra for k in ['firstShot','secondShot','emptyShot','clearShot']])),
 ('出口合同','/sales/contracts','E06',None,'EC-9AVJXT 点击预览命中同一图片，放大至 120×78 时中心偏移为 0 px，标题未盖住原图，Escape 退出。商品相册同路径复核。',shots(ec+gallery))]
out=[dict(page=n,route=r,id=k,defect_id=d,result='通过',reason=t,evidence=s,bundle=final)for n,r,k,d,t,s in items]
write(p/'复验结论.json',out)
report=f"""# UIQA525 修复复验报告

2026-12-17，ego-lite「新裴贸易 三批验收续检」，http://localhost:8080，管理部超级管理员，中文，上海时区。三档 CSS 视口 1440×900、1280×720、390×844。

**原 3 个 P2 缺陷全部通过复验。** 另对原未测的商品 D03、出口合同 E06 取得通过证据。原 223 项现为 24 项通过、0 项失败、4 项不适用、195 项未测。全站累计通过 1327 项、失败 0 项、不适用 494 项、未测 195 项。

修复提交 `9c7c8859`。初验构建 `index-D5rDLm6b.js`，样品写入构建 `{saved}`。后续调整了供应商编号显示、图片预览及样式。最终构建 `{final}` 重跑组织失败恢复、关联选择、样品回读和图片预览。没有重复创建样品。保存操作只在 1440 宽执行。共 {len(proof)} 张不同复验截图。

|编号|入口|条款|结果与实际观察|截图|
|---|---|---|---|---|
"""
for n,r,k,d,t,s in items:report+=f"|{d or '补测'}|{n} `{r}`|{k}|通过。{t}|{links(s)}|\n"
report+="""
## 其他回归与边界

- 组织与公司资料同时断网时显示一处常驻错误。仅公司信息失败的独立重试由单测覆盖。未修改组织账号或权限。
- 样品登记保留测试样品 1 件，选择客户提供。离线失败后表单保留，恢复连接重试时提交禁用。收样数 1、寄样数 0、公司留样 1 pcs。样品列表留样由 5 增至 6 pcs。未执行仓储出入库。已完成打样单转登记沿用已有接口，由单测验证，未重复转单。
- 配件接口仅保存供应商名称。选择器用档案标识区分选项，提交名称由单测核对。浏览器未保存配件，未改变历史商品。没有变更后端接口。
- 首次全量测试发现本人 QC 分页测试在请求刚发出时读取了旧指标。改为等待渲染结果再断言，未放宽指标预期。最终前端 61 个测试文件、559 个用例通过。构建与类型检查通过，ESLint 0 错误，保留 5 条既有 tabIndex 警告及构建分块提示。

[组织断网](组织.json) · [配件选择](配件.json) · [样品来源](样品.json) · [样品保存与回读](样品保存.json) · [合同缩放](合同图.json) · [商品图缩放](商品图.json) · [剩余未测](../未测项.md)
"""
(p/'复验报告.md').write_text(report)
bykey={(x['route'],x['id']):x for x in out}
initial=read(batch/'逐项结果.json')
def key(x):return x['route'],x['id']
for x in initial:
 if key(x)in bykey:
  v=bykey[key(x)]
  assert x['result']==('失败'if v['defect_id']else '未测')
  x.update(result='通过',reason=v['reason'],tested='2026-12-17 复验，见复验报告',view='三档回读，1440 保存' if v['id']=='D08'else '三档')
  x['evidence']+=['复验/'+s for s in v['evidence']]
assert Counter(x['result']for x in initial)==Counter(通过=24,不适用=4,未测=195)
assert len(set(key(x)for x in initial))==223
files={}
counts=Counter()
actual={}
for f in site.glob('B0*/matrix.json'):
 a=read(f)
 for pg in a:
  for c in pg['checks']:
   k=pg['route'],c['id']
   if k in bykey:
    x=bykey[k]
    assert c['result']==('失败'if x['defect_id']else '未测')
    c.update(result='通过',reason='2026-12-17 UIQA525 复验。'+x['reason'])
    c['defect_retest']=dict(date='2026-12-17',bundle=final,result='通过',evidence='../'+base+'复验/复验报告.md')
    c['evidence']+=['../'+base+'复验/'+s for s in ['复验报告.md',*x['evidence']]]
   counts[c['result']]+=1
   actual[k]=c['result']
 files[f]=a
assert counts==Counter(通过=1327,失败=0,未测=195,不适用=494)and len(actual)==2016
assert all(actual[key(x)]==x['result']for x in initial)
summary=read(site/'ledger-summary.json')
summary.update(results={k:counts[k]for k in summary['results']},observed_bundle_after_login=final,latest_report=base+'复验/复验报告.md',
 latest_defect_retest=dict(ids=['Q1207-106','Q1207-107','Q1207-108'],failure_points=3,additional_checks=2,result='通过',build=final,save_build=saved,report=base+'复验/复验报告.md',business_writes=1),
 latest_standard_after_retest=dict(通过=24,失败=0,不适用=4,未测=195),latest_standard_concluded=28,latest_standard_unmeasured=195,
 latest_business_writes=dict(count=100,drafts=98,personal_todos=1,sample_records=1))
summary['initial_standard_results']=summary['latest_standard_results']
summary['latest_standard_results']=summary['latest_standard_after_retest']
summary['latest_first_time_results']=summary['latest_standard_results']
summary['latest_first_time_concluded']=28
summary['latest_standard_additional_failures']=0
print(counts)
if '--final' in sys.argv:
 for f,a in files.items():write(f,a)
 write(site/'ledger-summary.json',summary)
 write(batch/'复验后逐项结果.json',initial)
 def prepend(f,header):f.write_text(header+'\n\n---\n\n'+f.read_text())
 note='Q1207-106 至 Q1207-108 已关闭。商品 D03 与出口合同 E06 补测通过。本轮 223 项中通过 24 项、失败 0 项、不适用 4 项、未测 195 项。全站通过 1327 项、失败 0 项、不适用 494 项、未测 195 项。'
 prepend(site/'统一缺陷清单.md',f'## UIQA525 修复完成 · 2026-12-17\n\n{note} 下方保留初验记录。\n\n[复验与证据]({base}复验/复验报告.md)')
 intro=f'## 2026-12-17 复验结论\n\n{note} 下方为初验记录。[复验报告](复验/复验报告.md) · [更新后逐项结果](复验后逐项结果.json) · [未测清单](未测项.md)'
 for n in ['统一缺陷清单','验收报告']:prepend(batch/(n+'.md'),intro)
 prepend(batch/'业务变更清单.md','## 复验补充 · 2026-12-17\n\n本次联网复验另新增 1 条客户提供的样品 SM-XP6S7Q（测试货号 UIQA525-SM-01），收样 1 pcs，留样 1 pcs，已保留，未寄出。初验及复验合计 100 条新增记录。[保存及回读](复验/样品保存.json)')
 for f in ['未测项','逐项执行台账','结果矩阵']:
  target=batch/(f+'.md')
  original=target.read_text()
  (batch/('初验'+f+'.md')).write_text(original)
  lines=[l for l in original.splitlines() if l.startswith('|')][:2]
  if f=='结果矩阵':
   for l in [i for i in original.splitlines() if i.startswith('|')][2:]:
    parts=l.split('|');group=[x for x in initial if x['route']==parts[2].strip('` ')]
    assert group,parts[:4]
    lines.append('|'.join(parts[:4])+'|'+'|'.join('、'.join(x['id']for x in group if x['result']==k)or '—'for k in ['通过','失败','不适用','未测'])+'|')
  else:
   for i,x in enumerate([v for v in initial if f!='未测项'or v['result']=='未测'],1):
    lines.append(f"|{i}|{x['page']} `{x['route']}`|{x['id']}|{x['action']}。{x['expected']}|{x['view']}|{x['tested']}|{x['reason']}|{x['result']} {x['defect_id']or ''}|{links(x['evidence'])}|")
  target.write_text('# UIQA525 '+f+'（复验后）\n\n'+note+'\n\n[复验报告](复验/复验报告.md) · [保留初验记录](初验'+f+'.md)\n\n'+'\n'.join(lines)+'\n')
