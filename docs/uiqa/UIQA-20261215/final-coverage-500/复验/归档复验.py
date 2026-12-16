from collections import Counter
from pathlib import Path
import json
import struct


out = Path(__file__).resolve().parent
batch = out.parent
site = batch.parents[1] / 'UIQA-20261207'
link = '../UIQA-20261215/final-coverage-500/复验/'
item_link = '../' + link
bundle = 'index-Bp9L48ue.js'
statuses = ('通过', '失败', '不适用', '未测')
viewports = {(1440, 900), (1280, 720), (390, 844)}


def read(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def add_header(path, content):
    path.write_text(content + '\n---\n\n' + path.read_text())


def check_png(path, view):
    with path.open('rb') as f:
        data = f.read(24)
    assert data[:8] == b'\x89PNG\r\n\x1a\n', path
    w, h = struct.unpack('>II', data[16:24])
    assert (w, h) in (view, tuple(2*n for n in view)), path


raw = read(out / '复验实测.json')
assert len(raw) == 12
assert all(r['build'] == bundle and r['passed'] and not r.get('error') for r in raw)
for defect in {r['id'] for r in raw}:
    assert {tuple(r['view']) for r in raw if r['id'] == defect} == viewports
for r in raw:
    for image in (v for v in r.values() if isinstance(v, str) and v.startswith('screenshots/')):
        check_png(out/image, tuple(r['view']))

target = read(batch / '具体复核结论.json')
assert len(target) == 6
notes = {
    'Q1207-77': '在三档打开原测试采购合同并刷新，核对备注已保存。用原备注查询，每档只返回对应业务编号。',
    'Q1207-76': '在三档打开询价草稿，进入编辑后取消，再从列表打开已报价单据。详情页显示当前单号，已取消的编辑提示消失。',
    'Q1207-71': '空字段显示就地文案及错误状态，焦点定位到首个待补字段。单项补填后其他错误仍保留。隔离水单提交时出现就地失败提示，草稿字段保留，退出刷新后列表项目一致。',
    'Q1207-73': '标题和内容均为空时，各自显示必填及错误状态并聚焦标题。补填标题后只清除标题错误，移焦到内容时仍保留内容的提示。',
}
source_rows = {(x['route'], x['id']): x for x in read(batch / '逐项结果.json')}
outcomes = {}
for entry in target:
    key = (entry['route'], entry['id'])
    defect = entry['defect_id']
    screenshots = [v for r in raw if r['id']==defect for v in r.values()
                   if isinstance(v, str) and v.startswith('screenshots/')]
    outcomes[key] = {
        'defect_id': defect, 'id': key[1], 'route': key[0], 'page': source_rows[key]['page'],
        'result': '通过', 'reason': notes[defect], 'evidence': screenshots, 'bundle': bundle,
    }

totals = Counter()
changes = {}
settled = set()
for path in sorted(site.glob('B0*/matrix.json')):
    panels=read(path)
    for panel in panels:
        for item in panel['checks']:
            key=(panel['route'], item['id'])
            r=outcomes.get(key)
            if r:
                assert item['result']=='失败' and item['defect_id']==r['defect_id']
                if item.get('defect_retest'):
                    item['prior_defect_retest']=item['defect_retest']
                item['result']='通过'
                item['reason']='2026-12-16 三档修复复验。'+r['reason']
                item['defect_retest']={
                    'date':'2026-12-16','bundle':bundle,'result':'通过','evidence':item_link+'复验报告.md',
                }
                item['evidence']=list(dict.fromkeys(item['evidence']+[item_link+'复验报告.md']+
                    [item_link+img for img in r['evidence']]))
                settled.add(key)
            totals[item['result']]+=1
    changes[path]=panels
assert settled==outcomes.keys()
assert {k:totals[k] for k in statuses}=={'通过':1128,'失败':0,'不适用':482,'未测':406}

content=f'''# 四个缺陷的复验记录

在 8080 使用 ego-lite 对 `{bundle}` 构建实际操作。三档 CSS 视口为 1440×900、1280×720、390×844。原 6 个失败点均通过。

| 编号 | 页面 | 规范 | 结果与依据 | 截图 |
| --- | --- | --- | --- | --- |
'''
for r in outcomes.values():
    proof=' · '.join(f'[图{i}]({s})' for i,s in enumerate(r['evidence'],1))
    content+=f'| {r["defect_id"]} | {r["page"]} | {r["id"]} | {r["reason"]} | {proof} |\n'
content+='''

水单保存失败使用当前标签页离线与接口阻断，退出后列表记录一致。待办校验使用未提交草稿。采购合同和询价使用既有标记样本。本轮业务数据变更为零。

前端 533 项测试通过，采购合同后端 10 项测试通过。前端构建通过，lint 有 5 条既有的可访问性警告。

[原始复验记录](复验实测.json) · [修复前缺陷](../缺陷清单.md)
'''
(out/'复验报告.md').write_text(content)
write(out/'复验结论.json', list(outcomes.values()))
for path, data in changes.items():
    write(path, data)
summary=read(site/'ledger-summary.json')
summary['results']={k:totals[k] for k in statuses}
summary['latest_report']=link+'复验报告.md'
summary['observed_bundle_after_login']=bundle
summary['latest_defect_retest']={
    'ids':sorted(notes), 'failure_points':len(settled), 'result':'通过', 'build':bundle,'report':summary['latest_report']
}
write(site/'ledger-summary.json',summary)
add_header(site/'统一缺陷清单.md',f'''# 2026-12-16 剩余验收缺陷复验

8080 当前构建 `{bundle}` 已在三档视口复验 Q1207-71、Q1207-73、Q1207-76、Q1207-77。6 个原失败点全部通过。全站通过 1,128 项、失败 0 项、不适用 482 项、未测 406 项。

[逐项复验报告与截图]({link}复验报告.md)
''')
for name in ('验收报告.md','逐项执行台账.md','缺陷清单.md'):
    add_header(batch/name,'''## 后续修复复验

8080 当前构建中，6 个原失败点全部复验通过。下方为修复前的验收记录。 [后续复验及截图](复验/复验报告.md)
''')
print(dict(totals))
