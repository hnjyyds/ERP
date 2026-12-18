from pathlib import Path
from collections import Counter
import os,json,re,struct,sys
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def save(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def shots(d):return sorted(set(re.findall(r'screenshots/[^"\s]+?png',json.dumps(d,ensure_ascii=False))))
site=Path('../../../UIQA-20261207')
prefix='../UIQA-20261218/round-531/复验/'
views=[[1440,900],[1280,720],[390,844]]
bundle='index-CFy18dfB.js'
sources=['口岸分页','待办','费用双页','事件复核','结算','空值校验']
groups=[read(n+'.json') for n in sources]
port,todos,fees,events,lock,tax=groups
for name,rows in zip(sources,groups):
 assert [i['view']for i in rows]==views
 for i in rows:
  assert i['build']==bundle and i.get('done'),(name,i['view'],i.get('error'),i['build'])
  for f in shots(i):
   assert list(struct.unpack('>II',Path(f).read_bytes()[16:24]))==i['view'],f
for x in port:
 assert len(x['turns'])==2
 for i,y in enumerate(x['turns']):
  def rows(k):return y[k]['tables'][i]['rows']
  assert rows('before')==rows('first')+rows('last')==rows('reset')
  assert len(set(rows('before')))==21 and len(rows('first'))==20
  assert ('CD-21' if i==0 else 'PORT-21')in rows('last')[0]
  assert y['pre']['left']==0 and y['pre']['cell']>=0 and 68<=y['pre']['row'][0]<y['pre']['row'][1]<=x['view'][1],y['pre']
  if x['view'][0]==390:assert rows('back')==rows('first')
for x in todos:
 assert '个人演示乙'in x['edit']['body'] and '当前负责人 · 系统管理员'in x['edit']['body']
 for n in ['history','found','reload']:
  assert '个人演示甲'in x[n]['body'] and '已完成'in x[n]['body'] and '个人演示乙'not in x[n]['body']
  assert not any(y in x[n]['actions']for y in ['完成','改派','取消'])
 assert '没有符合当前条件'in x['none']['body']
 assert '待办\n1'in x['home']['body'] and '个人演示甲'not in x['home']['body']
for x in fees:
 assert len(set(x['tabs']))==2 and len(x['results'])==2
 for y in x['results']:
  assert all(s in y['same']['body'] for s in ['SR-77JA3W','CNY 10.25','USD 1.01'])
  for key in ['summary','after']:
   m=y[key]
   assert m['build']==bundle and m['wide']<=x['view'][0]+1
   assert [a[0]for a in m['amounts']]==['CNY 10.25','USD 1.01'] and all(a[1]<=1 for a in m['amounts']),m['amounts']
   assert '11.26' not in m['body'] and 'not_requested'not in m['body']
   if y['path']=='/finance/overview':assert m['body'].count('未申请')==2
for x in events:
 assert len(x['events'])==2
 for item in x['events']:
  for key in ['detail','reload']:
   assert '样品已完成'in item[key]['body'] and 'sample_completed'not in item[key]['body']
for x in lock:
 for key in ['errorState','blur']:
  s=x[key]
  assert s['invalid']=='true' and not s['online'] and s['note']==x['filled']['note'] and '请选择出运单'in s['text']
 assert x['errorState']['active'] and not x['after']['tables'][0]['rows']
for x in tax:
 def amount(k):return next(i for i in x[k]['fields']if i[0]=='可退税金额')
 assert amount('after')[5] and not amount('blur')[5]
 for step in ['after','focus','blur','zero','negative']:
  assert amount(step)[3]=='true' and '请输入大于 0 的可退税金额' in x[step]['body']
  assert amount(step)[6]==amount('after')[6]
 assert amount('fixed')[3]=='false' and amount('fixed')[1]=='1.23' and amount('fixed')[6]!=amount('after')[6]
 assert '请输入大于 0 的可退税金额'not in x['fixed']['body'] and not x['recheck']['tables'][0]['rows']
print('三档复验核对完成',len(shots(groups)))
outbound=read('出库重试.json')
assert [x['view']for x in outbound]==views
for x in outbound:
 assert x['build']==bundle and x['filter']=='OP-9'
 assert '加载失败'in x['failed']['body'] and '没有匹配的结果'in x['recovered']['body']
assert read('结束状态.json')['build']==bundle
sources.append('出库重试')
groups.append(outbound)
assert len(shots(groups))==110
why={
 'Q1207-118':('报关、批次两表每页 20 条翻至末页，记录位于视口内，首列横向偏移为 0，合并行序与 50 条模式一致。',port),
 'Q1207-119':('原复现路径未选出运单时在本地拦截并聚焦，备注保留。有效来源的网络失败与重试成功由组件测试覆盖。',lock),
 'Q1207-120':('原单及两张汇总卡均分列 CNY 10.25 和 USD 1.01，刷新后保持。',fees),
 'Q1207-121':('样品事件改为样品已完成，经营总览两行付款状态均为未申请。',events),
 'Q1207-122':('只读打开演示乙改派弹窗，正确显示任务名和当前负责人，取消未改派。',todos),
 'Q1207-123':('已完成记录可以搜索演示甲，查乙无结果，刷新后可重新打开，首页待办仍为 1。',todos),
 'Q1207-124':('可退税金额留空被拦截且焦点正确，移焦、0、负数均保持错误，补填 1.23 后清除。',tax)}
primary=read('../逐项结果.json')
reg=read('../新增回归.json')
fixed={}
for row in primary+reg:
 if row['result']!='失败':continue
 code=row['defect_id']
 reason,proof=why[code]
 if code=='Q1207-121' and row['route']=='/finance/overview':proof=fees
 row.update(initial_result=row['result'],initial_reason=row['reason'],reason=reason,result='通过',retest_bundle=bundle)
 row['evidence']+=['复验/'+f for f in shots(proof)]
 fixed[(row['route'],row['id'])]=dict(page=row['page'],route=row['route'],id=row['id'],defect_id=code,result='通过',reason=reason,views=views,bundle=bundle,evidence=shots(proof))
assert len(fixed)==10 and set(why)=={i['defect_id']for i in fixed.values()}
assert Counter(r['result']for r in primary)==Counter(通过=21,未测=99)
totals=Counter();files={};found=set();closed=[]
for f in sorted(site.glob('B0*/matrix.json')):
 data=read(f)
 for pg in data:
  for c in pg['checks']:
   k=(pg['route'],c['id'])
   if k in fixed:
    t=fixed[k];found.add(k)
    assert c['defect_id']==t['defect_id'] and (c['result']=='失败' or c.get('defect_retest',{}).get('bundle')==bundle)
    c.update(result='通过',reason='2026-12-18 UIQA531 三档复验。'+t['reason'],defect_retest=dict(date='2026-12-18',bundle=bundle,result='通过',evidence='../'+prefix+'复验报告.md'))
    c['evidence']=list(dict.fromkeys(c['evidence']+['../'+prefix+s for s in ['复验报告.md',*t['evidence']]]))
   totals[c['result']]+=1
  if all(x['result']in ['通过','不适用']for x in pg['checks']):closed.append(pg['route'])
 files[f]=data
assert found==set(fixed)and totals==Counter(通过=1423,未测=99,不适用=494),totals
print(totals,len(fixed))
if '--write'not in sys.argv:sys.exit()
save('复验结论.json',list(fixed.values()))
save('../复验后逐项结果.json',primary)
save('../复验后新增回归.json',reg)
for f,data in files.items():save(f,data)
d=read(site/'ledger-summary.json')
stats=dict(通过=21,失败=0,未测=99,不适用=0)
d.update(results={**totals,'失败':0},pages_accepted=len(closed),latest_report=prefix+'复验报告.md',latest_standard_results=stats,latest_standard_after_retest=stats,latest_standard_additional_failures=0,observed_bundle_after_login=bundle,latest_defect_retest=dict(ids=list(why),failure_points=10,build=bundle,origin='http://127.0.0.1:18530',result='通过',report=prefix+'复验报告.md',business_writes=0))
save(site/'ledger-summary.json',d)
index=['# 复验截图 · 110 张','', '所有截图均来自最终隔离部署。']
for n,group in zip(sources,groups):
 index+=['',f'## {n}','']
 for x in group:
  index.append('**%s×%s** '%tuple(x['view'])+' · '.join(f'[{Path(f).stem}]({f})'for f in shots(x))+'\n')
Path('截图索引.md').write_text('\n'.join(index).strip()+'\n')
def note(f,link):
 s=f.read_text()
 if not s.startswith('## 2026-12-18 UIQA531 三档复验完成'):
  f.write_text(f"""## 2026-12-18 UIQA531 三档复验完成

Q1207-118 至 Q1207-124 的 10 个失败条款已在 18530 复验通过。全站累计通过 1423、失败 0、不适用 494、未测 99，仍未完成全站验收。下方保留初验记录。[复验范围、结果与截图]({link}复验报告.md)

---

"""+s)
note(site/'统一缺陷清单.md',prefix)
for n in ['统一缺陷清单','结果矩阵','验收报告','逐项执行台账']:note(Path('../'+n+'.md'),'复验/')
for f in Path('..').rglob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  if not z.startswith('http'):assert(f.parent/z).exists(),(f,z)
