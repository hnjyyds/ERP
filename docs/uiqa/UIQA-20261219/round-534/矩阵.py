from pathlib import Path
import json
def read(f):return json.loads(Path(f).read_text())
def save(f,x):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
site=Path('../../UIQA-20261207')
rows=[t for t in read('../../UIQA-20261218/round-533/复验后逐项结果.json')if t['result']=='未测']
assert len(rows)==7
checks={(p['route'],t['id']) for f in site.glob('B0*/matrix.json') for p in read(f) for t in p['checks'] if t['result']=='未测'}
assert checks=={(x['route'],x['id'])for x in rows}
save('目标.json',rows)
Path('页面覆盖矩阵.md').write_text('# UIQA534 · 执行前覆盖矩阵\n\n2026-12-19，在 ego-lite 新裴贸易 三批验收续检。管理员，中文，Asia/Shanghai。现场展开采购单据、财务经营、系统设置，核对以下 4 个入口。127.0.0.1:18530 构建 index-D0JK2XGH.js。localhost:8080 构建 index-OHpWpsQ6.js，仅用于历史数据只读核对。禁止制造异常账务、改库或直接调用接口。视口 1440×900、1280×720、390×844。\n\n|页面|条款|操作|预期|\n|---|---|---|---|\n'+'\n'.join(f"|{x['page']} {x['route']}|{x['id']}|{x['action']}|{x['expected']}|"for x in rows)+'\n')
