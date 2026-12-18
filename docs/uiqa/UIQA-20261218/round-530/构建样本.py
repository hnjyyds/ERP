"""准备离线合成值和无害上传文件。不写入应用、账号或数据库。"""
from pathlib import Path
from decimal import Decimal
from datetime import date,timedelta
import csv,json,hashlib,os
os.chdir(Path(__file__).resolve().parent)
target=Path('测试数据')
target.mkdir(exist_ok=True)
fixtures=Path('../../UIQA-20261117-05/fixtures')
def write(name,data):
 (target/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def table(name,headers,data):
 with (target/name).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f,quoting=csv.QUOTE_ALL,lineterminator='\n')
  w.writerow(headers)
  w.writerows(data)
def two(n):return f'{n:.2f}'
def k(t,i):return f'UIQA530-{t}-{i:02d}'
def day(n):return (date(2026,12,18)+timedelta(days=n)).isoformat()
with (fixtures/'UIQA-product-paging.csv').open(encoding='utf-8-sig') as f:
 header=next(csv.reader(f))
assert header==['code','cn_name','en_name','specification','model','customs_code','tax_rate','rebate_rate','package_info','unit']
products=[];entities=[];chain=[];flat=[]
for i in range(1,22):
 code=k('P',i)
 products.append([code,f'UIQA530 验收围巾 {i:02d}',f'UIQA530 Sample Scarf {i:02d}',f'{149+i}×70 cm',f'M{i:02d}','0000000000','0','0','隔离验收，不对外交易','pcs'])
 for t,label in [('C','客户'),('S','供应商'),('B','货代')]:
  entities.append([k(t,i),label,f'UIQA530 测试{label} {i:02d}',f'UIQA530 Demo {t} {i:02d}','中国',f'QA{i:02d}',f'{t.lower()}{i:02d}@example.invalid'])
 qty=9+i
 price=Decimal('10.25')+Decimal(i-1)/100
 cost=Decimal('6.12')+Decimal(i-1)/100
 income=price*qty;purchase=cost*qty;fee=Decimal('3.50')+i
 refund=Decimal('0.50');misc=Decimal('1.25')
 margin=income+refund-purchase-fee-misc
 status=['草稿','待审批','已审批'][(i-1)%3]
 fields=dict(组号=k('CASE',i),商品=code,供应商=k('S',i),客户=k('C',i),货代=k('B',i),币种='CNY',数量=qty,单位='pcs',销售单价=two(price),采购单价=two(cost),销售金额=two(income),采购金额=two(purchase),费用=two(fee),杂费=two(misc),退税=two(refund),预期毛利=two(margin),合同日=day(-14),计划日=day(i%3-1),单据目标状态=status)
 # 编号仅供标记。系统自动分配的主键须从前端成功回执读取，不能填入伪造关联。
 documents=[]
 def doc(t,module,source,**values):
  marker=k(t,i);documents.append(dict(测试标识=marker,业务=module,关联标识=source,输入参考=values))
  return marker
 ec=doc('EC','出口合同',fields['客户'],数量=qty,单价=two(price),计划出运日=day(2))
 pc=doc('PC','采购合同',fields['供应商'],数量=qty,单价=two(cost),预交日=day(-6))
 sp=doc('SP','出货明细',ec,计划出运日=day(3),数量=qty,船名航次=k('SHIP',i))
 qc=doc('QC','QC 中心 / 我的 QC 任务',pc,排期=day(i%3-1)+' 09:00',负责人='当前验收员',目标状态=['待查验','查验中','已完成'][(i-1)%3])
 doc('FU','跟单中心',pc,基准日=day(-14))
 ip=doc('IP','入库计划',pc,计划日=day(-6),数量=qty)
 doc('IN','入仓',ip,前提=qc,数量=qty,计划日=day(-6))
 op=doc('OP','出库计划',sp,计划日=day(2),数量=qty)
 doc('OUT','货物出库',op,数量=qty,计划日=day(2))
 doc('BR','收款管理',ec,付款人=fields['客户'],金额=two(income))
 doc('INV','付款管理',pc,供应商=fields['供应商'],金额=two(purchase))
 doc('FEE','付费管理',sp,合作方=fields['货代'],金额=two(fee),费用类型='货代费')
 doc('VD','核销退税',sp,可退税额=two(refund),回单号=k('CR',i))
 doc('FS','结算核算',sp,收入=two(income),采购=two(purchase),退税=two(refund),费用=two(fee),杂费=two(misc),毛利=two(margin))
 doc('RB','报销管理',fields['组号'],分类='差旅',金额=two(Decimal('2.75')*i),说明='隔离演示，无实际报销')
 doc('PORT','口岸数据',sp,报关单号=k('CD',i),回单号=k('CR',i),进出口='出口',商品名称=products[-1][1],报关金额=two(income))
 flat.append(list(fields.values()))
 chain.append(dict(**fields,业务单据=documents))
table('商品导入.csv',header,products)
table('往来资料填写参考.csv',['测试编号','类型','中文名','英文名','国家','联系人','模拟邮箱'],entities)
table('业务链核对表.csv',list(fields),flat)
write('业务链.json',chain)
docs=[doc for case in chain for doc in case['业务单据']]
assert len(docs)==len(set(d['测试标识']for d in docs))==21*16
assert all(Decimal(c['预期毛利'])==Decimal(c['销售金额'])-Decimal(c['采购金额'])-Decimal(c['费用'])+Decimal(c['退税'])-Decimal(c['杂费'])for c in chain)
cases=[
 ('商品资料','零税率及缺失规格','税率 0%，规格留空','0% 与未维护区分'),
 ('供应商资料','缺失联系人','联系人为空','不虚构联系人'),
 ('客户资料','无英文名','英文名留空','中文名仍可辨认'),
 ('合作伙伴','停用且无地址','停用，未维护地址','已选历史记录可辨认，不自动用于新增'),
 ('出口合同','已出货超过数量','合同 10 件，历史出货 11 件','超出 1 件，避免静默截断'),
 ('出口报价','零额及舍入','3 件，单价 0.01','合计 0.03'),
 ('采购询价','报价为空与零报价','未报价及已报价 0.00 对照','两种状态不混用'),
 ('开票通知','超收票','应收 100.00，已收 120.00','超额 20.00'),
 ('QC 中心','不良比例','查验 10 件，不良 2 件','20%，不能重复乘百'),
 ('我的 QC 任务','存在未关闭异常','外观不良 2 件，未关闭 1 条','异常项与不良数量分开'),
 ('样品登记','负留样','收样 3 件，历史寄出 4 件','差额 1 件，禁止实际超寄'),
 ('打样管理','多币种费用','CNY 10.25，USD 1.01','按币种分别汇总'),
 ('寄样管理','费用审核前后','运费 10.25，已审核 0.00','总额和已审核分开'),
 ('入仓','计划超收','计划 10，实收 12','多收 2，不隐藏'),
 ('入库计划','已入超计划','计划 10，已入 12','超入 2'),
 ('出库计划','已出超计划','计划 10，已出 11','超出 1'),
 ('货物出库','负库存','余额 1，拟出 2','普通出库不可越过库存校验'),
 ('付费管理','超付','费用 20.00，历史已付 25.00','超付 5.00'),
 ('核销退税','超额退税','可退 10.00，历史已退 11.01','超额 1.01'),
 ('杂费管理','分摊差额','10.00 分为 3.33、3.33、3.34','合计 10.00，无尾差'),
 ('报销管理','核付差额','申请 21.50，核付 20.50','差额 1.00'),
 ('口岸数据','回单未匹配','报关单 UIQA530-CD-01，未关联回单','未匹配与已导入分别说明')]
assert [x[0]for x in cases]==[t['page']for t in json.loads(Path('覆盖矩阵.json').read_text()) if t['id']=='F04']
table('异常边界对照.csv',['页面','场景','离线对照输入（不可导入）','核验预期'],cases)
manifest=[]
for name in ['UIQA-A.png','UIQA-B.png','UIQA-C.png','UIQA-unsupported.txt','UIQA-oversize.png']:
 f=fixtures/name
 manifest.append({'文件':os.path.relpath(f,target),'字节':f.stat().st_size,'SHA256':hashlib.sha256(f.read_bytes()).hexdigest()})
write('附件测试集.json',manifest)
print(len(products),len(entities),len(docs),len(cases),len(manifest))
