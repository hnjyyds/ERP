from collections import Counter
from pathlib import Path
import json
import struct

out = Path(__file__).resolve().parent
batch = out.parent
site = batch.parents[1] / 'UIQA-20261207'
link = '../UIQA-20261216/remaining-and-regression-500/复验/'
bundle = 'index-DtquSbb1.js'
views = {(1440, 900), (1280, 720), (390, 844)}


def read(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def prepend(path, content):
    path.write_text(content + '\n---\n\n' + path.read_text())


def screenshots(record):
    refs = [v for k, v in record.items() if k.endswith('Shot')]
    assert len(refs) >= 2
    for file in refs:
        with (out / file).open('rb') as stream:
            header = stream.read(24)
        assert header.startswith(b'\x89PNG\r\n\x1a\n')
        assert struct.unpack('>II', header[16:24]) == tuple(record['view']), file
    return refs


rows = read(out / '末行复验.json')
forms = read(out / '数量复验.json')
source = read(batch / '逐项结果.json')
targets = [r for r in source if r['result'] == '失败']
assert len(targets) == 10 and len(forms) == 15 and len(rows) == 27
for r in rows + forms:
    assert r['build'] == bundle and r['result'] == '通过' and not r.get('error'), r
    screenshots(r)
for r in rows:
    m = r['row']
    assert r['passed'] and m['center'] and m['top'] and m['bottom']
    assert m['hitSize'][1] == m['size'][1]
    if r['view'][0] == 390:
        assert min(m['hitSize']) >= 44
for r in forms:
    invalid = r['after']['quantity']
    assert invalid['focus'] and invalid['border'] == 'rgb(196, 61, 75)'
    assert invalid['mark'] and invalid['invalid'] == 'true' and invalid['linked']
    assert r['blurred']['quantity']['feedback'] == invalid['feedback']
    assert not r['corrected']['quantity'].get('feedback') and r['sameRows']

notes = {
    'G02': '三档实际滚至末行及详情列，按钮顶部、中心、底部均可命中，点击后进入对应记录。手机可命中高度为 44 CSS px，桌面为 28 CSS px。',
    'D04': '三档选好关联资料，留空数量并点击新增。必填星号、红框和行内提示可见，焦点回到数量，移焦后提示保留，填入 2 后解除错误。刷新核对列表记录一致。',
}
outcomes = {}
for target in targets:
    key = target['route'], target['id']
    cases = [r for r in rows + forms if (r['route'], r['id']) == key]
    assert len(cases) == 3 and {tuple(r['view']) for r in cases} == views
    outcomes[key] = {
        'route': key[0], 'id': key[1], 'page': target['page'], 'defect_id': target['defect_id'],
        'result': '通过', 'reason': notes[key[1]], 'bundle': bundle,
        'evidence': [s for r in cases for s in screenshots(r)],
    }
extra = [r for r in rows if (r['route'], r['id']) not in outcomes]
assert len({r['route'] for r in extra}) == 12
report = f'''# 2026-12-16 失败点复验

ego-lite 在 localhost:8080 实测构建 `{bundle}`，使用超级管理员、中文、上海时区。10 个原失败点在 1440×900、1280×720、390×844 三档均通过，共 30 次复验。另有 12 个列表完成手机端回归。

- Q1207-80 已修复。横向滚动条下方的命中冲突通过表格末行外增加 8 px 留白解决。手机按钮原可点击高度为 37 px，复测为 44 px。
- Q1207-81 已修复。数量字段接入必填校验，错误与字段关联。打样单填写明细产品名称时要求明细数量。验收仅在当前标签页隔离保存请求后触发空值校验，补填后退出草稿。本次复验业务写入为 0。

截图按 1440、1280、390 的视口宽度排列。列表每档包含末行与打开的详情。表单每档包含留空、报错与补填后的字段。

| 缺陷 | 页面 | 规范 | 结果与依据 | 截图 |
| --- | --- | --- | --- | --- |
'''
for row in outcomes.values():
    refs = ' · '.join(f'[图{i}]({s})' for i,s in enumerate(row['evidence'],1))
    report += f'| {row["defect_id"]} | {row["page"]} | {row["id"]} | 通过。{row["reason"]} | {refs} |\n'
report += '\n## 共享表格手机回归\n\n'
for r in extra:
    report += f'- {r["route"]} · [末行]({r["rowShot"]}) · [详情]({r["detailShot"]})\n'
related = read(out / '关联操作复验.json')
assert len(related) == 3
report += '\n## 关联操作\n\n'
for r in related:
    assert r['build'] == bundle and r['result'] == '通过'
    assert r['invalid']['feedback'] and r['invalid']['focus']
    report += f'- {r["route"]} · [{r["id"]}空数量校验]({r["invalidShot"]})'
    if r.get('clearShot'):
        assert not r['cleared']['required'] and not r['cleared']['mark']
        report += f' · [清空明细产品后解除必填]({r["clearShot"]})'
    report += '\n'
report += '\n[末行命中测量](末行复验.json) · [数量校验记录](数量复验.json) · [关联操作记录](关联操作复验.json) · [原缺陷清单](../缺陷清单.md)\n'

totals = Counter()
updates = {}
settled = set()
for path in sorted(site.glob('B0*/matrix.json')):
    panels = read(path)
    for panel in panels:
        for item in panel['checks']:
            key = panel['route'], item['id']
            if key in outcomes:
                outcome = outcomes[key]
                assert item['result'] == '失败' and item['defect_id'] == outcome['defect_id']
                item['result'] = '通过'
                item['reason'] = '2026-12-16 修复复验。' + outcome['reason']
                item['defect_retest'] = dict(date='2026-12-16', bundle=bundle,
                    result='通过', evidence='../'+link+'复验报告.md')
                item['evidence'] += ['../'+link+s for s in ['复验报告.md', *outcome['evidence']]]
                settled.add(key)
            totals[item['result']] += 1
    updates[path] = panels
assert settled == outcomes.keys()
assert totals == Counter({'通过':1146,'失败':0,'不适用':483,'未测':387})
summary = read(site/'ledger-summary.json')
summary['results'] = {key: totals[key] for key in summary['results']}
summary['latest_report'] = link+'复验报告.md'
summary['observed_bundle_after_login'] = bundle
summary['login_verified_at'] = '2026-12-16'
summary['latest_defect_retest'] = dict(ids=['Q1207-80','Q1207-81'], failure_points=10,
    result='通过', build=bundle, report=summary['latest_report'])
(out/'复验报告.md').write_text(report)
write(out/'复验结论.json', list(outcomes.values()))
for path, panels in updates.items():
    write(path, panels)
write(site/'ledger-summary.json', summary)
prepend(site/'统一缺陷清单.md',f'''# 2026-12-16 表格与必填数量复验

Q1207-80、Q1207-81 已修复。8080 构建 `{bundle}` 的 10 个失败点均通过三档复验。全站通过 1146 项、失败 0 项、不适用 483 项、未测 387 项。

[逐项复验报告及截图]({link}复验报告.md)
''')
for name in ('验收报告.md','逐项执行台账.md','缺陷清单.md'):
    prepend(batch/name,'''## 2026-12-16 修复复验

Q1207-80、Q1207-81 的 10 个原失败点均通过三档复验。下方保留修复前记录。[复验报告和截图](复验/复验报告.md)
''')
print(totals)
