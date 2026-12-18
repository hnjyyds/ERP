from pathlib import Path
from collections import Counter
import os,json,re,struct,sys
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def save(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def shots(d):return sorted(set(re.findall(r'screenshots/[^"\s]+?png',json.dumps(d,ensure_ascii=False))))
site=Path('../../../UIQA-20261207')
prefix='../UIQA-20261218/round-533/复验/'
views=[[1440,900],[1280,720],[390,844]]
bundle='index-D0JK2XGH.js'
quote,fee,tax=[read(f+'.json')for f in ('报价对照','货代回查','提醒筛选')]
receipt=read('登记复验.json')
for group in [quote,fee,tax]:
 assert [x['view']for x in group]==views
 assert all(x['done'] and x['build']==bundle for x in group)
for x in quote:
 assert 'USD 0.0001'in x['list']['tables'][0]['rows'][0]
 assert all('USD 0.0001'in p['text']for p in x['pair'].values())
 assert x['chosen']['fields'][1][5]=='UIQA530 测试供应商 01'
 assert x['changed']['fields'][1][5]=='UIQA530 测试供应商 02'
 assert not x['cleared']['fields'][1][5]
assert '已登记供应商报价 UIQA530 测试供应商 01'in receipt['note']
assert all('USD 0.7812'in x['text']for x in receipt['final'].values())
for x in fee:
 assert 'UIQA533-B01'in x['archive']['text']
 assert '停用'not in [a[1]for a in x['archive']['links']]
 assert not x['options'] and x['nothing']
 assert x['active']['fields'][2][5]=='UIQA530 测试货代 01'
 assert 'UIQA532-FEE-01'in x['history']['body']
for x in tax:
 assert 'VD-35WPJD 已领用 已逾期'in ' '.join(x['late']['rows'])
 assert 'VD-35WPJD 已领用'not in ' '.join(x['pending']['rows'])
 assert any('VD-35WPJD'in y and '已逾期'in y for y in x['now']['right']['rows'])
why={
'Q1207-134':('按 UIQA530-S-01 搜索，供应商名称回填正确，切换 02 再清空无残留。用 01 保存一笔 0.7812 报价，两页刷新回查一致。',[quote,receipt]),
'Q1207-135':('PI-BTHC6A 的最低价、供应商比较、采购参考与 QT-XCGPKR 的引用均保留 USD 0.0001，新增 USD 0.7812 也正确。',[quote,receipt]),
'Q1207-136':('UIQA533-B01 历史资料可读且无重复停用操作。新发票按其编号搜索无匹配，UIQA530-B-01 可选；已有 UIQA532-FEE-01 能正常查看。',fee),
'Q1207-137':('VD-35WPJD 已过 12 月 10 日有效期，核销单列表、使用情况和报关回单催收均为已逾期。首表按已逾期可查，按待提醒无结果。',tax)}
primary=read('../逐项结果.json')
reg=read('../新增回归.json')
fixed={}
for row in primary+reg:
 if row['result']!='失败':continue
 code=row['defect_id']
 reason,proof=why[code]
 row.update(initial_result=row['result'],initial_reason=row['reason'],reason=reason,result='通过',retest_bundle=bundle)
 row['evidence']+=['复验/'+f for f in shots(proof)]
 fixed[(row['route'],row['id'])]=dict(page=row['page'],route=row['route'],id=row['id'],defect_id=code,result='通过',reason=reason,views=views,bundle=bundle,evidence=shots(proof))
assert len(fixed)==6 and set(why)=={i['defect_id']for i in fixed.values()}
assert Counter(r['result']for r in primary)==Counter(通过=18,未测=7,不适用=4)
totals=Counter();files={};found=set();closed=[]
for f in sorted(site.glob('B0*/matrix.json')):
 data=read(f)
 for pg in data:
  for c in pg['checks']:
   k=(pg['route'],c['id'])
   if k in fixed:
    t=fixed[k];found.add(k)
    assert c['defect_id']==t['defect_id'] and (c['result']=='失败' or c.get('defect_retest',{}).get('bundle')==bundle)
    c.update(result='通过',reason='2026-12-18 UIQA533 三档复验。'+t['reason'],defect_retest=dict(date='2026-12-18',bundle=bundle,result='通过',evidence='../'+prefix+'复验报告.md'))
    c['evidence']=list(dict.fromkeys(c['evidence']+['../'+prefix+s for s in ['复验报告.md',*t['evidence']]]))
   totals[c['result']]+=1
  if all(x['result']in ['通过','不适用']for x in pg['checks']):closed.append(pg['route'])
 files[f]=data
assert found==set(fixed)and totals==Counter(通过=1509,未测=7,不适用=500),totals
print(totals,len(fixed))
if '--write'not in sys.argv:sys.exit()
save('复验结论.json',list(fixed.values()))
save('../复验后逐项结果.json',primary)
save('../复验后新增回归.json',reg)
for f,data in files.items():save(f,data)
d=read(site/'ledger-summary.json')
stats=dict(通过=18,失败=0,未测=7,不适用=4)
d.update(results={**totals,'失败':0},pages_accepted=len(closed),latest_report=prefix+'复验报告.md',latest_standard_results=stats,latest_standard_after_retest=stats,latest_standard_additional_failures=0,observed_bundle_after_login=bundle,latest_defect_retest=dict(ids=list(why),failure_points=6,build=bundle,origin='http://127.0.0.1:18530',result='通过',report=prefix+'复验报告.md',business_writes=dict(supplier_quotes=1)))
save(site/'ledger-summary.json',d)
images=sorted(Path('screenshots').glob('*.png'))
for f in images:
 with f.open('rb')as h:
  data=h.read(24)
  assert data[:4]==b'\x89PNG' and list(struct.unpack('>II',data[16:24])) in views
Path('截图索引.md').write_text(f'# 复验原图 · {len(images)} 张\n\n'+'\n'.join(f'- [{x.stem}]({x})' for x in images)+'\n')
rows=['|缺陷|页面与条款|实际结果|复验证据|','|---|---|---|---|']
for x in sorted(fixed.values(),key=lambda v:v['defect_id']):
 links=' '.join(f'[图{i+1}]({path})'for i,path in enumerate(x['evidence']))
 rows.append(f"|{x['defect_id']}|{x['page']} {x['id']}|{x['reason']}|{links}|")
Path('复验报告.md').write_text(Path('说明.md').read_text()+'\n'+'\n'.join(rows)+'\n')
def note(f,link):
 s=f.read_text()
 if not s.startswith('## 2026-12-18 UIQA533 三档复验完成'):
  f.write_text(f"""## 2026-12-18 UIQA533 三档复验完成

Q1207-134 至 Q1207-137 的 6 个失败条款已在 18530 复验通过。全站累计通过 1509、失败 0、不适用 500、未测 7，仍未完成全站验收。下方保留初验记录。[复验范围、结果与截图]({link}复验报告.md)

---

"""+s)
note(site/'统一缺陷清单.md',prefix)
for n in ['统一缺陷清单','结果矩阵','验收报告','逐项执行台账']:note(Path('../'+n+'.md'),'复验/')
for f in Path('..').rglob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  if not z.startswith('http'):assert(f.parent/z).exists(),(f,z)
