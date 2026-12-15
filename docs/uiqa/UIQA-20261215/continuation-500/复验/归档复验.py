from collections import Counter
from pathlib import Path
import json
import struct
import sys


folder = Path(__file__).resolve().parent
batch = folder.parent
root = batch.parents[1] / 'UIQA-20261207'
report = '复验报告.md'
relative = '../../UIQA-20261215/continuation-500/复验/'
site_relative = relative.removeprefix('../')
viewports = {(1440, 900), (1280, 720), (390, 844)}


def read(path):
    return json.loads(path.read_text())


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def prepend(path, prefix):
    original = path.read_text()
    assert not original.startswith(prefix.splitlines()[0])
    path.write_text(prefix + '\n---\n\n' + original)


def images(record, keys):
    return [record[key] for key in keys if record.get(key)]


def verify_screenshot(name):
    with (folder / name).open('rb') as handle:
        header = handle.read(24)
    assert header[:8] == b'\x89PNG\r\n\x1a\n' and header[12:16] == b'IHDR', name
    width, height = struct.unpack('>II', header[16:24])
    assert (width, height) in viewports or (width / 2, height / 2) in viewports, name


original = {(r['route'], r['id']): r for r in read(batch / '具体复核结论.json')}
plan = {(r['route'], r['id']): r for r in read(batch / '覆盖矩阵.json')}
bundle = read(folder / '构建.json')['bundle']
sources = {
    'Q1207-65': ('详情返回实测.json', ('beforeShot', 'detailShot', 'afterShot')),
    'Q1207-66': ('数量校验实测.json', ('initialShot', 'blurredShot', 'refocusedShot', 'correctedShot')),
    'Q1207-67': ('图片与单号实测.json', ('uploadShot', 'rejectedShot')),
    'Q1207-69': ('键盘与返回实测.json', ('tabShot', 'closeShot')),
    'Q1207-64': ('键盘与返回实测.json', ('openShot', 'closeShot')),
    'Q1207-70': ('图片与单号实测.json', ('openShot', 'reloadedShot')),
}
reasons = {
    'Q1207-65': '查询后实际打开原单据，刷新详情后编号与地址稳定。点击返回列表，关键词、URL、首表分页和命中记录保持一致。',
    'Q1207-66': '数量为 0 时原生提交拦截生效，字段聚焦后显示就地错误。移开和恢复焦点时文案与 aria-invalid 保留，修正为 1 后清除。退出草稿后原列表记录一致。',
    'Q1207-67': '通过真实文件选择器上传合成 PNG，再选择纯文本。上传区域显示持续错误及可访问关联，原图片、文件名和草稿说明保留。',
    'Q1207-69': 'Enter 打开列视图菜单，Tab 进入菜单项，Escape 收起后焦点回到可操作的原按钮。',
    'Q1207-64': '打开原日程并进入编辑。分别通过 Escape、取消、右上角关闭退出，遮罩回收，焦点回到同一日程入口。',
    'Q1207-70': '从列表打开具体报价草稿。详情标题显示和列表一致的报价单号，刷新后仍可核对该编号。',
}
results = []
for key, old in original.items():
    source, keys = sources[old['defect_id']]
    route, check = key
    cases = [r for r in read(folder / source) if r['route'] == route and r['build'] == bundle]
    assert len(cases) == 3 and {tuple(r['view']) for r in cases} == viewports, (key, cases)
    shots = list(dict.fromkeys(
        [image for case in cases for image in images(case, keys)]
        + [exit['shot'] for case in cases for exit in case.get('exits', [])]
    ))
    for shot in shots:
        verify_screenshot(shot)
    passed = all(r.get('passed') and not r.get('error') for r in cases)
    results.append({
        'route': route, 'id': check, 'page': plan[key]['page'],
        'defect_id': old['defect_id'], 'bundle': bundle,
        'result': '通过' if passed else '失败',
        'reason': reasons[old['defect_id']] if passed else '至少一档缺少完整复验证据。',
        'source': source, 'screenshots': shots,
    })

assert len(results) == 19 and len(sources) == 6
assert all(r['result'] == '通过' for r in results), [
    (r['route'], r['id']) for r in results if r['result'] != '通过'
]
write(folder / '复验结论.json', results)

data = [json.loads(line) for line in (folder / '上传回执.jsonl').read_text().splitlines() if line]
assert data and all(r['src'].startswith('/uploads/') for r in data)
summary = read(root / 'ledger-summary.json')
changes = {}
counts = Counter()
by_key = {(r['route'], r['id']): r for r in results}
found = set()
for path in sorted(root.glob('B0*/matrix.json')):
    pages = read(path)
    for page in pages:
        for item in page['checks']:
            k = (page['route'], item['id'])
            if k in by_key:
                r = by_key[k]
                assert item['result'] == '失败' and item['defect_id'] == r['defect_id'], k
                if item.get('defect_retest'):
                    item['prior_defect_retest'] = item['defect_retest']
                item['result'] = '通过'
                item['reason'] = '2026-12-15 三档失败点复验。' + r['reason']
                item['defect_retest'] = {
                    'date': '2026-12-15',
                    'bundle': bundle,
                    'result': '通过',
                    'evidence': relative + report,
                }
                item['evidence'] = list(dict.fromkeys(item['evidence'] + [relative + report]
                    + [relative + image for image in r['screenshots']]))
                found.add(k)
            counts[item['result']] += 1
    changes[path] = pages

assert found == set(by_key)
assert sum(counts.values()) == summary['check_count'] == 2016
expected = {'通过': 1088, '失败': 0, '不适用': 480, '未测': 448}
assert all(counts[key] == value for key, value in expected.items()), counts
doc = f'''# 19 个失败点修复复验

通过 ego-lite 在 `http://localhost:8080` 使用 `{bundle}` 逐项复验，CSS 视口为 1440×900、1280×720 和 390×844。6 个缺陷关联的 19 个原失败点全部通过。全站 2,016 项累计通过 **1,088**，失败 **0**，不适用 **480**，未测 **448**。

| 缺陷 | 页面 | 规范 | 三档结果 | 截图 |
| --- | --- | --- | --- | --- |
'''
for r in results:
    refs = ' · '.join(f'[图{index}]({shot})' for index, shot in enumerate(r['screenshots'], 1))
    doc += f'| {r["defect_id"]} | {r["page"]} | {r["id"]} | {r["reason"]} | {refs} |\n'
doc += f'''
## 数据与验证

- 图片复验使用真实文件选择器上传 {len(data)} 个合成 PNG，接着选择纯文本核对拒绝行为。样品草稿退出后保留上传文件。 [文件回执](上传回执.jsonl)
- 其他项目只读或退出未保存草稿。失败点结论逐项回填全站矩阵。 [原始复验结论](复验结论.json) · [原验收记录](../验收报告.md)
'''
(folder / report).write_text(doc)

if '--apply' in sys.argv:
    summary['results'] = {key: counts[key] for key in ('通过', '失败', '不适用', '未测')}
    summary['observed_bundle_after_login'] = bundle
    summary['latest_report'] = '../UIQA-20261215/continuation-500/复验/' + report
    summary['latest_defect_retest'] = {
        'ids': list(sources),
        'failure_points': len(results),
        'result': '通过',
        'build': bundle,
        'report': summary['latest_report'],
    }
    for path, pages in changes.items():
        write(path, pages)
    write(root / 'ledger-summary.json', summary)
    prepend(root / '统一缺陷清单.md', f'''# 2026-12-15 续验失败点修复复验

当前构建 `{bundle}` 在 8080 的三档视口复验通过。6 个缺陷涉及 19 个原失败点，均已关闭。全站累计通过 1,088 项、失败 0 项、不适用 480 项、未测 448 项。

[逐项修复复验与截图]({site_relative}{report})
''')
    for name in ('验收报告.md','逐项执行台账.md','缺陷清单.md'):
        prepend(batch / name, '## 后续修复复验\n\n当前构建 19 个原失败点已复验通过。以下保留修复前的验收记录与证据。 [复验报告](复验/复验报告.md)\n')
print(dict(counts))
