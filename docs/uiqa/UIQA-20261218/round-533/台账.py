from pathlib import Path
from collections import Counter
import json,os,re,sys,struct
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def save(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def get(n):return read(n+'.json')
def md(n,s):Path(n+'.md').write_text(s.strip()+'\n')
def shots(d):return list(dict.fromkeys(re.findall('screenshots/[^"\\s]+?\\.png',json.dumps(d,ensure_ascii=False))))
site=Path('../../UIQA-20261207')
key=lambda t:(t['route'],t['id'])
rows=get('目标');reg=[]
assert len(rows)==len(set(map(key,rows)))==29
for t in rows:
 t['previous_reason']=t.pop('reason');t.pop('result')
 t.pop('scope',None);t.pop('evidence',None);t.pop('observed',None)
def add(n,action,reason,record,defect=None,scope='三档双页',status='通过',extra=False):
 t=rows[n-1]
 if extra:
  t=dict(route=t['route'],id='D02',page=t['page'],batch=t['batch'],action='按业务名称或编号选择关联资料',expected='无需手填内部 ID，候选有效且正确回填。');reg.append(t)
 assert not t.get('result')
 proof=[]
 for name in record.split():
  obj=get(name)
  if name in ('附件表单','业务盘点','明细入口'):obj=[z for z in obj if z['route']==t['route']]
  if name=='边界建档':obj=[z for z in obj if z['route']==t['route']]
  proof.extend(shots(obj))
 proof=list(dict.fromkeys(proof));assert proof,(n,record)
 t.update(observed=action,reason=reason,scope=scope,result='失败' if defect else status,evidence=proof,records=record.split())
 if defect:t['defect_id']='Q1207-'+str(defect)
def hold(n,op,why,ds,scope='三档，部分核验'):add(n,op,why,ds,scope=scope,status='未测')
for f in ['主档-products','主档-suppliers','风险授信','停用回填','微额报价','样品对照','打样多币种','寄样与留样','入库拦截后','拦截后计划','尾差','提醒筛选','报销对照','口岸匹配','日历对照','接入状态','合同与出运','结算-FS-2N7HRN','结算-FS-YPAXJB']:
 x=get(f);assert len(x)==3 and all(t.get('done',True)for t in x),f
assert not any(x['start']['files']or x['end']['files'] for x in get('附件表单'))and len(get('附件表单'))==9
for x in get('微额报价'):
 assert all('USD 0.00'in x[k]['text']and 'PI-BTHC6A'in x[k]['text']for k in ['left','right'])
for x in get('停用回填'):assert x['back']['fields'][2][5]=='UIQA533 无地址停用货代'
for x in get('提醒筛选'):
 assert 'VD-35WPJD'in x['pending']['text'] and 'VD-35WPJD 已领用' not in ' '.join(x['late']['rows'])and '2026-12-03 待提醒' in ' '.join(x['now']['right']['rows'])
for x in get('尾差'):assert 'CNY 10.00'in x['left']['text']and 'CNY 4.00'in x['right']['text']and '25.00%'in x['right']['text']
add(1,'建档 UIQA533-P01，规格、型号为空，税率与退税率为零。刷新详情并对照列表。','规格、型号明确为未填，税率和退税率分别为 0%，未把缺失值当成零。','边界建档 主档-products')
add(2,'新建无联系人供应商 UIQA533-S01，对照列表与明细。','列表联系人为未维护，详情显示暂无联系人，未虚构联系人。','边界建档 主档-suppliers')
add(3,'先试空英文名，再建档 C 级零授信客户 UIQA533-C01，双页对照编辑与详情。','英文名必填，空值未建档。C 级、0.00 CNY 和风险备注正确回显。只判断零授信显示，未验证存量缺英文名客户。','边界建档 风险客户 风险授信 授信回填')
add(4,'创建 UIQA533-B01，设为停用且地址留空。重开详情、查看停用确认后取消，同时对照新建费用发票。','地址显示未维护，但已停用对象仍能再次进入停用确认，且可在新发票中选用，没有停用提示。','边界建档 主档-partners 重复停用 停用回填',136)
add(5,'对照 EC-BGU6DN 和 SP-XZ3RQ8，足额出货后再尝试生成 1 件草稿，取消并刷新。','2 件已全部计入，未出货数量和金额均为 0。字段完整时提示合同没有可出货数量，出货清单仍为 22 条。只验证越界拦截和余额，不代表存量超发记录。','合同与出运 出货复核',scope='桌面拦截，三档双页')
for n,code in [(6,'PC-BAG2EA'),(7,'QT-XCGPKR'),(12,'SR-77JA3W')]:
 t=rows[n-1];f='附件-'+t['route'][1:].replace('/','-')
 assert len(get(f))==3 and all(len(y['left']['files'])==3 and not y['right']['files'] for y in get(f))
 add(n,'在商品页点击 UIQA-C.png；并排查 '+code+' 详情及新建表单，滚到末段核对操作。','来源商品有 3 张图片，原图 640×480。该单据只展示商品信息，没有单据附件、原图或文件下载控件。结合当前单据类型及界面判定，打印、导出和商品原图不抵作该页通过。',f+' 附件表单 原图验证',status='不适用')
add(8,'对照 QT-XCGPKR 及其采购询价来源 PI-BTHC6A。','销售价 0.01 × 3 正确等于 0.03，但采购参考将合法正单价 0.0001 显示成 USD 0.00。','微额报价 报价精度',135)
add(9,'在询价登记表录入允许的最小正单价 0.0001，保存并刷新，核对报价比较、采购参考和出口报价。','输入精度为四位，回读各处显示 USD 0.00，没有低于显示精度的提示，无法与零报价区分。','报价精度 微额报价',135)
add(9,'打开已启用供应商 UIQA530-S-01，对照询价报价表单，输入档案编号失败后重试，再改用同一详情地址中的内部标识。','档案编号两次提示供应商不存在。保留相同名称和金额，替换为内部标识后才成功建立关联。','供应商报价 编号复核 起订量',134,'桌面双页，三档回读',extra=True)
hold(10,'用 PC-BAG2EA 两行生成 PIN-UIQA533-CD-01-01，双页对照合同。','12+18=30，2+3=5。该页收票没有实收金额字段，缺历史超收票数据，未发送或登记虚假税票。','开票登记 开票与采购')
add(11,'SM-S38VSW 留样 1 件，模拟登记 2 件，复查明细及列表。','提示样品留样数量不足，刷新后收 1、寄 0、留 1，事件未增加。仅核对不足拦截，不含历史负留样。','样品拦截 样品对照',scope='桌面拦截，三档双页')
add(13,'打开 SR-77JA3W 并在第二页滚至经营总览样品费用。','CNY 10.25 和 USD 1.01 各自汇总，未直接相加，明细未申请。','打样多币种')
add(14,'对照 SD-VXBURB 的寄样费用明细、已审核合计和 SM-B876R3 留样。','草稿费用 USD 0.01、已审核 USD 0.00，有明确范围说明。草稿未扣减留样。','寄样与留样')
assert '样品留样数量不足'in get('样品拦截')['note']
assert '合同没有可出货数量'in get('出货复核')['note']
assert '货物检验全部通过后才能正式入库'in get('查验拦截')['hint']
assert '库存不足，不能造成非授权负库存'in get('普通出库')['msg']
assert '待审批'in get('普通出库')['line']and '待审批'in get('查验拦截')['row']
add(15,'将 QC-S49Z7A 查验不通过的模拟单 XP-IN-9USZ8E 交给审批人，走普通正式入库流程。','明确提示全部检验通过才能入库，单据仍待审批，没有入库流水。仅验证 QC 拦截，不含历史超收。','入仓提交 查验拦截 查验与入仓 入库拦截后',scope='桌面双角色，三档双页')
add(16,'在查验不通过的单据被拒绝入库前后，核对 IP-PC-5XG7QQ 的计划数与实际数，并对照已关闭计划。','拦截后 12 件待入、已入 0，数量未被错误回写。已关闭对照为 13 件计划和 13 件已入。未覆盖历史超计划记录。','查验与入库计划 入库拦截后 已入与计划')
add(17,'对照 OP-SP-2EFUKA 与出库单，核实普通出库被拦截后的数量，再核对已出库对象。','库存不足时计划 12 件、已出 0，计划未关闭。已关闭对照为 10 件计划和 10 件已出。未覆盖历史超出库。','出库与计划 拦截后计划 已出与计划')
add(18,'XP-OUT-QWXTMZ 正式出库申请 12 件，当前商品无余额，由审批人按普通方式审批。','未勾选负库存授权，页面提示库存不足。刷新后仍待审批，余额和出库流水未增加。','缺货提交 普通出库 拦截后计划',scope='桌面双角色，三档双页')
hold(19,'打开 UIQA532-FEE-01 和对应货代，核实已付、未付和付款申请。','实际支付 4.50，未付 0。21 张费用发票未发现历史超付。供应商发票与货代费用发票是不同业务，未混用。','货代与付款 业务盘点')
add(19,'新建费用发票，按 UIQA533-B01 搜索并选择已停用的货代，对照另一页的停用详情，取消。','停用对象仍作为可用候选，选中后回填名称，无停用标记或提示。未保存发票。','停用回填 主档-partners',136,extra=True)
add(20,'登记历史核销单 VD-35WPJD，再分别按已逾期、待提醒查询首表，同时核对财务报表的报关回单催收。','12 月 18 日核验，提醒日 12 月 3 日、有效期至 12 月 10 日，仍显示待提醒且已逾期筛不到。下方使用情况另有筛选。未登记退税。','历史核销 逾期回单 提醒筛选',137)
add(21,'对 SP-XZ3RQ8 手工分摊 CNY 3.33、3.33、3.34，逐笔重开，核对出货利润。','三笔合计 10.00，16.00 扣 2.00 成本和 10.00 杂费得 4.00，利润率 25%。','杂费项目 分摊明细 尾差',scope='桌面写入，三档双页')
add(22,'分别按 FS-2N7HRN、FS-YPAXJB 打开结算与展开利润项。','两张已锁定记录皆可查。当前仅有 locked，创建即锁定，无第二种状态或反结算入口。项目文档 17 第 5.5 节和 settlements/schemas.py 的 VALID_SETTLEMENT_STATUSES 可核对，跨状态部分无适用对象。','结算-FS-2N7HRN 结算-FS-YPAXJB',status='不适用')
add(23,'由模拟审批人驳回 UIQA532-RB-02。管理员在已驳回和全部列表分别查看该单。','申请金额 5.50 保留，两处均已驳回，确认付款不可用，未记为已支付。此处只核对驳回金额，不外推部分核付。','报销审批 报销对照',scope='桌面审批，三档双页')
add(24,'核对未匹配的 UIQA530-CD-01、导入批次及已匹配的 VD-T3MYKC 与核销页。','已导入与未匹配分列。同号已匹配记录关联核销单，该单已回单。','口岸匹配')
hold(25,'原生日历图标、键盘选择月初月末、状态下拉及边缘末项的实际点击。','状态选项全在视口并可点击，键盘日期正确。日历本体没有出现在网页截图和可访问树中，无法核实日历边缘命中。','日历对照')
for n in range(26,30):hold(n,'三档查看服务状态与开关，聚焦、Tab 和 Escape，未变更配置。','服务关闭，未获得全局开关操作授权。未签发令牌，未进入启用后的操作或确认弹窗。','MCP初态 接入状态')
assert all(t.get('result')and t['evidence']for t in rows+reg)
print(Counter(t['result']for t in rows),len(reg))
