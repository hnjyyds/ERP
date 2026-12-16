from pathlib import Path
from collections import Counter, defaultdict
import json
import struct

folder = Path(__file__).resolve().parent
batch = folder.parent
site = batch.parents[1] / 'UIQA-20261207'
bundle = 'index-DW1BDKYn.js'
ref = '../UIQA-20261216/round-521/复验/'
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
for name in ['反向聚焦复查','出库可用性','跟单来源切换']:
    for r in read(folder/(name+'.json')):
        assert r['build']==bundle and r['result']=='通过' and not r.get('error'), (r['route'],r['view'])
        if r['id']=='D03':
            assert r['translation']=='通过' and '无匹配结果' in r['otherOptions']
            groups[r['route'],'A02'].append(r)
        elif r['id']=='G03':
            assert 'solid' in r['rechecked']['outline'] and r['reverse']['inside'] and r['rechecked']['hit'] and r['final']['hit']
            assert r['reverse']['name']==r['rechecked']['name'] and r['final']['name']==r['origin']['name']
            assert r['rechecked']['box'][1]>=0 and r['rechecked']['box'][3]<=r['view'][1]
        else:
            assert r['options']['disabledOption'] and r['end']['disabled'] and r['sameRows']
        groups[r['route'],r['id']].append(r)
original = {(x['route'],x['id']):x for x in read(batch/'逐项结果.json') if x['result']=='失败'}
assert len(original)==8 and original.keys()==groups.keys()
notes = {
    'Q1207-88':'键盘打开，关闭按钮上按 Shift+Tab，滚动稳定后焦点可见、中心可命中。Escape 退出后焦点返回原入口。',
    'Q1207-89':'原单对应的 OP-SP-DAEPEG 显示已关闭并禁选。默认显示选择出库计划，提示暂无可用计划，生成按钮禁用。关闭后列表记录未变。',
    'Q1207-90':'PC-HR36RU 选择 QC-8TXV57 后摘要自动回填。切换到 PC-3SAUGX 后来源与摘要清空，检索旧单号无匹配。再选回原合同和原单，直接清空合同后来源禁用且摘要为空。',
    'Q1207-91':'QC-8TXV57 候选显示供应商名称和中文“通过”。选择后来源和摘要均显示单号。',
}
report = f'''# 2026-12-16 新裴贸易 UIQA521 修复复验

ego-lite 在 localhost:8080 使用构建 `{bundle}`，中文、超级管理员。每个原失败点检查 1440×900、1280×720、390×844 三档，共 8 项、24 次视口判定。跟单 D03 和 A02 共享一条操作路径。每个页面与条款只计一次。

修复提交为 `7f96f83a` 和 `e1b8882f`。弹窗使用实际键盘路径，检测焦点框、控件坐标和中心命中，并在退出后复核入口。首轮发现采购询价的焦点框裁切，后续补充内侧轮廓与复选框样式。最终构建的货物出库 1440 档在容器重启时首次跳转连接重置，重新从列表进入并执行完整键盘路径后记录结果。

前端类型检查和构建通过。ESLint 无错误，原有 5 条 tabIndex 警告。首次并发运行 7 项失败，降低到 3 个测试进程后连续两次 59 个文件、542 个用例全部通过。最后一次调整只更改了复选框焦点样式，重新构建并在 8080 复测。

复验未新增业务写入。出库仅查看控件和退出弹窗，未点击生成或审批。有效计划、取消计划及混合列表由前端用例覆盖。跟单切换来源后退出，未回写。上轮创建的 3 条打样草稿仍保留。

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
    if defect=='Q1207-88':
        reason+=' 目标为“'+rows[0]['reverse']['name']+'”。各档焦点纵坐标范围（px）为 '
        reason+='、'.join(f"{r['view'][0]} 宽 {r['rechecked']['box'][1]:.1f}–{r['rechecked']['box'][3]:.1f}" for r in rows)+'。'
    elif defect=='Q1207-91':
        images=[r['optionShot'] for r in rows]
    outcomes[key]=dict(route=key[0],id=key[1],defect_id=defect,page=source['page'],
                       result='通过',reason=reason,evidence=images,bundle=bundle)
    links=' · '.join(f'[图{i}]({file})' for i,file in enumerate(images,1))
    report+=f'| {defect} | {source["page"]} `{key[0]}` | {key[1]} | 通过 | {reason} | {links} |\n'
report+='\n[焦点位置及命中](反向聚焦复查.json) · [出库生成状态](出库可用性.json) · [合同联动和中文候选](跟单来源切换.json)\n'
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
assert totals==Counter({'通过':1227,'失败':0,'不适用':488,'未测':301})
summary=read(site/'ledger-summary.json')
summary['results']={s:totals[s] for s in summary['results']}
summary['latest_report']=ref+'复验报告.md'
summary['observed_bundle_after_login']=bundle
summary['latest_defect_retest']=dict(ids=sorted(notes),failure_points=8,result='通过',build=bundle,report=summary['latest_report'])
for file,data in files.items():
    write(file,data)
write(site/'ledger-summary.json',summary)
write(folder/'复验结论.json',list(outcomes.values()))
(folder/'复验报告.md').write_text(report)
prepend(site/'统一缺陷清单.md',f'''# 2026-12-16 UIQA521 修复完成

Q1207-88 至 Q1207-91 共 8 个失败点在 8080 构建 `{bundle}` 通过三档复验。全站通过 1227 项、失败 0 项、不适用 488 项、未测 301 项。下方保留初验记录。

[复验结论及截图]({ref}复验报告.md)
''')
for file in ['验收报告.md','缺陷清单.md','逐项执行台账.md','已判定规范项.md']:
    prepend(batch/file,'''## 2026-12-16 修复复验

Q1207-88 至 Q1207-91 的 8 个失败点均已修复并通过三档复验。本批更新为 499 项通过、1 项不适用。下方保留原始记录。[复验报告和截图](复验/复验报告.md)
''')
print(totals)
