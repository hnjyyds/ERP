from pathlib import Path
from collections import Counter, defaultdict
import json
import struct

folder = Path(__file__).resolve().parent
batch = folder.parent
site = batch.parents[1] / 'UIQA-20261207'
bundle = 'index-BVsmUovz.js'
ref = '../UIQA-20261216/continuation-500/复验/'
screens = {(1440,900), (1280,720), (390,844)}


def read(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def prepend(path, message):
    path.write_text(message + '\n---\n\n' + path.read_text())


def proof(row):
    refs = [v for k,v in row.items() if k.endswith('Shot')]
    assert refs
    for file in refs:
        with (folder/file).open('rb') as stream:
            header = stream.read(24)
        assert header.startswith(b'\x89PNG\r\n\x1a\n')
        assert struct.unpack('>II',header[16:24]) == tuple(row['view']), file
    return refs


groups = defaultdict(list)
for name in ['出货草稿','财务返回','杂费关联','组织工具栏','焦点复核']:
    for r in read(folder/(name+'.json')):
        assert r['build']==bundle and r.get('result')=='通过' and not r.get('error'), r
        groups[r['route'],r['id']].append(r)
original = {(x['route'],x['id']):x for x in read(batch/'逐项结果.json') if x['result']=='失败'}
assert len(original)==12 and original.keys()==groups.keys()
notes = {
    'Q1207-82':'留空合同 A 触发必填星号、红框和就地提示，焦点回到选择器。移焦保留错误，补选 EC-F8D7RX 后解除提示并保留备注。',
    'Q1207-83':'按原单号搜索并进入相同记录详情。点击页面返回后，原地址、搜索词、结果与分页均恢复。',
    'Q1207-84':'项目编码 QA261112-MISC01 只读。选中 SP-DAEPEG 后选择、切换业务员，再清空两个控件。页面无可编辑的内部标识，出运单为空时保存禁用。',
    'Q1207-85':'默认、输入和清空搜索三种状态下，搜索框和新增按钮同高同排。桌面高 36 px，手机高 44 px，按钮文字保持一行。',
    'Q1207-86':'从入口用 Enter 开启弹窗，Tab、Shift+Tab 循环后按 Escape。遮罩消退，原入口重新获得焦点且中心可命中。',
    'Q1207-87':'从关闭按钮按 Shift+Tab 到创建按钮。底部按钮在可见范围内且中心可命中。Escape 退出后焦点返回新建盘点单。',
}
report = f'''# 2026-12-16 失败点复验

使用 ego-lite 在 localhost:8080 的 `{bundle}` 构建复验，账号为超级管理员，中文，上海时区。12 个原失败点共完成 36 次视口检查。截图按 1440×900、1280×720、390×844 排列。

出货空合同检查在当前标签页隔离提交请求后执行。杂费分摊仅操作选择器。用户、日程与盘点弹窗均通过键盘退出。复验业务写入 0 条。

| 缺陷 | 页面和路径 | 规范 | 结论 | 操作及实际结果 | 截图 |
| --- | --- | --- | --- | --- | --- |
'''
outcomes = {}
for key,rows in groups.items():
    assert len(rows)==3 and {tuple(r['view']) for r in rows}==screens
    source=original[key]
    defect=source['defect_id']
    images=[path for row in rows for path in proof(row)]
    reason=notes[defect]
    if defect=='Q1207-83':
        reason+=' 本次使用 '+rows[0]['source']['query']+'。'
    if defect=='Q1207-82':
        assert all(x['after']['border']==x['blur']['border']=='rgb(196, 61, 75)' for x in rows)
    if defect in ('Q1207-86','Q1207-87'):
        phone=next(x for x in rows if x['view'][0]==390)
        box=phone['reverse' if defect=='Q1207-87' else 'final']['box']
        assert 0<=box[1]<box[3]<=844
        reason+=f' 手机端目标纵向范围为 {box[1]:.1f} 至 {box[3]:.1f} px。'
    outcomes[key]=dict(route=key[0],id=key[1],defect_id=defect,page=source['page'],
                       result='通过',reason=reason,evidence=images,bundle=bundle)
    links=' · '.join(f'[图{i}]({file})' for i,file in enumerate(images,1))
    report+=f'| {defect} | {source["page"]} `{key[0]}` | {key[1]} | 通过 | {reason} | {links} |\n'
refresh=read(folder/'详情刷新返回.json')
assert {r['route'] for r in refresh}=={k[0] for k in groups if k[1]=='F05'}
report+='\n## 财务详情刷新后返回\n\n'
for row in refresh:
    assert row['result']=='通过' and row['build']==bundle
    images=proof(row)
    report+=f'- {row["route"]} · {row["source"]["query"]} · [刷新后的详情]({row["detailShot"]}) · [返回原查询]({row["backShot"]})\n'
report+='\n[出货必填](出货草稿.json) · [财务列表返回](财务返回.json) · [详情刷新](详情刷新返回.json) · [杂费关联](杂费关联.json) · [组织工具栏](组织工具栏.json) · [键盘焦点](焦点复核.json)\n'
totals=Counter()
files={}
confirmed=set()
for file in sorted(site.glob('B0*/matrix.json')):
    pages=read(file)
    for page in pages:
        for item in page['checks']:
            key=page['route'],item['id']
            if key in outcomes:
                result=outcomes[key]
                assert item['result']=='失败' and item['defect_id']==result['defect_id']
                item['result']='通过'
                item['reason']='2026-12-16 三档修复复验。'+result['reason']
                item['defect_retest']=dict(date='2026-12-16',bundle=bundle,result='通过',evidence='../'+ref+'复验报告.md')
                item['evidence']+=['../'+ref+f for f in ['复验报告.md',*result['evidence']]]
                confirmed.add(key)
            totals[item['result']]+=1
    files[file]=pages
assert confirmed==groups.keys()
assert totals==Counter({'通过':1198,'失败':0,'不适用':487,'未测':331})
summary=read(site/'ledger-summary.json')
summary['results']={s:totals[s] for s in summary['results']}
summary['latest_report']=ref+'复验报告.md'
summary['observed_bundle_after_login']=bundle
summary['latest_defect_retest']=dict(ids=sorted(notes),failure_points=12,result='通过',build=bundle,report=summary['latest_report'])
for file,data in files.items():
    write(file,data)
write(site/'ledger-summary.json',summary)
write(folder/'复验结论.json',list(outcomes.values()))
(folder/'复验报告.md').write_text(report)
prepend(site/'统一缺陷清单.md',f'''# 2026-12-16 出货、财务与移动布局复验

Q1207-82 至 Q1207-87 已修复。8080 构建 `{bundle}` 的 12 个原失败点均通过三档复验。全站通过 1198 项、失败 0 项、不适用 487 项、未测 331 项。

[复验结论及截图]({ref}复验报告.md)
''')
for file in ['验收报告.md','缺陷清单.md','逐项执行台账.md']:
    prepend(batch/file,'''## 2026-12-16 修复复验

Q1207-82 至 Q1207-87 的 12 个失败点均通过三档复验。下方保留修复前的记录。[复验报告和截图](复验/复验报告.md)
''')
print(totals)
