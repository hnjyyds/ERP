from 检查 import *
from collections import Counter
site=Path('../../../UIQA-20261207');prefix='../UIQA-20261219/round-535/复验/'
def shots(data):return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+?png',json.dumps(data,ensure_ascii=False))))
base=read('../逐项结果.json');reg=read('../新增回归.json')
assert [x['defect_id'] for x in reg]==['Q1207-139']
checks=read('离线.json');traces=[read(f'开关-{w}.json')for w in [1440,1280,390]]
for s,t in zip(checks,traces,strict=True):
 assert s['d']==t['d']and build==s['build']==t['build']
 assert s['failure']['checked']==s['other']['checked']=='false' and not s['failure']['disabled']
 assert '网络连接异常'in str(s['failure'])
 assert t['restored'] and t['done']and t['final']['checked']==t['finalOther']['checked']=='false'
 assert t['refreshed']['checked']==t['other']['checked']=='true'
 assert '15 个工具'in t['bottom']['tools'] and t['bottom']['width']==t['d'][0]
 assert all(t[k]['busy']['loading'] and t[k]['busy']['disabled']for k in ['on','off'])
 assert [a['mode'] for a in t['exits']]==['取消','Escape']
 for x in t['exits']:
  assert x['returned'] and x['open']['inside']and not x['after']['mask']and not x['after']['dialog']
  assert not x['after']['scroll'] and x['after']['checked']=='true'
 assert t['hitAfter']['hit']
assert min(traces[-1]['hit']['range'])>=44
ev={'D08':shots([[t['on']['result'],t['other'],t['off']['result'],t['finalOther']]for t in traces]),
'D09':shots([checks,[[t['on']['waiting'],t['off']['waiting']]for t in traces]]),
'D10':shots([t['exits']for t in traces]),'F05':shots([[t['bottom'],t['final']]for t in traces]),'G02':shots(data)}
r=reg[0]
r.update(initial_reason=r['reason'],initial_result=r['result'],reason='手机连接区四个可用复制按钮的点击范围均至少 44×44 px，中心和四边命中，与文本相隔 10 px。窄屏标题正常换行，无横向溢出。',result='通过')
for t in base+reg:
 t['retest_bundle']=build
 t['evidence']+=['复验/'+x for x in ev[t['id']]]
save('../复验后逐项结果.json',base);save('../复验后新增回归.json',reg)
save('复验结论.json',[dict(id=t['id'],route=t['route'],defect_id=t.get('defect_id'),result='通过',reason=t['reason'],evidence=ev[t['id']],bundle=build)for t in base+reg])
last=read('双页终态.json')
assert len(last)==2 and all(t['checked']=='false'and t['links']==0 and t['bundle']==build for t in last)
images=sorted(Path('screenshots').glob('*.png'))
for pic in images:
 assert pic.read_bytes()[:4]==b'\x89PNG'
md('截图索引.md',f'# 最终构建 · {len(images)} 张原图\n\n'+'\n'.join(f'- [{p.stem}]({p})'for p in images))
md('复验报告.md',f"""# UIQA535 · Q1207-139 移动端复制按钮复验通过

2026-12-19，ego-lite 新裴贸易 三批验收续检，系统管理员，上海时区，中文。独立账套 127.0.0.1:18530/system/mcp，最终构建 `{build}`。仅重建独立账套前端，8080 未重新部署。

原始测量为 24 px 宽。第一版放大按钮后，390 px 宽度下悬浮图标仍挡住服务地址按钮边缘，实测宽度 39 px，320 px 下标题被挤成逐字换行。最终调整右侧留白和标题区换行。复测四个可用复制按钮，分别是服务地址、传输协议、服务名称、鉴权请求头。检查实际边界、中心及距四边 1 px 的命中、焦点和相邻文字间距。

"""+'\n'.join(table)+"""

## 同页回归

- D08 与 D09。三档分别模拟断网再恢复。失败保持关闭，加载中开关禁用，开启和关闭的保存结果均经两个标签刷新验证。
- D10 与 F05。三档分别用取消与 Escape 退出确认框，六次焦点均返回原按钮，无残留遮罩。连接引导及 15 个工具的说明可达，未连接外部客户端。
- 配置变更。修复过程中第一版测量开启和关闭各 1 次，最终版热区与回归开启和关闭各 4 次。最终两页均已关闭。未在实际环境签发、轮换或复制令牌，未写入用户剪贴板。组件测试用模拟剪贴板验证四个复制值。
- 自动化。前端 63 个文件 588 个用例通过。最终镜像类型检查和构建通过，lint 0 错误、5 条既有 tabIndex 警告，构建有大分包提示。项目没有 make i18n-auto 目标，本次无新增界面文案。

[首版 390](初验/screenshots/header-a-390.png) · [首版 320](初验/screenshots/header-a-320.png) · [首版数据](初验/热区复验.json) · [最终数据](热区复验.json) · [双页终态](双页终态.json) · [截图索引](截图索引.md) · [复验结论](复验结论.json)

合并历史 42 页台账，共 2016 项，1516 项通过，500 项不适用，0 项失败，0 项未测。本轮只复验 MCP 页面，未重新执行其他 41 页。
""")
found=set();stats=Counter();closed=[];batch=site/'B03/matrix.json';pages=read(batch)
for f in site.glob('B0*/matrix.json'):
 for pg in (pages if f==batch else read(f)):
  for item in pg['checks']:
   k=item['id']
   if pg['route']=='/system/mcp'and k in ev:
    assert f==batch
    found.add(k)
    if k=='G02':
     assert item['defect_id']=='Q1207-139'
     item.update(result='通过',reason='UIQA535 复验。'+r['reason'],defect_retest=dict(date='2026-12-19',bundle=build,result='通过',evidence='../'+prefix+'复验报告.md'))
    refs=['../'+prefix+z for z in ['复验报告.md',*ev[k]]]
    assert all((f.parent/p).exists()for p in refs)
    item['evidence']=list(dict.fromkeys(item['evidence']+refs))
   stats[item['result']]+=1
  if all(c['result']in ('通过','不适用')for c in pg['checks']):closed.append(pg['route'])
assert stats==Counter(通过=1516,不适用=500) and len(closed)==42 and found==set(ev)
print(stats,len(closed))
save(batch,pages)
s=read(site/'ledger-summary.json')
s.update(results={**stats,'失败':0,'未测':0},status='completed',pages_accepted=len(closed),latest_report=prefix+'复验报告.md',latest_standard_after_retest=s['latest_standard_results'],latest_standard_additional_failures=0,observed_bundle_after_login=build,latest_defect_retest=dict(ids=['Q1207-139'],failure_points=1,build=build,origin='http://127.0.0.1:18530',result='通过',report=prefix+'复验报告.md',business_writes=dict(mcp_on=5,mcp_off=5,mcp_final=False,credentials_issued=0)))
save(site/'ledger-summary.json',s)
for f in [site/'统一缺陷清单.md',*[Path('../'+n+'.md') for n in ['验收报告','统一缺陷清单','逐项执行台账','未测项','业务变更']]]:
 title='## 2026-12-19 UIQA535 复验完成'
 before=f.read_text()
 link=prefix if f.parent==site else '复验/'
 if not before.startswith(title):
  f.write_text(f'{title}\n\nQ1207-139 已在独立账套通过复验。合并台账 42 页，1516 通过、500 不适用、0 失败、0 未测。MCP 已恢复关闭。下方为原始验收记录。[复验结论与证据]({link}复验报告.md)\n\n---\n\n'+before)
for f in Path('..').rglob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):assert(f.parent/z).is_file(),(f,z)
