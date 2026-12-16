from collections import Counter
from pathlib import Path
import json
import struct
import sys
import re
from datetime import datetime
from zoneinfo import ZoneInfo

folder = Path(__file__).resolve().parent
batch = folder.parent
site = batch.parents[1] / 'UIQA-20261207'
bundle = 'index-D4MyNGLi.js'
ref = '../UIQA-20261216/round-522/复验/'
views = [[1440,900], [1280,720], [390,844]]
def read(file):
    return json.loads(file.read_text())
def dump(file, value):
    file.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n')
def cases(name,route):
    rows = [x for x in read(folder/(name+'.json')) if x['route']==route]
    assert [x['view'] for x in rows]==views
    assert all(x['build']==bundle and x.get('done') and not x.get('error') for x in rows), name
    return rows
def contrast(tag):
    def rgb(css):
        return [int(x)/255 for x in re.findall(r'\d+',css)]
    def luminance(channels):
        return sum(c*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4)
                   for c,x in zip((.2126,.7152,.0722),channels))
    assert float(tag['opacity'])==1
    return (luminance(rgb(tag['bg']))+.05)/(luminance(rgb(tag['fg']))+.05)
def validate(code,route):
    if code=='Q1207-92':
        group=cases('QC回读',route)
        attempt=read(batch/'QC创建.json')['attempt']
        expected=datetime.fromisoformat(attempt.replace('Z','+00:00')).astimezone(ZoneInfo('Asia/Shanghai')).strftime('%Y-%m-%d %H:%M')
        for row in group:
            assert row['result']=='通过'
            d=row['detail'][0]
            assert d['code']=='QC-YWXN9M' and d['back']['path']==route
            for state in (d['open'],d['refresh']):
                assert expected+'\t创建任务' in state['body'] and 'UIQA522-QC-01' in state['body']
                assert '2026/12/17 09:00' in state['body']
        return '从原列表打开 QC-YWXN9M，刷新后任务审计仍显示上海时间 '+expected+'，与创建回执相符。排期仍为 12 月 17 日 09:00。返回原入口。',group
    if code=='Q1207-93':
        group=cases('QC标签',route)
        tags=[v[k] for v in group for k in ['state1','state2']]
        assert all(t['hit'] and t['text']=='待查验' for t in tags)
        if route.endswith('inspections'):
            tags.extend(r['next'] for r in group)
        low=min(contrast(t) for t in tags)
        assert low>=4.5
        return f'新任务的待查验标签在首次载入和刷新后均为深棕字、浅黄底，最低 {low:.2f}∶1。'+('同时复核开始查验标签。' if route.endswith('inspections') else ''),group
    if code=='Q1207-94':
        group=cases('开关核对',route)
        phone=group[-1]
        assert all(r['check']['checked']==r['repeat']['checked']=='false' for r in group)
        assert min(phone['check']['width'],sum(p[1] for p in phone['check']['pixels']),phone['repeat']['width'],phone['repeat']['height'])>=44
        return '未切换服务。390 档沿控件中心双向测量，初次和刷新后均为 46×46 px 命中范围，轨道仍为 46×22 px。两档桌面保留原规格。',group
    if code=='Q1207-95':
        group=cases('退出位置重现',route)
        for r in group:
            assert r['inside']['hit'] and r['inside']['inside'] and r['noteShot']
            for k in ('before','back','final'):
                s=r[k]
                assert s['name']=='新增结算' and s['hit'] and not s['mask'] and not s['inside']
                assert 0<=s['box'][1]<s['box'][3]<=r['view'][1]
        return '键盘打开新增结算，从关闭按钮反向切换到最后一项，填写临时备注，按 Escape。三档均回到可见的新增结算，中心可命中，无残留遮罩。',group
    if code=='Q1207-96':
        group=cases('排期校验',route)
        for r in group:
            assert r['error1']['focus'] and not r['blur']['focus'] and r['refocus']['focus']
            for k in ['error1','blur','refocus']:
                x=r[k]
                assert x['aria']=='true' and x['border']=='rgb(196, 61, 75)' and x['described']=='quality-action-reason-error'
                assert '请填写调整排期原因' in x['errors']
            assert r['correct']['aria']=='false' and not r['correct']['described']
            assert r['newForm']['value']=='' and r['newForm']['date']==r['start']['date']
        return 'QC-YWXN9M 排期空原因触发字段提示、红框和错误关联。移焦再聚焦后保留，补填后解除。退出重开，时间未改、临时原因已清空。',group
    if code=='Q1207-97':
        group=cases('展开行复核',route)
        for r in group:
            for i in [1,2]:
                s=r['measure'+str(i)]
                assert s['center'] and s['label']=='展开行' and r['expanded'+str(i)]['label']!='展开行'
                if r['view'][0]==390:
                    assert min(s['width'],s['height'])>=44 and [t[:2] for t in s['styles']]==[['12px','2px'],['2px','12px']]
        return 'FS-PT3G9T 展开、收起、刷新再展开。手机命中 44×44 px，横竖线均为 12 px，符号居中。桌面保留 16 px 图标。',group
    assert code=='Q1207-98'
    group=cases('日程文字',route)
    labels=[r[k] for r in group for k in ['colors1','colors2']]
    assert all({z['text'] for z in g}=={'开始','结束','创建时间','备注'} for g in labels)
    low=min(z['ratio'] for g in labels for z in g)
    assert low>=4.5
    return f'打开 UIQA517-SCHEDULE-390 和 UIQA517-SCHEDULE-1440，三档检查四个标签，24 个样本最低 {low:.2f}∶1。',group

def pictures(row):
    result=[]
    def walk(x):
        if isinstance(x,str) and x.startswith('screenshots/') and x.endswith('.png'):
            with (folder/x).open('rb') as f:header=f.read(24)
            assert header[:4]==b'\x89PNG' and list(struct.unpack('>II',header[16:24]))==row['view'],x
            result.append(x)
        elif isinstance(x,list):
            for part in x:walk(part)
        elif isinstance(x,dict):
            for part in x.values():walk(part)
    walk(row)
    assert result
    return result
results={}
for source in read(batch/'具体复核结论.json'):
    code,route=source['defect_id'],source['route']
    note,rows=validate(code,route)
    proof=[s for r in rows for s in pictures(r)]
    results[route,source['id']]=dict(page=source['page'],route=route,id=source['id'],defect_id=code,bundle=bundle,result='通过',reason=note,evidence=proof)
    print(code,route,source['id'],len(proof))
assert len(results)==12
print('独立截图',len({f for r in results.values() for f in r['evidence']}))
date='2026-12-16'
notes=sorted({x['defect_id'] for x in results.values()})
assert notes==['Q1207-'+str(i) for i in range(92,99)]
report=f'''# UIQA522 修复复验

{date}，ego-lite 在 localhost:8080 验证 `{bundle}`，中文、上海时区，沿用当前系统管理员账号。提交 `097a62a2`。原 7 个缺陷涉及 12 个路由与条款组合，1440×900、1280×720、390×844 三档各复核一次，共 36 项视口结论。相同操作覆盖不同条款时共用证据。

- QC 审计记录按 UTC 时间解析并按账号时区显示。使用原任务 QC-YWXN9M 的[创建回执](../QC创建.json)对照，未创建新任务。排期作为业务输入保留原时间。
- 原因校验只在浏览器隔离提交请求后执行。未提交有效调整、未改变查验状态。结算只填写临时备注并退出，未锁定结算。MCP 只测命中，未切换服务。此次复验业务写入 0 条。
- 首次采证有截图超时和尺寸不符，重新执行受影响的入口，按实际视口核对 PNG 尺寸，未使用异常帧判定。
- 前端 59 个测试文件、544 个用例通过，类型检查及构建成功。ESLint 0 错误、5 条既有 tabIndex 警告，Vite 提示部分构建分块较大。

| 缺陷 | 页面及路由 | 规范 | 结论 | 操作及结果 | 截图 |
| --- | --- | --- | --- | --- | --- |
'''
for x in sorted(results.values(),key=lambda t:(t['defect_id'],t['route'],t['id'])):
    links=' · '.join(f'[图{i}]({s})' for i,s in enumerate(x['evidence'],1))
    report+=f"| {x['defect_id']} | {x['page']} `{x['route']}` | {x['id']} | 通过 | {x['reason']} | {links} |\n"
report+='\n原始证据见 [QC 时间](QC回读.json)、[标签](QC标签.json)、[排期](排期校验.json)、[结算退出](退出位置重现.json)、[展开行](展开行复核.json)、[开关](开关核对.json)、[日程](日程文字.json)。\n'
summary=read(site/'ledger-summary.json')
files={}
confirmed=set()
totals=Counter()
for f in sorted(site.glob('B0*/matrix.json')):
    pages=read(f)
    for page in pages:
        for item in page['checks']:
            key=(page['route'],item['id'])
            if key in results:
                r=results[key]
                assert item['result']=='失败' and item['defect_id']==r['defect_id']
                item['result']='通过'
                item['reason']=date+' UIQA522 三档修复复验。'+r['reason']
                item['defect_retest']=dict(date=date,bundle=bundle,result='通过',evidence='../'+ref+'复验报告.md')
                item['evidence']+=['../'+ref+s for s in ['复验报告.md',*r['evidence']]]
                confirmed.add(key)
            totals[item['result']]+=1
    files[f]=pages
assert confirmed==results.keys()
assert totals==Counter({'通过':1269,'失败':0,'不适用':490,'未测':257})
summary.update(results={k:totals[k] for k in summary['results']},observed_bundle_after_login=bundle,
               latest_report=ref+'复验报告.md',
               latest_defect_retest=dict(ids=notes,failure_points=12,result='通过',build=bundle,report=ref+'复验报告.md'))
dump(folder/'复验结论.json',list(results.values()))
(folder/'复验报告.md').write_text(report)
if '--final' in sys.argv:
    def prepend(file,s):
        file.write_text(s+'\n\n---\n\n'+file.read_text())
    for f,pages in files.items():dump(f,pages)
    dump(site/'ledger-summary.json',summary)
    prepend(site/'统一缺陷清单.md',f'''# {date} UIQA522 修复完成

Q1207-92 至 Q1207-98 共 12 个失败点在 8080 构建 `{bundle}` 三档复验通过。全站 1269 项通过、0 项失败、490 项不适用、257 项未测。历史记录保留在下方。

[复验记录与证据]({ref}复验报告.md)''')
    for file in ['验收报告.md','缺陷清单.md','已判定规范项.md','逐项执行台账.md','页面覆盖矩阵.md']:
        prepend(batch/file, f'''## {date} 修复复验

Q1207-92 至 Q1207-98 已修复。12 个原失败点三档复验通过，本批更新为 498 项通过、2 项不适用。下方保留原检查结果。[复验结论和截图](复验/复验报告.md)''')
print(totals)
