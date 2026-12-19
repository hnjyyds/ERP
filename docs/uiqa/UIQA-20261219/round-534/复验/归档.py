import os,json,struct,re
from collections import Counter
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
def read(p):return json.loads(Path(p).read_text())
def save(p,v):Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def md(p,v):Path(p).write_text(v.strip()+'\n')
code='Q1207-138';build='index-B09NfaqT.js';site=Path('../../../UIQA-20261207')
prefix='../UIQA-20261219/round-534/复验/'
a=read('复验结果.json');rec=read('失败恢复.json')
assert [x['view']for x in a]==[[1440,900],[1280,720],[390,844]]
rows=['|视口|已付清 01|未申请 02|刷新 02|同标签从 01 切回 02|','|---|---|---|---|---|']
for t in a:
 assert t['build']==build
 assert 'FPR-A4CTXH'in t['paid']['info']['text']
 assert t['paid']['fields'][7]==['审批金额','4.50',True]
 assert t['returned'][7]==['审批金额','4.50',True]
 cells=[]
 for k in ['paid','empty','reload','switch']:
  x=t[k]
  if k!='paid':
   assert 'FPR-A4CTXH'not in x['info']['text']
   assert '当前费用发票暂无付费申请'in x['info']['text']
   assert x['fields'][1][1]=='UIQA532-FEE-02'and x['fields'][3][1]=='5.50'
   assert all(not field[1]and field[2]for field in x['fields'][7:])
   assert ['BUTTON','审批付费',True]in x['info']['links']
  cells.append(f"[审批区]({x['approval']}) · [申请列表]({x['foot']})")
 rows.append('|%d×%d|'%tuple(t['view'])+'|'.join(cells)+'|')
assert rec['build']==build and '加载失败'in rec['fail']['info']['body']and 'FPR-A4CTXH'in rec['recovered']['info']['body']
pictures=sorted(Path('screenshots').glob('*.png'))
for p in pictures:assert list(struct.unpack('>II',p.read_bytes()[16:24]))in [x['view']for x in a]
evidence=[str(p)for p in pictures]
md('截图索引.md',f'# 三档复验 · {len(evidence)} 张\n\n'+'\n'.join(f'- [{p.stem}]({p})'for p in pictures))
before=read('../新增回归.json')
assert len(before)==1 and before[0]['defect_id']==code
r=before[0]
reason='01 号发票仅展示本票 FPR-A4CTXH，金额 4.50 且已审批。02 号未付 5.50，没有申请；审批区清空并禁用。刷新、往返和加载失败重试均未带入外票信息。'
r.update(initial_result=r['result'],initial_reason=r['reason'],reason=reason,result='通过',retest_bundle=build)
r['evidence']+=['复验/'+x for x in evidence]
save('../复验后新增回归.json',before)
save('../复验后逐项结果.json',read('../逐项结果.json'))
save('复验结论.json',[dict(route=r['route'],page=r['page'],id=r['id'],defect_id=code,result='通过',reason=reason,evidence=evidence,bundle=build)])
summary=Counter();found=0;closed=[];files={}
for f in site.glob('B0*/matrix.json'):
 data=read(f)
 for p in data:
  for t in p['checks']:
   if p['route']==r['route']and t['id']==r['id']:
    assert t['defect_id']==code
    found+=1
    t.update(result='通过',reason='2026-12-19 UIQA534 复验。'+reason,defect_retest=dict(date='2026-12-19',bundle=build,result='通过',evidence='../'+prefix+'复验报告.md'))
    t['evidence']=list(dict.fromkeys(t['evidence']+['../'+prefix+z for z in ['复验报告.md',*evidence]]))
   summary[t['result']]+=1
  if all(c['result']in ['通过','不适用']for c in p['checks']):closed.append(p['route'])
 files[f]=data
assert found==1 and summary==Counter(通过=1512,未测=4,不适用=500)
print(summary, len(closed),len(evidence))
md('复验报告.md',"""# UIQA534 · Q1207-138 费用发票与申请归属复验

2026-12-19，在 ego-lite 独立账套 127.0.0.1:18530 使用系统管理员、中文与上海时区验证。前端构建 `index-B09NfaqT.js`，8080 保持原部署。复验为只读操作，没有新增申请、付费或审批。

## 复验结果

两个标签分别打开 UIQA532-FEE-01 和 UIQA532-FEE-02。第一张只显示本票的 FPR-A4CTXH，已付清 4.50 元，审批历史只读。第二张未付 5.50 元，没有付费申请。申请金额仍为 5.50，审批金额、审批人、日期、账号和备注均为空且禁用。刷新和从第一张经列表返回第二张后均一致。桌面阻断发票加载后页面显示重试，恢复后点击重试找回原单。

""" + '\n'.join(rows) + """

[失败状态](screenshots/failed-1440.png) · [恢复后](screenshots/recovered-1440.png) · [逐项回读](复验结果.json) · [截图索引](截图索引.md)

## 变更和验证

原页面独立加载跨发票申请并默认选中第一笔。改为直接使用当前发票内的申请明细，按发票 ID 再次核对归属，路由未命中时不回退到别的发票。增加提交保护以及慢查询、错配数据和同货代同出运单多发票测试。

前端 63 个文件 587 个用例通过。首次并发运行有三个用例超过 5 秒，单独复跑后降低并发全量通过，未修改测试超时时间。类型检查、构建、lint 通过，保留既有 tabIndex 警告及大分包提示。后端付费与报表 14 项通过，变更测试文件 Ruff 通过。仓库无 make i18n-auto 目标，已补齐中英文空态文案。

本轮修复关闭追加回归 F01，原 7 项仍为通过 3、未测 4。全站合并通过 1512、失败 0、不适用 500、未测 4。未测均为 MCP 接入，未启用服务或签发令牌。[未测清单](../未测项.md)
""")
for f,data in files.items():save(f,data)
s=read(site/'ledger-summary.json')
s.update(results={**summary,'失败':0},pages_accepted=len(closed),latest_report=prefix+'复验报告.md',latest_standard_after_retest=s['latest_standard_results'],latest_standard_additional_failures=0,observed_bundle_after_login=build,latest_defect_retest=dict(ids=[code],failure_points=1,build=build,origin='http://127.0.0.1:18530',result='通过',report=prefix+'复验报告.md',business_writes=0))
save(site/'ledger-summary.json',s)
for f in [site/'统一缺陷清单.md',*[Path('../'+n+'.md') for n in ['统一缺陷清单','验收报告','结果矩阵','逐项执行台账']]]:
 text=f.read_text()
 title='## 2026-12-19 UIQA534 三档复验完成'
 link=prefix if f.parent==site else '复验/'
 if not text.startswith(title):
  f.write_text(f'{title}\n\nQ1207-138 已在 18530 复验通过。全站合并通过 1512、失败 0、不适用 500、未测 4。下方保留初验记录。[复验结果与截图]({link}复验报告.md)\n\n---\n\n'+text)
for f in Path('..').rglob('*.md'):
 for path in re.findall(r'\]\(([^)]+)\)',f.read_text()):assert (f.parent/path).exists(),path
