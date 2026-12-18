"""在复验目录运行。仅核对已采集的界面证据，--write 写入汇总。"""
import json, os, re, sys, struct
from collections import Counter
from pathlib import Path
from datetime import datetime, timezone, timedelta

os.chdir(Path(__file__).resolve().parent)

def load(f):
    return json.loads(Path(f).read_text())

def save(f, data):
    Path(f).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')

def shots(data):
    return sorted(set(re.findall(r'screenshots/[^"\s]+?\.png', json.dumps(data, ensure_ascii=False))))

def links(data):
    return ' · '.join(f'[{Path(s).stem}]({s})' for s in shots(data))

site = Path('../../../UIQA-20261207')
base = '../UIQA-20261218/round-528/复验/'
bundle = 'index-B9FAeuR2.js'
views = [[1440,900],[1280,720],[390,844]]
ship, notices, first, retry = [load(x+'.json') for x in ['日期交叉','通知时间','首屏重试','列表重试']]
assert load('结束状态.json')['build'].endswith('/'+bundle)
for data in [ship, notices, first, retry]:
    for route in {x['route'] for x in data}:
        assert [x['view'] for x in data if x['route']==route]==views
    for x in data:
        assert x['build']==bundle and x['done']
        for s in shots(x):
            assert list(struct.unpack('>II',Path(s).read_bytes()[16:24]))==x['view']
assert len(shots([ship, notices, first, retry]))==81
for r in ship:
    assert r['width']==r['view'][0] and r['sourceDate']['txt']=='2026-11-25'
    assert [x['code'] for x in r['items']]==['SP-66Y9HW','SP-DAEPEG']
    for i,x in enumerate(r['items']):
        expected=['2026-12-18','2026-11-25'][i]
        assert all(x[k]['hit'] for k in ['head','headAgain','line','reload','planned','notice'])
        assert expected==x['head']['txt']==x['headAgain']['txt']==x['planned']['txt']
        assert x['code'] in x['notice']['txt'] and expected in x['notice']['txt']
        assert x['line']['txt']==x['reload']['txt']==r['sourceDate']['txt']
        for v in (x['detail'],x['refreshed']):
            assert '合同计划出运日' in v['txt'] and '本次计划出运日\n'+expected in v['txt']
            assert x['code'] in v['txt'] and ('已审批' if i else 'UIQA528-SP-01') in v['txt']
for r in notices:
    assert r['width']==r['view'][0] and r['unread']==r['unreadAfter']=='76'
    assert len(r['messages'])==88 and len(r['bell'])==len(r['last'])==5
    assert '2026/12/17 09:00' in r['detail']['body']
    for x in r['messages']+r['preview']+r['bell']+r['last']:
        dt=datetime.fromisoformat(x['iso'])
        if dt.tzinfo is None:
            dt=dt.replace(tzinfo=timezone.utc)
        assert x['display']==dt.astimezone(timezone(timedelta(hours=8))).strftime('生成于 %Y-%m-%d %H:%M')
        assert x['overflow']<=1
    for pair,day,msg in zip(r['pairs'],['18','17'],['已逾期 1 天','还剩 0 天']):
        stamp=pair['stamp']
        assert stamp['visible'] and stamp['display']==f'生成于 2026-12-{day} 09:00'
        assert 'QC-YWXN9M' in stamp['body'] and msg in stamp['body']
    assert r['preview'][0]['display']==r['bell'][0]['display']==r['messages'][0]['display']
    assert r['preview'][0]['visible'] and r['bell'][0]['visible'] and r['last'][-1]['visible']
    assert r['last'][-1]['display']=='生成于 2026-12-17 09:10'
assert len(first)==len(retry)==6
for r in first+retry:
    is_first='before' in r
    before,after=(r['before'],r['restored']) if is_first else (r['filter'],r['recovered'])
    assert '加载失败' in r['failed']['body'] and '加载失败' not in after['body']
    assert before['tables'][0]['rows']==after['tables'][0]['rows'] and after['tables'][0]['rows']
    if is_first:
        assert not r['failed']['tables'][0]['rows']
    else:
        assert r['code']==r['field'] and r['code'] in after['tables'][0]['rows'][0]

def verdict(route, item, defect, reason, proof):
    return dict(route=route,id=item,defect_id=defect,result='通过',bundle=bundle,views=views,reason=reason,evidence=shots(proof))
passed=[
    verdict('/sales/shipments','D08','Q1207-113','复用初验已保存的 SP-66Y9HW，三档从列表打开再刷新，单号、草稿标识、本次计划出运日 12 月 18 日保持一致，合同计划出运日独立标为 11 月 25 日。未再次创建。', [x['items'][0] for x in ship]),
    verdict('/sales/shipments','F01','Q1207-113','出货列表、本次计划与提醒日期一致，商品行明确标为合同计划出运日，与 EC-F8D7RX 对应。另查 SP-DAEPEG 同日对照。',ship),
    verdict('/workspace/notifications','F01','Q1207-114','QC-YWXN9M 两条时效文案分别标注 12 月 18 日和 17 日 09:00。工作台预览和铃铛也可识别生成时间，未读数未变。',notices)]
bykey={(x['route'],x['id']):x for x in passed}
source=load('../逐项结果.json')
extra=load('../新增回归.json')
assert {(x['route'],x['id'])for x in source+extra if x['result']=='失败'}==set(bykey)
for x in source+extra:
    key=(x['route'],x['id'])
    if key in bykey:
        y=bykey[key]
        x.update(initial_result=x['result'],initial_reason=x['reason'],result='通过',reason=y['reason'],retest_bundle=bundle)
        x['evidence']+=['复验/'+s for s in y['evidence']]
assert Counter(x['result']for x in source)==Counter(通过=4,未测=172)
counts=Counter()
files={}
seen=set()
for f in site.glob('B0*/matrix.json'):
    data=load(f)
    for pg in data:
        for row in pg['checks']:
            key=(pg['route'],row['id'])
            if key in bykey:
                y=bykey[key]
                assert row['defect_id']==y['defect_id']
                assert row['result']=='失败' or row.get('defect_retest',{}).get('bundle')==bundle
                row.update(result='通过',reason='2026-12-18 UIQA528 复验。'+y['reason'],defect_retest=dict(date='2026-12-18',result='通过',bundle=bundle,evidence='../'+base+'复验报告.md'))
                row['evidence']=list(dict.fromkeys(row['evidence']+['../'+base+s for s in ['复验报告.md',*y['evidence']]]))
                seen.add(key)
            counts[row['result']]+=1
    files[f]=data
assert seen==set(bykey) and counts==Counter(通过=1350,失败=0,不适用=494,未测=172),counts
print(counts, '81 张复验截图验证完成')
if '--write' not in sys.argv:
    sys.exit()
save('复验结论.json',passed)
save('../复验后逐项结果.json',source)
save('../复验后新增回归.json',extra)
for f,data in files.items():
    save(f,data)
summary=load(site/'ledger-summary.json')
stats=dict(通过=4,失败=0,不适用=0,未测=172)
summary.update(results={**counts,'失败':0},latest_standard_results=stats,latest_standard_after_retest=stats,latest_standard_additional_failures=0,latest_report=base+'复验报告.md',observed_bundle_after_login=bundle,latest_defect_retest=dict(ids=['Q1207-113','Q1207-114'],failure_points=3,build=bundle,result='通过',report=base+'复验报告.md',business_writes=0))
save(site/'ledger-summary.json',summary)
s='# 三档截图索引\n\n按视口列出 81 张复验原图。\n'
for v in views:
    s+=f'\n## {v[0]} × {v[1]}\n\n'
    for name,group in [('出货日期',ship),('通知时间',notices),('首屏重试',first),('筛选重试',retry)]:
        s+=f"**{name}**\n\n"+links([x for x in group if x['view']==v])+'\n\n'
Path('截图索引.md').write_text(s.strip()+'\n')
def prepend(f,link):
    original=f.read_text()
    if original.startswith('## 2026-12-18 UIQA528 复验完成'):
        return
    f.write_text(f"""## 2026-12-18 UIQA528 复验完成

Q1207-113、Q1207-114 涉及的 3 项失败均在 8080 新构建通过三档复验。原 176 项现为通过 4、未测 172，另查的 2 项已恢复通过。全站累计通过 1350、失败 0、不适用 494、未测 172。下方保留初验记录。[复验报告与证据]({link}复验报告.md)

---

"""+original)
prepend(site/'统一缺陷清单.md',base)
for n in ['验收报告','统一缺陷清单','逐项执行台账','结果矩阵']:
    prepend(Path('../'+n+'.md'),'复验/')
