from pathlib import Path
import json
from collections import Counter
def read(f):return json.loads(Path(f).read_text())
def save(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def get(n):return read(n+'.json')
site=Path('../../UIQA-20261207')
menus={y[0]for x in get('菜单')for y in x[1:]}
key=lambda t:(t['route'],t['id'])
rows=[r for r in get('../round-532/复验后逐项结果')if r['result']=='未测']
assert len(rows)==29 and all(r['route']in menus for r in rows)
plan=dict(F04='查找实际异常，按业务编号在两个入口对照。正常值、无结果和单独的必填拦截不作为异常数据。',E06='核对原图或附件来源、业务详情、可用操作及文件查看入口。',C08='核对结算状态可选范围，打开对应单据与利润明细。',C05='三档打开原生日历与业务下拉，核验选项和边缘。')
save('目标.json',rows)
Path('页面覆盖矩阵.md').write_text('# UIQA533 · 执行前覆盖矩阵\n\n2026-12-18，ego-lite「新裴贸易 三批验收续检」，127.0.0.1:18530，index-cY6eVB3v.js，系统管理员，中文，上海时区。以两个标签页对照相同业务编号。三档为 1440×900、1280×720、390×844。\n\n[实测菜单](菜单.json) · [账号](账号.json) · [目标基线](目标.json)\n\n|页面|入口|条款|核验范围|\n|---|---|---|---|\n'+'\n'.join(f"|{x['page']}|{x['route']}|{x['id']}|{plan.get(x['id'],'核对 MCP 前端设置与授权范围。仅在取得明确授权后变更开关。')}|"for x in rows)+'\n')
print(len(menus),len(set(i['route']for i in rows)),Counter(t['id']for t in rows))
