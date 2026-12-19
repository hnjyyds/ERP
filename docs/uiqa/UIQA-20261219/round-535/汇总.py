from pathlib import Path
import os,json,sys,re,struct
from collections import Counter
os.chdir(Path(__file__).resolve().parent)
def read(p):return json.loads(Path(p).read_text())
def save(p,d):Path(p).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def md(n,s):Path(n+'.md').write_text(s.strip()+'\n')
def shots(data):return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+?\.png',json.dumps(data,ensure_ascii=False))))
site=Path('../../UIQA-20261207')
prefix='../UIQA-20261219/round-535/'
build='index-B09NfaqT.js'
route='/system/mcp'
views=[[1440,900],[1280,720],[390,844]]
rows=read('目标.json')
off=read('离线.json')
touch=read('触控复核.json')
runs=[read(f'开关-{w}.json')for w,h in views]
proof={k:[] for k in ['D08','D09','D10','F05']}
for d,x,r in zip(views,off,runs,strict=True):
 assert x['d']==r['d']==d and r['build']==x['build']==build
 assert r['done'] and r['restored']
 assert x['failure']['checked']==x['other']['checked']=='false' and not x['failure']['disabled']
 assert '网络连接异常' in x['failure']['focus']['name']
 for k in ['on','off']:
  assert r[k]['busy']['loading']and r[k]['busy']['disabled']
  assert r[k]['busy']['checked']!=r[k]['result']['checked']
 assert 'MCP 服务已启用'in r['on']['feedback']and 'MCP 服务已关闭'in r['off']['feedback']
 assert r['base']['checked']==r['final']['checked']==r['finalOther']['checked']=='false'
 for k in ['other','refreshed','bottom']:
  y=r[k];assert y['checked']=='true'and '15 个工具'in y['tools']and y['view']==d and y['width']==d[0]
  disabled=[a['name']for a in y['buttons']if a['disabled']]
  assert '复制全部连接信息'in disabled and '复制配置'in disabled
 assert [z['mode']for z in r['exits']]==['取消','Escape']
 for z in r['exits']:
  assert z['open']['inside']and z['open']['dialog']and z['returned']
  assert z['after']['mask']==0 and not z['after']['dialog']and z['after']['checked']=='true'and z['after']['scroll']!='hidden'
 assert r['hitAfter']['hit']
 proof['D08']+=shots([r[k]for k in ['base','other','refreshed','final','finalOther']]+[r['on']['result'],r['off']['result']])
 proof['D09']+=shots([x,r['on']['waiting'],r['off']['waiting']])
 proof['D10']+=shots(r['exits'])
 proof['F05']+=shots([r['refreshed'],r['bottom'],r['final']])
assert touch['finalA']['checked']==touch['finalB']['checked']=='false' and touch['reenter']['checked']=='true'
assert len(touch['rounds'])==2
for x in touch['rounds']:
 assert len(x['areas'])==4 and all(z['hit'] and z['range'][0]==24 for z in x['areas'])
proof['F05']+=shots(touch['reenter'])
notes={
'D08':('切换服务开启和关闭，保存后刷新原页及第二标签，从工作台菜单重新进入。','启用和关闭都有成功提示，两页刷新后均一致，离页返回仍显示已启用。最后两页均恢复关闭。'),
'D09':('逐档断网点击开关，恢复网络后限速 1500 ms，核验开启与关闭的等待状态。','失败后提示网络连接异常，未误报成功。原状态仍为关闭，按钮可重试。两种方向的保存过程中均有加载指示、开关禁用，成功后才切换。'),
'D10':('分别打开令牌确认框，点击取消和按 Escape，核验焦点、滚动及遮罩。','共 6 次关闭，均退回原按钮，无残留遮罩或滚动锁。确认框无单独的关闭图标。未确认生成。'),
'F05':('从系统设置进入，开启、核对配置说明与能力列表、取消令牌操作、恢复关闭。','可查看连接说明、客户端配置和商品、客户、出口订单共 15 个工具的说明。未生成令牌时复制令牌、全部信息和配置均禁用。取消后开关仍开启，最后主动关闭。')}
for t in rows:
 t['previous_reason']=t['reason']
 op,why=notes[t['id']]
 t.update(result='通过',observed=op,reason=why,scope='三档，独立账套双页',evidence=proof[t['id']],records=['离线','开关-1440','开关-1280','开关-390','触控复核'],build=build)
group=site/'B03/matrix.json'
p=next(p for p in read(group)if p['route']==route)
g=next(c for c in p['checks'] if c['id']=='G02')
reg=[dict(route=route,batch='B03',page='MCP 接入',id='G02',action=g['action'],expected=g['expected'],result='失败',defect_id='Q1207-139',scope='390×844，两个标签页复核',observed='临时开启后进入连接与鉴权。分别悬停服务地址、传输协议、服务名称、鉴权请求头的复制图标，沿中心向四边测量实际命中范围。',reason='4 个可用复制按钮均只有 24 px 宽，高 44 至 45 px，中心可命中。开关命中 46×47 px，满足要求。未点击复制。',evidence=shots(touch['rounds']),records=['触控复核'],build=build)]
save('逐项结果.json',rows);save('新增回归.json',reg)
meta='2026-12-19，系统管理员，中文、上海时区，ego-lite「新裴贸易 三批验收续检」，127.0.0.1:18530/system/mcp，构建 index-B09NfaqT.js。三档为 1440×900、1280×720、390×844。'
def table(items):
 l=['|页面|条款|范围|实际操作|预期|结果及说明|证据|','|---|---|---|---|---|---|---|']
 for i in items:
  links=' '.join(f'[图{n}]({path})'for n,path in enumerate(i['evidence'],1))
  l.append(f"|{i['page']}|{i['id']}|{i['scope']}|{i['observed']}|{i['expected']}|{i['result']} {i.get('defect_id','')} {i['reason']}|{links}|")
 return '\n'.join(l)
md('逐项执行台账','# UIQA535 · 执行台账\n\n'+meta+'\n\n'+table(rows)+'\n\n## 启用状态追加回归\n\n'+table(reg)+'\n\n[断网](离线.json) · [宽屏](开关-1440.json) · [小屏](开关-1280.json) · [手机](开关-390.json) · [热区与恢复](触控复核.json)')
md('统一缺陷清单','# Q1207-139 · P3 · 手机端 MCP 连接区复制按钮热区过窄\n\n'+meta+'\n\n'+table(reg)+"""

服务初始关闭，此前手机检查仅覆盖开关。启用后连接信息区增加四个可用复制操作，沿中心逐像素测量，两页均复现。按钮中心可命中，但横向容错不足。建议手机端为每个按钮预留至少 44×44 CSS 像素，避免遮挡相邻值。未验证实际复制结果，也不将不可用的令牌按钮计入失败。根因待定位。

[两页测量值与复原状态](触控复核.json)
""")
target={t['id']:t for t in rows+reg}
closed=[];totals=Counter();found=set();pages=read(group)
for f in sorted(site.glob('B0*/matrix.json')):
 data=pages if f==group else read(f)
 for p in data:
  for c in p['checks']:
   if p['route']==route and c['id'] in target:
    assert f==group and c['id'] not in found
    found.add(c['id']);t=target[c['id']]
    assert c['result']==('通过'if c['id']=='G02'else '未测')or c['reason'].startswith('UIQA535')
    paths=['../'+prefix+s for s in [('统一缺陷清单.md' if c['id']=='G02'else '逐项执行台账.md'),*t['evidence']]]
    assert all((f.parent/z).exists()for z in paths)
    c.update(reason='UIQA535 2026-12-19。'+t['reason'],result=t['result'],evidence=list(dict.fromkeys(c['evidence']+paths)))
    if t.get('defect_id'):c['defect_id']=t['defect_id']
   totals[c['result']]+=1
  if all(t['result'] in ['通过','不适用'] for t in p['checks']):closed.append(p['route'])
assert found==set(target) and totals==Counter(通过=1515,失败=1,不适用=500)
print(totals,len(closed))
pics=sorted(Path('screenshots').glob('*.png'))
for x in pics:
 h=x.read_bytes()[:24];assert h[:4]==b'\x89PNG' and list(struct.unpack('>II',h[16:24])) in views
md('截图索引',f'# 截图索引 · {len(pics)} 张\n\n'+'\n'.join(f'- [{p.stem}]({p})' for p in pics))
md('业务变更','# 配置操作及复原\n\n'+meta+'\n\n三档分别开启、关闭一次，追加手机热区和桌面菜单重入核对一次，共 4 次开启、4 次关闭。3 次本地断网尝试均未写入。最终双页各自刷新，服务均为关闭。无业务单据变更，未签发、轮换、复制或调用令牌，未连接客户端，未修改 8080。\n\n[最后状态 A](screenshots/restored-final-1440.png) · [最后状态 B](screenshots/restored-final-390.png)')
md('未测项','# 规范未测项 · 0\n\n本轮 D08、D09、D10、F05 各一项通过，追加回归 G02 失败。授权外的令牌操作和外部客户端调用未执行，不属于本轮验收结论。')
md('验收报告',f"""# UIQA535 · MCP 接入验收

{meta}

本次 1 个页面，原剩余 4 个条款通过，启用状态追加回归 1 项失败。全站合并 2016 项中通过 1515、失败 1、未测 0、不适用 500，共 {len(closed)}/42 个页面在合并台账中没有未测或未关闭失败项。此前批次的其他页面未在本次重复执行。

开关已经恢复为关闭。两页均在刷新后验证。未签发、轮换、复制或使用令牌，没有测试外部客户端或工具调用。没有修改应用代码或推送提交。

|条款|结论|
|---|---|
"""+'\n'.join(f"|{x['id']}|{x['result']}，{x['reason']}|" for x in rows+reg)+"""

[执行前矩阵](页面覆盖矩阵.md) · [逐项台账](逐项执行台账.md) · [Q1207-139](统一缺陷清单.md) · [截图索引](截图索引.md) · [配置复原](业务变更.md) · [未测项](未测项.md)
""")
for f in Path('.').glob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):assert Path(z).exists(),z
if '--write'in sys.argv:
 save(group,pages)
 stats=dict(通过=4,失败=0,未测=0,不适用=0)
 s=read(site/'ledger-summary.json')
 s.update(date='2026-12-19',status='in_progress',active_batch='B03 · UIQA535',results={**totals,'未测':0},pages_accepted=len(closed),latest_report=prefix+'验收报告.md',latest_standard_targets=4,latest_standard_concluded=4,latest_standard_unmeasured=0,latest_standard_results=stats,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=1,latest_first_time_concluded=4,latest_first_time_results=stats,latest_primary_targets=4,latest_supplemental_regressions=1,latest_reopened=1,latest_business_changes=prefix+'业务变更.md',latest_business_writes=dict(origin='http://127.0.0.1:18530',mcp_on=4,mcp_off=4,mcp_final=False,credentials_issued=0),latest_standard_after_retest=None,initial_standard_results=stats,observed_bundle_after_login=build,browser_blocker=None)
 save(site/'ledger-summary.json',s)
 f=site/'统一缺陷清单.md'
 if not f.read_text().startswith('## 2026-12-19 UIQA535'):
  f.write_text('## 2026-12-19 UIQA535 · 新增 1 个待修复问题\n\nQ1207-139 手机端 MCP 连接区 4 个复制按钮命中宽度仅 24 px。4 项原未测已完成，服务恢复关闭。全站通过 1515、失败 1、不适用 500、未测 0。\n\n'+f'[证据]({prefix}统一缺陷清单.md) · [报告]({prefix}验收报告.md)\n\n---\n\n'+f.read_text())
