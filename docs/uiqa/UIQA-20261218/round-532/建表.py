from pathlib import Path
import json,collections
def read(f):return json.loads(Path(f).read_text())
def write(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
site=Path('../../UIQA-20261207')
prior=Path('../round-531')
prev={(x['route'],x['id']):x for x in read(prior/'复验后逐项结果.json') if x['result']=='未测'}
rows=[]
for f in sorted(site.glob('B0*/matrix.json')):
 for page in read(f):
  for c in page['checks']:
   if c['result']!='未测':continue
   key=page['route'],c['id']
   assert key in prev
   rows.append(dict(batch=f.parent.name,route=key[0],page=page['page'],id=key[1],action=c['action'],expected=c['expected'],last_observation=prev[key]['reason']))
assert len(rows)==len(set((x['route'],x['id']) for x in rows))==len(prev)==99
write('覆盖矩阵.json',rows)
def group(x):
 c=x['id']
 if c=='A05':return '未建档与失败恢复'
 if c=='F04':return '异常记录'
 if c=='F01':return '跨入口对照'
 if c in ['C06','C08','A06']:return '分页与状态'
 if c.startswith('E'):return '文件与凭证'
 if c in ['D08','D09','F05']:return '保存、失败恢复及业务结果'
 return '控件与表单'
targets={
 '未建档与失败恢复':'同一路由对照有数据、未建档、无匹配、加载失败。缺空白环境时保留未测，不清空现有数据。',
 '异常记录':'按编号对照同一异常的列表、详情或汇总。仅使用已存在的异常，不制造异常账务。',
 '跨入口对照':'按用户新要求，在同一空间保留两个真实标签页，按业务编号对照两个页面的状态、人员和日期等共有字段。',
 '分页与状态':'在每页最小条数下核验第二页、末行、排序及还原；状态检查需两种可实际打开的对象或终态。',
 '文件与凭证':'使用真实可编辑入口及无害文件。检查原图和下载，凭证不足时不以打印代替。',
 '保存、失败恢复及业务结果':'先区分普通测试资料与产生业务影响的动作。按授权核对提交中、断网、恢复、刷新回读和详情。',
 '控件与表单':'检查原生日期面板、关联回填清空、校验、关闭重开、多段滚动和非零费用。'}
counts=collections.Counter(map(group,rows))
md='''# UIQA532 · 执行前覆盖矩阵

2026-12-18，127.0.0.1:18530（隔离写入），localhost:8080（只读），ego-lite「新裴贸易 三批验收续检」。上轮构建 `index-CFy18dfB.js`。视口计划为 1440×900、1280×720、390×844。保留原有保存和上传测试数据授权。本轮仅在 18530 授权创建测试审批人、分配角色、模拟审批、QC、出入库及财务。未授权开启 MCP 或删除。

总表与上轮复验后结果按路由、条款编号交叉核对。共 99 项，按路由去重后见下表。以下为执行基线，登录后需以实际菜单和页面状态为准。历史证据不计作本轮结论。

|范围|条数|取证条件|
|---|---:|---|
'''
for name,n in counts.most_common():md+=f'|{name}|{n}|{targets[name]}|\n'
md+='\n|页面|路径|待验收条款|条数|\n|---|---|---|---:|\n'
for r in dict.fromkeys(x['route']for x in rows):
 z=[x for x in rows if x['route']==r]
 md+=f"|{z[0]['page']}|`{r}`|{', '.join(x['id']for x in z)}|{len(z)}|\n"
Path('页面覆盖矩阵.md').write_text(md)
print(counts)
