from pathlib import Path
from collections import Counter
from datetime import datetime
import json,re,struct,os
os.chdir(Path(__file__).resolve().parent)
def load(f):return json.loads(Path(f+'.json').read_text())
def save(f,d):Path(f+'.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def shots(x):return list(dict.fromkeys(re.findall(r'screenshots/[^"]+?png',json.dumps(x,ensure_ascii=False))))
def text(x):return ' '.join(x.split())
views=[[1440,900],[1280,720],[390,844]]
build='index-OHpWpsQ6.js'
pairs=load('双页实测')
plan=load('双页计划')
targets=load('覆盖矩阵')
assert len(pairs)==69 and len(plan)==23
values=[
('已审批|未回签|QA261112 测试客户|USD 512.50|2026-11-25','审批和回签状态、客户、金额及计划日相符。'),
('已生成合同|EC-5FW46R|QA261112 测试客户|USD 50.00|FOB Ningbo','生成状态、合同号、客户、金额和贸易条款相符。'),
('已报价|QA261112-P01|2026-11-12|RMB 2.50','询价日期、报价状态、商品和报价金额相符。'),
('已收票|QA261112 测试供应商|UIQA-20261117-04|CNY 0.01','收票状态、报关单号、供应商和金额相符。'),
('来样|QA261112 验收测试围巾','来样的产品及收样数 3 相符，另查寄出 1、留样 2。'),
('已完成|内部打样|QA261112 测试客户|2026-11-20','打样状态和要求完成日期相符，已完成的客户确认进度可见。'),
('已寄出|QA261112 测试客户|QA261112-MOCK|QA261112-NOT-SHIPPED|USD 0.00','寄送状态、客户、承运方、测试运单号及费用相符。'),
('已审批|PC-HR36RU|正式入库|2026-11-12|QA261112-A01','审批状态、采购合同、模式、日期、库位相符。'),
('已关闭|PC-HR36RU|采购入库|2026-11-12','关闭状态、合同、类型、计划日相符，计划数和明细均为 100。'),
('已关闭|SP-DAEPEG|成品出库|2026-11-12','关闭状态、来源、类型、计划日相符，计划数和明细均为 20。'),
('已出库|正式出库|SP-DAEPEG|2026-11-12|QA261112 测试客户','出库状态、来源、日期和客户相符，明细记录 20 pcs。'),
('已分摊|USD -20.00|超额分摊','状态及超额说明一致。两次 USD 60.00 分摊共 120.00，相对水单 100.00 差额为 -20.00。'),
('已付清|RMB 120.00|RMB 20.00|RMB 0.00','已付清、已付、超付和未付均一致。'),
('货代费|USD 20.00|USD 0.00','发票已付清，对应详情已付 USD 20.00、未付 USD 0.00，费用类型相符。'),
('已退税','核销单退税状态一致。列表可退和已退均为 USD 10.00，详情未退为 USD 0.00。'),
('QA261112 测试杂费|其他杂费|手工分摊|启用','按右侧项目编码输入框核对。项目名称、分类、分摊方式和启用状态相符。'),
('SP-DAEPEG|QA261112 测试客户|USD 188.00|91.7%','按结算单核对已锁定记录与利润核算表。收入 205 加退税 10 减成本 27 等于毛利 188，毛利率 91.7%。'),
('演示财务主管','已读通知审批通过，原单已付款，审批人相同，区分审批事件与付款进度。'),
('QA261112-CR01','回单号相同。口岸记录未匹配，核销使用情况已退税。两个字段含义不同，仅凭回单号不能确认匹配状态。'),
('2026-11-12|合同分摊|EC-F8D7RX|USD 60.00','同一水单、合同、日期，两侧都是 2 条 USD 60.00 分摊，合计 120.00。'),
('已审批|QA261112 测试客户|系统管理员|USD 512.50','已审批状态、客户、金额、人员名称相符。看板为申请人，合同为业务员，仅核对名称，不据此推定岗位。'),
('系统管理员','人员档案显示启用，QC-YWXN9M 详情负责人名称与档案一致。'),
('已结束','工作台日程与详情名称、开始时间和备注相符。结束时间为 12 月 17 日 13:00，12 月 18 日复核显示已结束。')]
results=[]
for i,(case,(fields,why)) in enumerate(zip(plan,values),1):
 data=[x for x in pairs if x['route']==case['route']]
 assert [z['view']for z in data]==views
 for x in data:
  assert x['done'] and x['sameList'] and x['build']==build and x['tabs']==['p1','p21']
  assert all(t[3]==x['view'] for t in x['simultaneous'])
  assert abs((datetime.fromisoformat(x['simultaneous'][0][0])-datetime.fromisoformat(x['simultaneous'][1][0])).total_seconds())<3
  for key in ['left','right']:
   side=x[key]
   full=text(side['body']+' '+' '.join(str(t[1]) for t in side['fields']))
   needed=fields.split('|') if i!=23 else ['2026-12-17','12:00','UIQA523 数据']
   absent=[q for q in [case['code'],*needed] if q not in full]
   assert not absent,(i,key,absent)
   if i==20:assert side['body'].count('USD 60.00')==2
   if key=='right':
    for token in {5:['3 1 2 pcs'],9:['100 pcs'],10:['20 pcs'],11:['20 pcs'],12:['USD 120.00'],14:['已付 USD 20.00','未付 USD 0.00'],15:['未退税 USD 0.00'],17:['USD 27.00','USD 188.00'],18:['已付款'],19:['已退税','VERIFY-WY9VXB'],22:['负责人 系统管理员'],23:['13:00']}.get(i,[]):assert token in full,(i,token)
   assert side['wide']<=x['view'][0]+1
  for f in shots(x):assert list(struct.unpack('>II',Path(f).read_bytes()[16:24]))==x['view']
 t=next(t for t in targets if t['id']=='F01' and t['route']==case['route'])
 results.append(dict(**t,code=case['code'],observed=f"两个独立标签页并开，左侧 {case['a']}，右侧 {case['b']}，对照 {case['code']}。",reason=why,scope='三档双页',evidence=shots(data),result='未测'if i==19 else '通过'))
print(Counter(x['result'] for x in results))
save('双页逐项结果',results)
md=['# UIQA530 · 跨页状态双标签对照','', '2026-12-18，ego-lite 空间 5 的 p1 与 p21。http://localhost:8080/ 构建 `'+build+'`。系统管理员，中文，上海时区。按本次约定，每项同时保留两个页面。左页定位原记录，右页打开对应详情、关联模块或展开结果，再切回左页检查原记录未变。两页最终同步读取，保留路径、时间、可见文案与控件回填。每项在 1440×900、1280×720、390×844 各核对一次。','', '23 个条款、69 组双页核对。22 项两页共有数据一致，口岸记录只核到同一回单号，缺少可直接对应的匹配状态。只判读两页可以核实的字段，未声明覆盖其他角色和所有四入口。', '', '|页面|样本|左页 → 右页|实测结果|判定|1440|1280|390|','|---|---|---|---|---|---|---|---|']
for case,t in zip(plan,results):
 data=[x for x in pairs if x['route']==case['route']]
 pics=[' · '.join(f'[{label}]({v[key]})' for key,label in [('leftShot','左'),('rightShot','右'),('endShot','末段')] if key in v) for v in data]
 md.append(f"|{t['page']}|{case['code']}|`{case['a']}` → `{case['b']}`|{t['reason']}|{t['result']}|"+'|'.join(pics)+'|')
md+=['','[执行前矩阵](页面覆盖矩阵.md) · [双页对象及预案](双页计划.json) · [原始记录](双页实测.json) · [逐项状态](双页逐项结果.json)']
Path('双页对照.md').write_text('\n'.join(md)+'\n')
