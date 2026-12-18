from pathlib import Path
from collections import Counter
import os,json,re,struct,sys
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def save(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def shots(d):return sorted(set(re.findall(r'screenshots/[^"\s]+?png',json.dumps(d,ensure_ascii=False))))
site=Path('../../../UIQA-20261207')
prefix='../UIQA-20261218/round-532/复验/'
views=[[1440,900],[1280,720],[390,844]]
bundle='index-cY6eVB3v.js'
def get(name):return read(name+'.json')
def tri(name):
 a=get(name)
 assert [x['view']for x in a]==views and all(x['done'] and x['build']==bundle for x in a)
 return a
pages=get('单据分页')
assert len(pages)==15
for t in pages+tri('口岸回归'):
 assert t['done'] and t['build']==bundle
 for u in t['turns']:
  a,b,c,d=[u[s]['tables'][u['index']]['rows']for s in ('before','first','last','reset')]
  assert a==b+c==d and len(b)==20 and 1<=len(c)<=2
  lo,hi=u['pre']['row'];assert 80<=lo<hi<=t['view'][1]
for t in tri('入仓校验'):
 assert t['after']['z']['focus']
 for n in ['after','blur']:
  z=t[n]['z'];assert z['aria']=='true'and '请填写经办人'in z['label']and z['border']=='rgb(196, 61, 75)'
 assert t['fixed']['z']['aria']=='false' and not t['fixed']['z']['invalid']
for t in tri('出货切换'):
 assert 'EC-WMTPCX'in t['step1']['text'] and not t['step1']['fields'][5][5] and not t['cleared']['fields'][5][5]
for t in tri('双行切换'):
 fields=lambda s:{x[0]:x[5]for x in t[s]['fields']}
 assert fields('initial')['问题描述'] and fields('second')['关联商品']=='UIQA530-P-02'
 assert not fields('second')['问题描述'] and not fields('reset')['问题描述']
for t in tri('凭证错误'):assert '查验凭证目前仅支持图片'in t['after']['text']
for t in tri('整改校验'):assert t['marker']==['true','整改凭证目前仅支持图片']
for t in tri('出库受限'):assert not t['msg'] and not t['tip'] and 'XP-OUT-5SYNN6'in t['detail']['body']
u=get('默认头像')
assert len(u['checks'])==3 and all('2026-12-18 20:39'in x['record']['body'] and 'qa532preset'in x['record']['body'] for x in u['checks'])
ec=get('出口复验');io=get('入库复验')
assert len(ec['checks'])==len(io['checks'])==3
for x in ec['checks']:
 assert '已审批 / 未回签'in x['reload']['body']and '权限'not in str([x['m1'],x['m2'],x['m3'],x['m4']])
assert '已审批出口合同 EC-BGU6DN'in ec['checks'][0]['m3']
assert '已正式入库'in io['message'][0] and not io['tip']
for x in io['checks']:assert '已审批'in x['line']and not x['hint']and '13 pcs'in x['detail']['body']
assert '15 项权限'in get('角色终态')['info']['body']
why={
125:('创建 qa532preset，保留预设头像和停用状态，刷新并重新选中该账号。',u),
126:('从 50 条切换到 20 条再翻到第 2 页，末行上缘在 128 至 143 像素之间。还原后 21 行顺序一致。',pages),
127:('12:39 UTC 建档的账号显示上海时间 20:39。原 qa532review 回读也从 10:37 改为 18:37。',[u,get('已恢复')]),
128:('受限审批人审批 EC-BGU6DN，只有已审批成功提示。刷新后仍为已审批。',ec),
129:('选择客户 01 合同，填数量 1，改选客户 02 合同再清空，数量均清空。',tri('出货切换')),
130:('选择 TXT，文件控件附近显示只支持图片的错误提示。移焦后提示与试填内容保留。',None),
131:('留空经办人，聚焦与移焦后都有红框、就地提示与 aria-invalid，补填后清除。',tri('入仓校验')),
132:('撤去模拟角色两项计划查看权。由审批通知打开 XP-IN-ZMW57P，审批成功，回查有 13 件入库流水。已恢复角色。',[get('受限权限'),io,get('角色终态')]),
133:('同一查验内从商品 01 切换到 02 再切回，第一行试填描述不再沿用。未保存试填内容。',tri('双行切换'))}
why={'Q1207-'+str(i):v for i,v in why.items()}
primary=read('../逐项结果.json')
reg=read('../新增回归.json')
fixed={}
for row in primary+reg:
 if row['result']!='失败':continue
 code=row['defect_id']
 reason,proof=why[code]
 if code=='Q1207-130':proof=tri('凭证错误'if row['route']=='/quality/tasks' else '整改校验')
 if code=='Q1207-126':
  proof=[a for a in pages if a['route']==row['route']]
  assert [a['view'] for a in proof]==views
 row.update(initial_result=row['result'],initial_reason=row['reason'],reason=reason,result='通过',retest_bundle=bundle)
 row['evidence']+=['复验/'+f for f in shots(proof)]
 fixed[(row['route'],row['id'])]=dict(page=row['page'],route=row['route'],id=row['id'],defect_id=code,result='通过',reason=reason,views=views,bundle=bundle,evidence=shots(proof))
assert len(fixed)==15 and set(why)=={i['defect_id']for i in fixed.values()}
assert Counter(r['result']for r in primary)==Counter(通过=68,未测=29,不适用=2)
totals=Counter();files={};found=set();closed=[]
for f in sorted(site.glob('B0*/matrix.json')):
 data=read(f)
 for pg in data:
  for c in pg['checks']:
   k=(pg['route'],c['id'])
   if k in fixed:
    t=fixed[k];found.add(k)
    assert c['defect_id']==t['defect_id'] and (c['result']=='失败' or c.get('defect_retest',{}).get('bundle')==bundle)
    c.update(result='通过',reason='2026-12-18 UIQA532 三档复验。'+t['reason'],defect_retest=dict(date='2026-12-18',bundle=bundle,result='通过',evidence='../'+prefix+'复验报告.md'))
    c['evidence']=list(dict.fromkeys(c['evidence']+['../'+prefix+s for s in ['复验报告.md',*t['evidence']]]))
   totals[c['result']]+=1
  if all(x['result']in ['通过','不适用']for x in pg['checks']):closed.append(pg['route'])
 files[f]=data
assert found==set(fixed)and totals==Counter(通过=1491,未测=29,不适用=496),totals
print(totals,len(fixed))
if '--write'not in sys.argv:sys.exit()
save('复验结论.json',list(fixed.values()))
save('../复验后逐项结果.json',primary)
save('../复验后新增回归.json',reg)
for f,data in files.items():save(f,data)
d=read(site/'ledger-summary.json')
stats=dict(通过=68,失败=0,未测=29,不适用=2)
d.update(results={**totals,'失败':0},pages_accepted=len(closed),latest_report=prefix+'复验报告.md',latest_standard_results=stats,latest_standard_after_retest=stats,latest_standard_additional_failures=0,observed_bundle_after_login=bundle,latest_defect_retest=dict(ids=list(why),failure_points=15,build=bundle,origin='http://127.0.0.1:18530',result='通过',report=prefix+'复验报告.md',business_writes=dict(disabled_user=1,export_contract_approved=1,qc_completed=2,inbound_approved=1,role_restored=True)))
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
 if not s.startswith('## 2026-12-18 UIQA532 三档复验完成'):
  f.write_text(f"""## 2026-12-18 UIQA532 三档复验完成

Q1207-125 至 Q1207-133 的 15 个失败条款已在 18530 复验通过。全站累计通过 1491、失败 0、不适用 496、未测 29，仍未完成全站验收。下方保留初验记录。[复验范围、结果与截图]({link}复验报告.md)

---

"""+s)
note(site/'统一缺陷清单.md',prefix)
for n in ['统一缺陷清单','结果矩阵','验收报告','逐项执行台账']:note(Path('../'+n+'.md'),'复验/')
for f in Path('..').rglob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  if not z.startswith('http'):assert(f.parent/z).exists(),(f,z)
