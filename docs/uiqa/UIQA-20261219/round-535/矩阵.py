import json
from pathlib import Path
def read(f):return json.loads(Path(f).read_text())
site=Path('../../UIQA-20261207')
a=[x for x in read('../round-534/复验后逐项结果.json') if x['result']=='未测']
keys={(p['route'],c['id'])for f in site.glob('B0*/matrix.json')for p in read(f)for c in p['checks']if c['result']=='未测'}
assert keys=={(x['route'],x['id']) for x in a}=={('/system/mcp',k) for k in ['D08','D09','D10','F05']}
Path('目标.json').write_text(json.dumps(a,ensure_ascii=False,indent=2)+'\n')
plan={'D08':'保存开启和关闭。原页刷新，第二页刷新和离开再进入，核对同一配置。','D09':'三档断网点击并恢复，检查失败信息、开关值、可重试性。在线慢速检查等待和禁用。','D10':'只打开生成令牌的第一层确认，取消、Escape 和可用的关闭入口，检查遮罩和焦点。','F05':'从侧栏进入，启用、核对连接引导和工具列表，取消确认，恢复关闭并回读。'}
Path('页面覆盖矩阵.md').write_text('# UIQA535 · 执行前矩阵\n\n2026-12-19，ego-lite「新裴贸易 三批验收续检」。127.0.0.1:18530 独立账套，index-B09NfaqT.js，系统管理员，中文，Asia/Shanghai。现场菜单为系统设置 → MCP 接入，地址 /system/mcp。两个标签初始均关闭。视口为 1440×900、1280×720、390×844。仅测试全局开关和确认取消，不签发、复制、轮换或使用令牌，不连接外部客户端，8080 不变。\n\n|条款|动作|预期|\n|---|---|---|\n'+'\n'.join(f"|{x['id']}|{plan[x['id']]}|{x['expected']}|"for x in a)+'\n')
