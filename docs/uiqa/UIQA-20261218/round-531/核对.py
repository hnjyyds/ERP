from pathlib import Path
from collections import Counter
from datetime import datetime
import json,os,re,sys,struct
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def save(f,data):Path(f).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
cache={}
def g(n):
 if n not in cache:cache[n]=read(n+'.json')
 return cache[n]
def shots(x):return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+?\.png',json.dumps(x,ensure_ascii=False))))
def k(x):return x['route'],x['id']
def grouped(n,r):return [x for x in g(n)if x.get('done') and x.get('build')==build and x['route']==r]
def three(n,r):
 z=grouped(n,r)
 assert [x['view']for x in z]==views,(n,r,len(z))
 return z
views=[[1440,900],[1280,720],[390,844]]
build='index-C7Yo8kCm.js'
root=Path('../../UIQA-20261207')
prefix='../UIQA-20261218/round-531/'
checks=g('覆盖矩阵')
assert len(checks)==len(set(map(k,checks)))==120
assert set(map(k,checks))=={k(t)for t in g('../round-530/复验后逐项结果')if t['result']=='未测'}
assert g('范围')['build']==build and len(g('范围')['menus'])==37
assert all(x['build']==build and x['menuCount']==37 for x in g('结束状态'))
assert all(x['done'] and x['full']['width']<=x['view'][0]+1 for x in g('初始状态'))
port='/finance/port-data'
batches=g('口岸建档')
assert len(batches)==21
for i,x in enumerate(batches):
 assert x['done'] and x['before']==i and x['rows']==x['reload'] and all(len(t)==i+1 for t in x['rows'])
 assert any(x['row'] in t and x['values']['报关回单号'] in t and x['values']['报关金额']in t for t in x['reload'][0])
 assert any(x['batch'] in t and '已导入'in t for t in x['reload'][1])
 assert x['batch'] in str(x['formAfter']['feedback'])
first=batches[0]
assert first['filled']['fields']==first['failure']['fields'] and not first['failure']['busy'] and first['saving']['busy'] and '网络连接异常'in str(first['failure']['feedback'])
pages=three('口岸分页',port)
for x in pages:
 for y in x['turns']:
  i=y['index']
  def rows(state):return y[state]['tables'][i]['rows']
  assert rows('before')==rows('first')+rows('last')==rows('reset') and len(set(rows('before')))==21 and len(rows('first'))==20
  assert y['pre']['row'][1]<0
  if x['view'][0]==390:assert rows('back')==rows('first')
links=three('口岸双页',port)
for r in links:
 assert len(set(r['tabs']))==2
 for x in r['cases']:
  assert x['left']['found']==x['right']['found'] and len(x['left']['found'])==1 and x['id']in x['left']['path'] and x['ref']in x['right']['path']
  assert '未匹配'in str(x['right']['found']) and '已导入'in str(x['batch']['found'])
  assert abs((datetime.fromisoformat(x['left']['at'])-datetime.fromisoformat(x['right']['at'])).total_seconds())<3
sw=three('口岸切换',port)
for x in sw:
 assert all(y['state']['inputs']==x['init']['inputs'] and len(y['info']['tables'][0]['rows'])==1 for y in x['observations'])
 assert not any(x['newForm']['inputs'][:-1]) and not x['newForm']['buttons'] and x['newForm']['scroll']==0
for x in three('零日志','/system/audit-logs'):
 assert [i['rows'] for i in x['live']]==[0,50] and all(i['build']==build for i in x['live'])
 assert all('系统会自动记录'in x[s]['body']for s in ['blank','restored','retried','refresh'])
 assert '没有匹配的结果'in x['noMatch']['body'] and '加载失败'in x['errorState']['body']
for x in g('提交中断'):
 assert x['held']==1 and not x['before']['online'] and not x['pending']['online'] and not x['after']['online'] and '网络连接异常'in str(x['after']['feedback']) and not x['recheck']['tables'][0]['rows']
 if x['route']!='/finance/settlement':
  assert x['pending']['buttons'][-1][1] and not x['after']['buttons'][-1][1]
  assert [i[:2]for i in x['before']['fields']]==[i[:2]for i in x['after']['fields']]
for x in three('结算重开','/finance/settlement'):
 assert x['held']==1 and x['before']['fields'][-1][1].startswith('UIQA531') and not x['pending']['fields'] and not x['after']['fields'] and not x['reopened']['fields'][-1][1]
for x in three('空值校验','/finance/tax'):
 def tax(stage):return next(t for t in x[stage]['fields'] if t[0]=='可退税金额')
 assert tax('after')[1:6]==['',False,None,'',False] and not x['blur']['feedback'] and tax('fixed')[1]=='1.23'
dept=g('部门资料')
assert dept['error']['values']==dept['draft']['values'] and dept['pending']['buttons'][-1][1] and '部门已创建'in dept['receipt']['body']
assert [x['view']for x in dept['checks']]==views and all(x['open']['values'][0]==dept['token']and '一级部门 · 0 人'in x['list']['body'] and '用户\n1'in x['list']['body'] for x in dept['checks'])
fu=g('跟单')[0]
assert fu['draft']['contract']==fu['err']['contract']==fu['feedback']['contract']==fu['id'] and fu['pending']['buttons'][2][2] and '审批通过后'in str(fu['feedback']['feedback'])
assert all(x['done']for x in g('样本')+g('个人待办样本')+g('打样金额'))
assert all('暂无数据'in r['candidates'] for r in g('审批前提'))
assert '待办已完成'in g('个人待办终态')['saved']
for x in three('待办回查','/workspace/todos'):
 assert '没有符合当前条件的待办'in x['first']['body'] and 'UIQA531 个人演示乙'in x['second']['body'] and '已完成' not in x['status']
for x in three('待办核验','/workspace/todos'):
 assert len(x['items'])==2 and x['items'][0]['open']['body']==x['items'][1]['open']['body'] and '个人演示'not in x['items'][0]['open']['body']
money=three('费用双页','/sample/requests')
for x in money:
 assert len(set(x['tabs']))==2 and len(x['results'])==2
 for y in x['results']:
  assert all('样品费用\n11.26'in y[s]['body'] for s in ('summary','after'))
  assert all(a in y['same']['body']for a in ['SR-77JA3W','CNY 10.25','USD 1.01','未申请'])
  if y['path']=='/finance/overview':assert y['after']['body'].count('not_requested')==2
ev=three('事件复核','/sample/records')
assert all('sample_completed'in i['reload']['body']for x in ev for i in x['events'])
print('核对覆盖矩阵、浏览器证据及回执完成')
