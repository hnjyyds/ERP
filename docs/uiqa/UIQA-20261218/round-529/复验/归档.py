import json, re, struct, os, sys
from collections import Counter
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def save(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def shots(x):return sorted(set(re.findall(r'screenshots/[^"]+?png',json.dumps(x,ensure_ascii=False))))
site=Path('../../../UIQA-20261207')
prefix='../UIQA-20261218/round-529/复验/'
views=[[1440,900],[1280,720],[390,844]]
bundle='index-OHpWpsQ6.js'
assert read('结束状态.json')['build']==bundle
msg,qc,retry=[read(f+'.json')for f in ('消息定位','QC往返','读取重试')]
assert [r['view']for r in msg]==[r['view']for r in retry]==views
assert len(shots([msg,qc,retry]))==99
for x in msg+qc+retry:
 assert x['build']==bundle and x['done']
 for f in shots(x):
  assert list(struct.unpack('>II',Path(f).read_bytes()[16:24]))==x['view']
for x in msg:
 assert x['unread']==x['endUnread']=='76'
 assert [z['id']for z in x['items']]==['PR-GZN8H6','PR-ZAWWF6','FPR-G7WTAX','QA261112-RB01']
 assert len({z['landing']['route'] for z in x['items']})==4
 for z in x['items']:
  assert z['id'] in z['message'] and z['id'] in z['landing']['body']
  if not z['invoice']:continue
  v=z['landing']
  assert v['route']==z['reload']['route'] and v['body']==z['reload']['body']
  assert '/requests/'in v['route'] and all(t in v['body'] for t in [z['invoice'],'已审批','演示财务主管','系统管理员','USD 20.00'if z['id'].startswith('F')else 'RMB 60.00'])
  rows=z['linked']['tables'][0]['rows']
  assert len(rows)==1 and z['invoice'] in rows[0] and z['invoice']in z['linked']['route']
  assert z['layout']['w']==x['view'][0] and z['hit']['ok'] and all(i[1]<=1 for i in z['layout']['cells'])
  a=z['alignment']
  if x['view'][0]>390:assert a['title'][4]==a['action'][4]
  else:assert z['hit']['rect'][2:]==[328,44]
for r in retry:
 assert len(r['cases'])==2
 for x in r['cases']:
  assert '无法读取这张申请'in x['failure']['body'] and x['code']not in x['failure']['body']
  assert x['code']in x['restored']['body'] and x['back']['route']==('/finance/fees'if x['code'].startswith('F')else '/finance/payments')
initial=read('../新增回归.json')
assert len(initial)==3
for t in initial:
 r=t['route']
 if r.startswith('/quality'):
  evidence=[x for x in qc if x['route']==r]
  assert [x['view']for x in evidence]==views
  for x in evidence:
   s=x['steps']
   assert [len(v['heading'])for v in s]==[5,5,0,0,5]
   assert '已逾期\n1'in s[0]['data']['body']
   assert all('已逾期\n0'in v['data']['body'] and v['data']['route']==r+'?q=QC-8TXV57' for v in [s[1],s[-1]])
   assert all(all(y in v['data']['body']for y in ['当前任务 · QC-8TXV57','已完成 / 查验结果：通过','QC-YWXN9M'])for v in s[2:4])
  reason='查询已完成 QC-8TXV57 后逾期 0，详情与刷新不显示列表统计，保留本单状态和最新任务提示。返回原筛选仍为 0。'
 else:
  assert r=='/workspace/notifications'
  evidence=[msg,retry]
  reason='两笔货款和一笔费用申请从已读消息按编号进入正确详情，刷新和发票检索均对应。临时阻断读取再恢复，重试返回同一申请。'
 t.update(initial_reason=t['reason'],initial_result=t['result'],result='通过',reason=reason,bundle=bundle,views=views,initial_evidence=t['evidence'],evidence=shots(evidence))
bykey={(x['route'],x['id']):x for x in initial}
totals=Counter();files={};seen=set()
for f in site.glob('B0*/matrix.json'):
 pages=read(f)
 for pg in pages:
  for c in pg['checks']:
   k=pg['route'],c['id']
   if k in bykey:
    t=bykey[k];seen.add(k)
    assert c['defect_id']==t['defect_id'] and (c['result']=='失败'or c.get('defect_retest',{}).get('bundle')==bundle)
    c.update(result='通过',reason='2026-12-18 UIQA529 三档复验。'+t['reason'],defect_retest=dict(date='2026-12-18',bundle=bundle,result='通过',evidence='../'+prefix+'复验报告.md'))
    c['evidence']=list(dict.fromkeys(c['evidence']+['../'+prefix+s for s in ['复验报告.md',*t['evidence']]]))
   totals[c['result']]+=1
 files[f]=pages
assert totals==Counter(通过=1351,未测=171,不适用=494) and seen==set(bykey)
print(totals)
if '--write'not in sys.argv:sys.exit()
save('复验结论.json',initial)
save('../复验后逐项结果.json',read('../逐项结果.json'))
save('../复验后新增回归.json',initial)
for f,data in files.items():save(f,data)
summary=read(site/'ledger-summary.json')
summary.update(results={**totals,'失败':0},latest_standard_additional_failures=0,latest_standard_after_retest=summary['latest_standard_results'],latest_report=prefix+'复验报告.md',observed_bundle_after_login=bundle,latest_defect_retest=dict(ids=['Q1207-115','Q1207-116'],failure_points=3,build=bundle,result='通过',report=prefix+'复验报告.md',business_writes=0))
save(site/'ledger-summary.json',summary)
index='# UIQA529 · 99 张最终复验截图\n'
for v in views:
 index+=f'\n## {v[0]} × {v[1]}\n'
 for label,rows in [('财务申请',msg),('读取重试',retry),('QC 往返',qc)]:
  index+='\n**'+label+'**\n\n'+' · '.join(f'[{Path(f).stem}]({f})' for f in shots([x for x in rows if x['view']==v]))+'\n'
Path('截图索引.md').write_text(index)
def prepend(f,ref):
 orig=f.read_text()
 if not orig.startswith('## 2026-12-18 UIQA529 修复完成'):
  f.write_text(f"""## 2026-12-18 UIQA529 修复完成

Q1207-115 和 Q1207-116 对应 3 个失败点已在 8080 完成三档复验并通过。全站通过 1351、失败 0、不适用 494、未测 171。下方保留初验记录。[复验报告与截图]({ref}复验报告.md)

---

"""+orig)
prepend(site/'统一缺陷清单.md',prefix)
for n in ['验收报告','统一缺陷清单','逐项执行台账','结果矩阵']:prepend(Path('../'+n+'.md'),'复验/')
for f in Path('..').rglob('*.md'):
 for t in re.findall(r'\]\(([^)]+)\)',f.read_text()):assert (f.parent/t).exists(),(f,t)
