from pathlib import Path
from collections import Counter
from datetime import datetime
import json,os,re,sys,struct
os.chdir(Path(__file__).resolve().parent)
def read(f):return json.loads(Path(f).read_text())
def save(f,data):Path(f).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
cache={}
def g(n):
 if n not in cache:cache[n]=read(n+'.json')
 return cache[n]
def shots(x):return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+?\.png',json.dumps(x,ensure_ascii=False))))
def k(x):return x['route'],x['id']
def grouped(n,r):return [x for x in g(n)if x.get('done') and x.get('build')==build and x['route']==r]
def three(n,r):
 z=grouped(n,r)
 assert [x['view']for x in z]==views,(n,r,len(z))
 return z
views=[[1440,900],[1280,720],[390,844]]
build='index-CFy18dfB.js'
root=Path('../../UIQA-20261207')
prefix='../UIQA-20261218/round-532/'
checks=g('覆盖矩阵')
assert len(checks)==len(set(map(k,checks)))==99
assert set(map(k,checks))=={k(t)for t in g('../round-531/复验后逐项结果')if t['result']=='未测'}
defs={};reg=[]
for f in sorted(root.glob('B0*/matrix.json')):
 for p in read(f):
  for c in p['checks']:
   defs[p['route'],c['id']]=dict(route=p['route'],page=p['page'],batch=f.parent.name,**{q:c[q] for q in ['id','action','expected']})
assert len(defs)==2016
def put(r,c,op,reason,proof,issue=None,scope='三档',result='通过'):
 t=next((x for x in checks if k(x)==(r,c)),None)
 if t is None:
  t=defs[r,c].copy();reg.append(t)
 assert 'result' not in t and (proof or result=='未测'),(r,c)
 t.update(result='失败' if issue else result,reason=reason,observed=op,scope=scope,evidence=shots(proof))
 if issue:t['defect_id']='Q1207-'+str(issue)
def paged(file):
 for t in g(file):
  if not t.get('done'):continue
  x=t['turns'][0]
  a,b,c,d=[x[s]['tables'][x['index']]['rows']for s in ['before','first','last','reset']]
  print(t['route'],t['view'][0],[len(v)for v in [a,b,c,d]],a==b+c,a==d,x['pre']['row'])
if __name__=='__main__':
 for s in ['单据分页','联动分页','任务分页','出货分页','其他分页']:
  if Path(s+'.json').exists():paged(s)
usr='/organization/users';rb='/finance/reimbursements';br='/finance/receipts'
put(usr,'A06','从启用切到停用账号并查看账号、角色，再回到启用账号。','停用验收审批员可查，标题、详情和停用状态一致。',g('状态对照'))
put(usr,'C08','按名称切换测试账号并对照账号、部门和启停。','两位用户的名字、角色及启停均与目标对应，切回后无串项。',g('状态对照'))
put(usr,'D08','保留默认头像新增测试审批人，重试，再改用合成图片上传并保存。','默认头像时两次只提示组织管理数据无效，同一账号上传自定义头像后成功。',['screenshots/invalid-account-1440.png',g('新账号列表')],125,'1440×900')
for r in [br,rb]:
 data=[a for a in g('财务样本')if a['route']==r];assert len(data)==21 and all(a['done'] for a in data)
 put(r,'D08','逐笔登记并查成功回执，刷新后核对列表和首、中、尾三笔详情。','21 个独立编号，按顺序增加，回读单号和金额一致。'+('水单保持待认领。' if r==br else '报销已送测试审批员。'),[data[0],data[-1],three('财务回读',r)],scope='桌面录入，三档回读')
contracts=g('审批回执')
assert len(contracts)==len({x['code']for x in contracts})==42 and all('已审批'in x['result']for x in contracts)
for i,m in enumerate(['采购','出口']):
 a=g(m+'审批回读')['info']['tables'][0]['rows'];assert len(a)==21 and all('已审批'in y for y in a)
assert all(len(g('联动')[i]['info']['tables'][0]['rows'])==21 for i in (0,1))
put('/sales/contracts','A02','指派审批人打开出口合同，审批，返回列表并刷新，比较审批反馈和记录。','授权审批完成后同屏出现“已审批出口合同”和“您没有权限执行该操作”，未指出受限的是何操作。刷新后 21 张均已审批。',[g('首张出口'),contracts[-1],g('出口审批回读')],128,'1440×900，测试审批员')
def paginate(file,r,issue=None,why=''):
 ds=three(file,r)
 for t in ds:
  x=t['turns'][0];a,b,c,d=[x[s]['tables'][x['index']]['rows']for s in ['before','first','last','reset']]
  assert len(a)==21 and len(b)==20 and a==b+c==d,(r,len(a))
 put(r,'C06','将 50 条改为 20 条，查看第二页，恢复 50 条。核对各页合并行序及末行位置。','21 行拆为 20＋1，顺序及还原一致。'+why,ds,issue,'三档，手机页容量在宽屏预设')
paginate('单据分页',rb)
paginate('单据分页',br,126,'1280 宽末行在 y=18～62，被固定页头覆盖。390 宽时位于 y=-87～-26，需向上滚动找回。')
ip='/warehouse/inbound-plans';io='/warehouse/inbound-orders';qc='/quality/inspections';qt='/quality/tasks';sp='/sales/shipments';fu='/purchase/followup'
for r in [ip,fu]:paginate('联动分页',r)
for r in [qt,qc]:
 paginate('任务分页',r)
 files=three('双页凭证',r)
 for x in files:
  assert len(x['files'])==2 and all(a['size'][:3]==['image/png',640,480]for a in x['files'])
  assert 'UIQA-A.png' in x['detail']['body']and 'UIQA-B.png'in x['detail']['body']
 put(r,'E06','从已完成任务进入详情，刷新，在新标签中逐张点击文件名。','两份文件均为 PNG，红色 A、绿色 B，尺寸 640×480，手机显示 390×292。两个入口指向同一查验详情。仅验证有权用户的查看操作。',files)
 put(r,'E02','打开首图，完成查验后分别由两个入口重新进入同一编号并刷新。','QC-YEN367 显示查验通过、10 pcs、0 不良和两条可读文件名，原图按比例打开。',[g('首张查验'),files])
up=g('图片上传')
put(qt,'E01','在登记结果弹窗通过系统选文框加入合成 PNG，打开首张后保存。','文件名显示，原图可打开。查验完成后详情仍有两张凭证。',[up,g('首张查验')],scope='桌面上传，三档详情')
put(qt,'E04','先加 A，再加 B，完成查验并重开。','逐张追加有效，保存后 A、B 顺序和数量保留。单选文件控件，没有主图、排序或删除操作。',[up,three('双页凭证',qt)],scope='桌面上传，三档详情')
put(qt,'E03','查看登记表的附件和保存后文件名操作。','凭证为追加式单文件选择和原图链接，无点击缩略图替换约定。',up,result='不适用',scope='桌面')
put(sp,'D03','选 EC-UH6NUT 填数量 1，改选 EC-WMTPCX，再点清空。','合同和客户切换正确，清空后合同 A 数量仍保留上一客户填写的 1。再次选其他客户时可能沿用，未跨客户提交。',three('出货切换',sp),129)
paginate('出货分页',sp)
put(usr,'F01','对照中文时区设置、创建时刻与刷新后用户详情的时间。','设置为上海 UTC+8，两名用户实际创建于 18:37 和 18:47，账号详情却显示 10:37 和 10:47，均相差 8 小时。',[g('原账号'),g('新账号列表'),g('状态对照')],127)
put(rb,'D09','登记首张报销前断网，恢复后慢速单击提交并检查刷新数量。','网络错误时表单完整，慢速提交显示加载，恢复后只登记一张。未尝试重复真实扣款。',g('财务样本')[0],scope='1440×900')
put(fu,'D08','审批 21 张采购合同后检查随单生成的计划，刷新后进入 PC-FWJFPW 并核查 QC 节点。','21 张采购合同对应 21 个计划。QC 查验完成后节点完成数从 21 增到 22，详情日期及来源可查。验证自动建档与回写。',[g('联动')[0],g('操作条件')[1],g('首张查验')],scope='桌面联动，三档列表')
paid=three('报销终态',rb)
put(rb,'C08','依次点选 02 和 01，滚至审批与付款区。','02 待审批 5.50 元，01 已付款 2.75 元。三档均可查看对应审批人和金额。',paid)
put(rb,'F05','从登记、转交测试审批员、独立审批到模拟付款，再按报销单号回查。','UIQA532-RB-01 的 CNY 2.75 从待审批到已审批再到已付款，终态只读。',[g('财务样本')[0],g('报销审批'),g('付款回执'),paid],scope='桌面流转，三档回查')
iv=three('入仓校验',io);ino=g('首笔入仓')
put(io,'D02','在采购订单号搜索两个计划，检查入库日期、仓库与原库位经办人。','按 PC-FWJFPW、PC-PXXF6Q 选择，显示采购单号、计划日期和公司仓库，切换时清除前单填值。',iv)
put(io,'D04','选择采购计划、填库位，留空经办人后点击生成。','原生必填拦截并聚焦。字段无星号、常驻提示、红框及 aria-invalid。',iv,131)
put(io,'D05','提交空经办人后按 Tab 移焦再补填。','移焦后仍无就地错误。原生 invalid 从真变假，边框颜色始终为 rgb(223,227,232)。',iv,131)
put(io,'D07','切换两张采购订单，临时输入经办人，Escape 后重新进入。','重开后恢复首份来源且库位、经办人清空。未保存的值没有串到另一张。',iv)
put(io,'D09','录入 UIQA532-A01，阻断当前标签联网，恢复后慢速重试。','失败后字段保留，提示网络异常。恢复期间有加载指示，最终只新增 XP-IN-383Z7V 一单。',ino,scope='1440×900')
put(br,'C08','给 BR-393TBE 认领后重开，再对照 BR-3P2ZC4。','首笔已认领，第二笔待认领，金额分别为 102.50 和 112.86 元。未分摊。',[g('水单认领'),three('水单状态',br)])
qtforms=three('QC切换',qt)
put(qt,'D02','分别开始 02 与 03 查验，进入登记结果，逐项比对关联商品、数量与单位。','两笔正确带出围巾 02、03，数量依次为 11、12 pcs。',qtforms)
put(qt,'D06','从结论滚至明细、凭证与底部提交区，定位按钮中心并退出。','六次表单底部操作均能命中，三个视口的按钮下缘分别约 821、663、772 像素。',qtforms)
put(qt,'E05','先加 PNG，再选 TXT。换一张任务三档重测不支持的文件，检查错误位置并移焦。','TXT 被拒绝，原 PNG 和备注保留。错误在视口顶部短暂显示，查验图片字段旁没有就地提示。',[up,three('凭证错误',qt)],130)
put(io,'D08','输入测试库位并生成入库草稿，重新打开列表和详情，对照审批前后数量。','XP-IN-383Z7V 从草稿到已审批，合同 PC-FWJFPW，10 pcs，库位 UIQA532-A01，可用库存增至 10。',[ino,g('入仓提交'),g('入仓审批')],scope='桌面双角色')
put(io,'F05','指定拥有入库查看和审批权的同部门测试人员，点击其通知。复核数据范围，再补两项计划查看权。','审批人可以被指派但点击通知见权限错误，列表空白。仅调整数据范围无效。恢复本部门后补充查看入库、出库计划权限才可审批。',[g('审批通知跳转'),g('审批范围结果'),g('计划权限'),g('入仓审批')],132,'桌面双角色')
op='/warehouse/outbound-plans';oo='/warehouse/outbound-orders'
for r,name,a,b in [(ip,'入库计划','排入','已排库位'),(op,'出库计划','排出','待安排')]:
 states=three(name+'状态',r)
 assert all(all(c['matched']for c in x['checks'])for x in states)
 put(r,'C08','在列表打开已关闭计划，返回后再进入另一张计划。','已关闭及'+b+'的计划均可从对应记录打开，无空操作列。',states)
 put(r,'D08','选择公司仓库和 UIQA532-A01，安排经办人，保存后刷新并重开。',g(a)['code']+' 的已排库位状态持久，单据号、履约状态和回读一致。',[g(a),states],scope='桌面写入，三档状态核对')
for r,obj in [(ip,g('排入')),(op,g('出库计划')[0]),(oo,g('首笔出库'))]:
 assert obj['failed']['fields']==obj['form']['fields']
 put(r,'D09','填写有效来源，在当前标签模拟网络错误，恢复后限速重试。','断网提示保留字段，成功重试只产生一次结果，加载期间有等待指示。',obj,scope='1440×900')
for r in [ip,op,oo]:
 ds=three('仓库取消',r)
 assert all(any(f[5]=='UIQA532 取消值'for f in x['temp']['fields'])and all(f[5]!='UIQA532 取消值'for f in x['again']['fields'])for x in ds)
 put(r,'D07','新增界面输入临时经办人、滚动，按 Escape，再重开核对。','三次重开都没有保留未提交的经办人，未发现滚动遮挡。无单独的历史编辑模式。',ds)
put(oo,'D08','按已排位计划保存草稿，刷新进详情，由另一账号审批，两标签对照入出库库存。','XP-OUT-5SYNN6 对应 SP-E3S5WZ 和 10 件围巾，库位 UIQA532-A01。终态已出库，入、出两页流水各 10 件，可用均为 0。',[g('首笔出库'),g('出库核对'),g('出库审批'),g('XP-IN-383Z7V库存'),g('XP-OUT-5SYNN6库存')],scope='桌面双角色')
for r,n in [(io,'补入库草稿终态'),(oo,'补出库草稿终态')]:
 d=three(n,r)
 assert all(all(y['matched']for y in x['checks'])for x in d)
 put(r,'C08','打开第一张已完成单据，再从列表看第二张草稿。','两种状态都能进入对应编号。对照首笔审批结果与第二笔草稿，没有跳入其他对象。',d)
pay='/finance/payments';fee='/finance/fees';tax='/finance/tax';st='/finance/settlement'
paginate('其他分页',op)
def financepg(file,r):
 xs=three(file,r)
 rows=[round(x['turns'][0]['pre']['row'][0])for x in xs]
 assert min(rows)<0
 paginate(file,r,126,'三个宽度下末行上缘 y 坐标依次为 '+str(rows)+'，翻页后需往上找回。')
for r in [pay,fee,tax]:financepg('其他分页',r)
for r,file,s in [(st,'结算建档','FS-JCSBSQ 对应 SP-E3S5WZ，已锁定，首单毛利 36.80 元。'),(tax,'核销建档','VD-T3MYKC 已领用，首单可退税 0.50 元。')]:
 d=three('财务三档',r);a=g(file)
 assert len(a)==21 and all(z['done']for z in a)
 assert all(a[0]['assigned']in e['after']['body']for e in d)
 put(r,'D08','按 21 个出运单逐张登记，核对系统编号、数量和回执，刷新后打开首单。',s+'共 21 张。',[a[0],a[-1],d],scope='桌面登记，三档详情')
for r in [io,oo]:paginate('收尾分页',r)
financepg('收尾分页',st)
for r,a,b,key in [(pay,'供应商发票','付款','INV'),(fee,'费用发票','付费','FEE')]:
 d=three('发票状态'+key,r);seq=g(a)
 assert len(seq)==21 and all(y['done']for y in seq)
 assert all('已付清'in x['checks'][0]['line']and '未付款'in x['checks'][1]['line']for x in d)
 put(r,'D08','逐笔保存 21 份模拟发票，刷新后核对首末行、关联单号与金额，再打开详情。','编号唯一，回执和刷新数量相符，首笔已审批，第二笔未付。',[seq[0],seq[-1],g(a+'复读'),d],scope='桌面登记，三档详情')
 put(r,'C08','在另一角色下审批首笔，分别查看首笔已付清与第二笔未付款的发票。','三档按编号进入正确对象，首笔已付清、第二笔未付款，未付字段与行一致。',[g(b+'审批回执'),d])
put(fu,'C08','手工登记首份测试合同的两个模拟样品节点，再分别从列表打开两张计划。','PC-FWJFPW 进行中 5/6，PC-PXXF6Q 已逾期 1/6，可查看各自任务和节点。',[g('跟单登记'),three('跟单状态',fu)])
msg=g('通知试验')
put('/workspace/notifications','D09','只对 XP-OUT-5SYNN6 的处理按钮模拟断网和慢速恢复。','断网提示后可重试，提交中仅当前操作禁用，刷新后该条已读，未读数 67 降至 66。',msg,scope='1440×900')
port=g('口岸匹配')
put('/finance/port-data','A06','使用核销单 VD-T3MYKC 导入同号测试回单，自动匹配，刷新后查已匹配行。','自动匹配 1 条，已匹配记录保留原编号、回单号、币种、金额与对应核销单。',[port,g('核销建档')[0]],scope='桌面匹配，三档列表')
rpt=three('报表来源','/finance/reports')
for x in rpt:
 assert all(a['code'] in a['detail']['body'] for a in x['items'])
put('/finance/reports','C08','从货款支付情况分别点击来源、来源单据、对应发票，再核对原始申请。','PR-YTC3HZ 已审批 61.20 元与 PR-MW4N4R 待审批 67.43 元下钻各自发票正确。',rpt)
issue=g('异常查验');fix=g('关闭异常')
put(qc,'E01','由不合格任务进入关闭异常，通过文件选择器上传两份模拟整改凭证。','A 和 C 都上传成功，刷新后保留原文件名且标为整改，打开均为 PNG。',fix,scope='1440×900')
put(qc,'E03','核实整改附件的编辑和历史记录操作。','只有新增文件和点击查看原图，没有点击缩略图替换的约定。',fix,scope='1440×900',result='不适用')
put(qc,'E04','加入 A，试选不支持的 TXT，再追加 C，保存并回到查验详情。','两张整改图按 A、C 留存，可继续添加。未提供主图、拖动排序和删除入口。',fix,scope='1440×900')
put(qc,'E05','有原凭证和关闭说明时选择不支持的文本。','原图及说明留存。不支持的 TXT 被拒绝，字段旁缺少就地错误说明，只有顶部短消息。',fix,130,'1440×900')
for r in [qc,qt]:
 put(r,'F04','在查验中录入 11 件中 1 件标签偏移，完成后分别查看任务、中心详情和入库判定。','QC-A5HEZG 结果不通过，11 件中 1 件不良，关闭异常后保留不通过。仅核对质量异常，没有制造财务异常。',[issue,fix],scope='1440×900')
put(qt,'D03','在同一张双商品查验中把异常关联商品从 01 切到 02，再切回并取消。','三档可切换。填写给 01 的问题描述在切到 02 后原样保留，未提示是否沿用。按跨商品误关联风险判失败，未提交，未证明已存数据串项。',[g('双行任务'),three('双行切换',qt)],133)
for t in checks:
 r,c=k(t)
 if r==br and c=='C06':
  t['evidence']+=shots(three('联动分页',br));t['reason']+='再次测试三档均复现，第二次桌面 y 为 -416。'
 if c=='F04' and r in (qc,qt):
  t['evidence']+=shots([a for a in g('核查单据')if a['route']==r])
 if r=='/finance/port-data' and c=='A06':t['evidence']+=shots(g('核查单据')[-1])
 if 'result'in t:continue
 if c=='F04':
  put(r,c,'核对隔离账套可见列表和已有明细中的异常样本。','该次扫描未找到能在两个位置核对的异常记录。未因正常金额和余额判通过，不为验收制造异常账务。',grouped('异常候选',r),scope='桌面现有记录',result='未测')
 if c=='C05':
  put(r,c,'对起止日期使用 Alt+下方向键，记录可见范围并退出。','原生日历面板未被浏览器截图和页面树捕获，无法核对边缘日期是否可点。',three('报表日期',r),result='未测')
 if c=='E06':
  z=grouped('核查单据',r)[0]
  put(r,c,'重开 '+z['line'].split()[0]+' 详情，检查页面底部和附件入口。','在这份单据上未取得可点击的原图或附件，未将打印文件、商品资料图片当成该页的附件。',z,scope='桌面详情',result='未测')
 if r==st and c=='C08':
  put(r,c,'检查所有 21 份结算和来源详情。','21 张均为已锁定。文档 17 记载结算创建即锁定，当前无第二状态。保留未测，未以单状态代替。',g('结算状态'),scope='桌面清单',result='未测')
