from pathlib import Path
import sys
exec(Path('双页核对.py').read_text())
root=Path('../../UIQA-20261207')
prefix='../UIQA-20261218/round-530/'
prior=load('../round-529/复验后逐项结果')
assert len(targets)==171
def key(x):return x['route'],x['id']
assert set(map(key,targets))=={key(i) for i in prior if i['result']=='未测'}
def links(s):return ' · '.join(f'[图{i+1}]({file})'for i,file in enumerate(s))
def same(n,r):return [x for x in load(n)if x['route']==r and x.get('done') and x['build']==build]
entry=load('入口')
assert len(entry['menus'])==37 and len(entry['other'])==5 and entry['build']==build
final='index-C7Yo8kCm.js'
def proof(n):return ['复验/'+s for s in shots(n)]
initial=load('登录核对')
after=load('复验/登录核对')
latest=load('复验/最终登录')
restart=load('复验/重启回读')
retry=load('复验/空态回归')
visible=load('复验/提示可见')
assert len(initial)==len(after)==len(latest)==3 and len(retry)==6 and len(visible)==3
for old,new,last,v in zip(initial,after,latest,views):
 assert old['home']['view']==new['home']['view']==last['home']['view']==v
 assert old['home']['menus']==[] and '暂无访问权限' in old['home']['body']
 for x in [new,last]:
  assert len(set(x['home']['menus']))==37 and x['home']['heading']=='工作台' and '管理部 · 超级管理员' in x['settings']['role']
  assert x['product']['url']=='http://127.0.0.1:18530/masterdata/products'
 assert last['home']['build']==final
assert len(restart)==9 and all(len(set(x['menu']))==37 and x['done'] and x['build']==final for x in restart)
assert all('超级管理员'in x['role'] if x['route']=='/' else (x['code'] in x['after']['body'] and x['ref'] in x['after']['body'] and '草稿'in x['after']['body'])for x in restart)
assert all(x['details']['center'] and '分配给你' in x['details']['label']for x in visible)
for x in retry:
 assert x['build']==final and '没有匹配的结果'in x['noMatch']['body'] and '清空筛选'in x['noMatch']['body'] and '加载失败'in x['offline']['body'] and '加载失败'not in x['end']['body']
 if x['route']=='/quality/tasks':assert all('暂无分配给你的 QC 任务'in x[k]['body']for k in ['initial','restored','end'])
 else:assert x['initial']['tables'][0]['rows']==x['end']['tables'][0]['rows'] and x['end']['tables'][0]['rows']
assert load('复验/结束状态')['menuCount']==37
save('复验/复验结论',[dict(defect_id='Q1207-117',result='通过',origin='http://127.0.0.1:18530',views=views,build=final,role='超级管理员',menus=37,observed='原会话从 0 个菜单恢复，三档能进入工作台和商品页。再次重启后菜单、角色与已保存的合同草稿均保持。',evidence=shots([after,latest,restart]))])
product=load('商品导入')
assert '新增 21 ｜ 更新 0 ｜ 失败 0' in product['feedback']
ids=[s.split()[0]for s in product['reload']['rows']]
assert ids==load('商品首页')+load('商品次页') and len(load('商品首页'))==20 and set(ids)=={f'UIQA530-P-{i:02}'for i in range(1,22)}
parties=load('往来建档');contracts=load('合同建档')
assert len({x['code'] for x in parties+contracts if x['done']})==126-21
data=['# UIQA530 · 18530 测试数据变更','', '仅向独立账套提交。21 个商品、客户/供应商/货代各 21 条，共 84 条基础资料。新增 21 张出口合同草稿和 21 张采购合同草稿，共计 126 条。所有记录保留。无删除、业务审批、出入库、通知发送、收付款、结算、QC 启动或权限编辑。', '', '商品 CSV 通过文件选择器导入，选择文件后页面直接处理，回执为新增 21、更新 0、失败 0。刷新后逐一核对编号，切换每页 20 条，首尾两页合并与原 21 行顺序一致。', '', '[导入前](screenshots/product-empty-import.png) · [回执](screenshots/product-preview.png) · [刷新](screenshots/products-reload.png) · [第 1 页](screenshots/products-first.png) · [第 2 页](screenshots/products-second.png) · [商品编号与行](商品导入.json)','', '|类型|标识|系统编号|保存结果|','|---|---|---|---|']
for name,t in [('客户','customers'),('供应商','suppliers'),('合作伙伴','partners')]:
 persisted=load(name+'回读')['persisted']
 batch=[x for x in parties if x['route']=='/masterdata/'+t]
 assert len(persisted)==len(batch)==21
 for i,x in enumerate(batch):
  assert x['before']==i and len(x['after'])==i+1 and sum(y.startswith(x['code']+' ')for y in persisted)==1
  data.append(f"|{name}|{x['code']}|{x['code']}|[保存]({x['saved']})|")
for side,route in [('销售','/sales/contracts'),('采购','/purchase/contracts')]:
 persisted=load(side+'合同回读')['records']
 batch=[x for x in contracts if x['route']==route]
 assert len(batch)==len(persisted)==21
 for i,x in enumerate(batch):
  assert x['before']==i and x['after']==i+1 and any(y[0]==x['code']and '草稿'in y[1] and x['amount']in y[1] for y in persisted)
  data.append(f"|{side}合同草稿|{x['token']}|{x['code']}|[CNY {x['amount']}]({x['saved']})|")
data+=['','[往来表单与回执](往来建档.json) · [合同表单与回执](合同建档.json) · [采购回读](采购合同回读.json) · [出口回读](销售合同回读.json) · [重启后抽查](复验/重启回读.json)','', '客户选择器选中后显示中文名。首张草稿首次核对时按编号查显示文本，未满足检查条件，未点击保存。核实实际回填的名称和合计后重新操作，没有重复生成。原样本文件中的其他上下游节点仍是参考值。']
Path('业务数据变更清单.md').write_text('\n'.join(data)+'\n')

allrows=[]
for t in targets:
 r=t['route']
 if t['id']=='F01':
  allrows.append(next(i for i in results if key(t)==key(i)));continue
 if t['id']=='A05':
  x=same('加载恢复',r)[0]
  sr=same('检索空态',r)
  if r in ['/warehouse/stocktakes','/workspace/todos']:sr=same('核对范围',r)
  recover=[x]
  obs='已有数据页，隔离当前标签页网络后重入、恢复并重试。'
  scope='1440×900'
  if r=='/finance/payments':
   recover=same('付款失败',r)
   assert len(recover)==3 and all('加载失败'in i['persistent']['body'] and '加载失败'not in i['after']['body'] for i in recover)
   obs='菜单重入保留缓存。隔离网络后提交发票搜索，恢复网络并重试。';scope='三档重试，桌面核对搜索'
  elif r=='/warehouse/inbound-orders':
   recover=same('双重重试',r)
   assert len(recover)==3 and all([i[k]['body'].count('加载失败')for k in ['failed','restored','second']]==[2,1,0] for i in recover)
   obs='入仓两个区域分别重试，失败数由 2 降到 1 再归零。';scope='三档重试，桌面核对搜索'
  else:assert x['retry']==1 and '加载失败'in x['failed']['body']and '加载失败'not in x['restored']['body']
  ok=all('reset'in y and 'empty'in y for y in sr)and bool(sr)
  if len(sr)==3:scope='桌面重试，三档检索'
  blank=same('空白状态',r)
  assert [x['view']for x in blank]==views
  for z in blank:
   assert z['dom']['wide']<=z['view'][0]+1 and z['dom']['page']==r and not any(z['initial']['tables'][j]['rows']for j in range(len(z['initial']['tables'])))
   assert '加载失败' not in z['dom']['status'] and '暂无访问权限' not in z['dom']['status']
  if ok:assert all('没有' in y['empty']['body'] and '清'in y['empty']['body'] for y in sr)
  labels=blank[0]['dom']['sections']
  note=('未建档时显示“'+labels[0].replace('\n',' ').strip()+'”。')if labels else '无记录时显示'+blank[0]['dom']['status'].splitlines()[-1]+'。'
  if r=='/finance':note='空账套摘要为零，保留财务功能入口。'
  if r=='/':note='待办、日程、消息和公告均有各自的空提示。'
  ev=shots([blank,x['normalShot'],recover,sr])
  if r in ['/quality/tasks','/system/audit-logs']:
   ev+=proof([u for u in retry if u['route']==r])
   if r=='/quality/tasks':
    ev+=proof(visible)
    note='复验时未分派列表说明任务来源。筛选无结果可清空，读取失败重试后回到未分派提示。'
   else:note='改前首次录入提示不适合自动审计。修复后的三档检索、清空、断网和恢复正常。建档已经生成审计记录，新版零日志说明仅组件测试通过，保留未测。'
  t.update(result='未测'if r=='/system/audit-logs'else'通过',scope='18530 三档首次进入，8080 '+scope,observed=obs+('查询不存在关键词后清空。' if ok else '未见独立关键词搜索。')+'对照独立账套建档前页面。',reason=note+'加载失败可重试恢复。',evidence=ev)
 else:t.update(result='未测',scope='尚未重测',observed='本轮尚未执行该业务操作。',reason='上轮缺口仍待复核。'+t['last_observation'],evidence=[])
 allrows.append(t)
assert len(allrows)==len(set(map(key,allrows)))==171
save('逐项结果',allrows)
save('复验后逐项结果',allrows)
s=['# UIQA530 · 逐项进度','', '本轮开始时 171 项。按同一业务对象双标签对照的口径验收 F01。A05 已取证 30 项，29 项通过，1 项待新版零记录复核。[隔离环境复验](复验/复验报告.md)。其余条款保留此前缺口，没有把离线样本当成实际业务结果。','', '|页面|条款|操作范围|动作与证据边界|实际结论或缺口|结果|证据|','|---|---|---|---|---|---|---|']
for x in allrows:s.append(f"|{x['page']} `{x['route']}`|{x['id']}|{x['scope']}|{x['observed']}|{x['reason']}|{x['result']}|{links(x['evidence']) or '待取证'}|")
Path('逐项执行台账.md').write_text('\n'.join(s)+'\n')
Path('未测项.md').write_text('# UIQA530 · 未测 120 项\n'+'\n'.join(s[1:6]+[v for v in s[6:]if '|未测|'in v])+'\n')
current={key(i):i for i in allrows if i['evidence']}
totals=Counter();files={};found=set();complete=[]
for f in root.glob('B0*/matrix.json'):
 d=json.loads(f.read_text())
 for pg in d:
  for c in pg['checks']:
   k=(pg['route'],c['id'])
   if k in current:
    found.add(k)
    assert c['result']=='未测'or c['reason'].startswith('2026-12-18 UIQA530。')
    t=current[k]
    refs=['../'+prefix+p for p in [('双页对照.md'if t['id']=='F01'else'逐项执行台账.md'),*t['evidence']]]
    assert all((f.parent/v).is_file()for v in refs)
    c.update(result=t['result'],reason='2026-12-18 UIQA530。'+t['observed']+t['reason'],evidence=list(dict.fromkeys(c['evidence']+refs)))
   totals[c['result']]+=1
  if all(c['result']in ['通过','不适用']for c in pg['checks']):complete.append(pg['route'])
 files[f]=d
assert totals==Counter(通过=1402,不适用=494,未测=120) and found==set(current)
print(totals,len(current),complete)
if '--write' in sys.argv:
 for f,d in files.items():f.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
 f=root/'ledger-summary.json'
 d=json.loads(f.read_text())
 stats=dict(通过=51,未测=120,失败=0,不适用=0)
 d.update(date='2026-12-18',results={**totals,'失败':0},status='in_progress',pages_accepted=len(complete),active_batch='B01 至 B03 · UIQA530',observed_bundle_after_login=build,latest_standard_targets=171,latest_standard_concluded=51,latest_standard_unmeasured=120,latest_standard_results=stats,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=0,latest_first_time_concluded=51,latest_first_time_results=stats,latest_primary_targets=171,latest_supplemental_regressions=0,latest_reopened=0,latest_business_changes=prefix+'业务数据变更清单.md',latest_business_writes=dict(count=126,masterdata=84,contract_drafts=42,origin='http://127.0.0.1:18530'),latest_standard_after_retest=stats,initial_standard_results=dict(通过=22,未测=149,失败=0,不适用=0),latest_report=prefix+'复验/复验报告.md',browser_blocker=None,latest_defect_retest=dict(ids=['Q1207-117'],failure_points=1,build=final,origin='http://127.0.0.1:18530',result='通过',report=prefix+'复验/复验报告.md',business_writes=0))
 f.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
