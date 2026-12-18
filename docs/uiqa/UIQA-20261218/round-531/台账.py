from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
exec(Path('核对.py').read_text())
reg=[]
def case(outcome,reason,proof,act,scope='三档',issue=None):
 t.update(result=outcome,reason=reason,observed=act,scope=scope,evidence=shots([base,proof]))
 if issue:t['defect_id']=issue
def fail(num,reason,proof,act,scope='三档'):case('失败',reason,proof,act,scope,f'Q1207-{num}')
def ok(reason,proof,act,scope='三档'):case('通过',reason,proof,act,scope)
def pending(reason,proof,act,scope='三档入口，缺目标场景'):case('未测',reason,proof,act,scope)
for t in checks:
 r,c,name=t['route'],t['id'],t['page']
 base=three('初始状态',r)
 more=grouped('关联来源',r)
 detail=grouped('关联文件',r)
 offline=grouped('提交中断',r)
 approver=grouped('审批前提',r)
 dep=grouped('审批前提','/purchase/contracts') if r.startswith(('/warehouse','/quality','/purchase')) else grouped('审批前提','/sales/contracts') if r=='/sales/shipments'else []
 proofs=[more,detail,offline,approver,dep]
 seen='检查列表、末段和当前可用入口'
 if more:seen+='，打开录入表单核对按钮和关联候选'
 if r=='/system/audit-logs':
  ok('同版 18531 为 0 行，18530 首屏 50 行。空白页说明系统自动记录，筛选无结果可清空，离线失败可重试，刷新仍为零记录。',g('零日志'),'两个账套分别打开审计页，在空白页查询、清空、隔离网络、恢复重试及刷新')
 elif r==port:
  if c=='C06':
   fail(118,'两张表均为 20＋1，编号和行序正确。点击第 2 页后唯一记录整体位于视口上方，三档均需主动向上找回。',[pages],'分别切换报关记录和导入批次的页容量，翻到末页后测量记录位置，再找回并恢复 50 条','三档翻页，手机页容量在宽屏预设')
  elif c=='D07':
   ok('本页是常驻新增表单。录入临时值后切换两个查询目标，未被列表行覆盖。离页再进和刷新后清空，回到顶部。两表均无行编辑操作，不外推编辑模式。',[sw,links],'输入未保存批次，切换首末记录，离开再重开，刷新核对')
  elif c=='D08':
   ok('保存 21 次，列表和批次各从 0 增到 21。每次均有回执，刷新后全部业务编号、金额和对应回单保留，逐笔比对无重复。该页直接展示行明细。',[batches,links],'逐批输入合成报关记录、导入、刷新，分别按报关单号和回单号查询','桌面写入，三档回查')
  elif c=='D09':
   ok('首笔断网时中文提示，9 个表单值保留，联网慢速重试期间按钮禁用，仅产生一条记录。',first,'输入 UIQA530-PORT-01，模拟网络失败，再恢复并核对唯一回执','1440×900')
  elif c=='F05':
   ok('按授权目标完成批次导入和原记录查询。首尾各有一条报关记录及一个已导入批次，尚未匹配回单，未启动自动匹配。',[first,batches[-1],links,sw],'从录入口到导入成功、刷新，再从两种查询条件回读','桌面导入，三档回读')
  elif c=='F01':
   ok('两张独立标签页分别按报关单号、回单号检索，01 和 21 的状态均为未匹配，商品、进出口方向、币种和金额逐字段一致。仅判定用户要求的两页查询结果，未验证与核销模块的已匹配回写。',links,'同时保留两个不同查询地址，逐个核对同一记录并刷新回单查询页','三档双标签，口岸模块内')
  elif c=='A06':
   pending('可读 21 个已导入批次和首末记录，但均未匹配。缺少已匹配的报关记录，不能用批次状态代替。',links,'核对批次导入结果、查询首末记录及其匹配状态')
  elif c=='F04':
   pending('21 笔合成记录金额为正，未匹配属于当前正常阶段。缺异常金额或匹配冲突的既有记录。',[links,first,batches[-1]],'核查进口出口、回单、金额及匹配显示')
  else:raise ValueError(c)
 elif r=='/organization/users':
  if c=='D08':
   ok('部门由 6 增至 7，提示部门已创建。刷新后打开“UIQA531 隔离验收部”，名称、一级部门、排序 60 回填，无人员。',dept,'保存独立空部门、刷新、打开部门核对，不修改既有权限','桌面保存，三档回读')
  elif c=='D09':
   ok('失败提示网络异常，名称和上级状态保留。重试时创建按钮禁用，仅新增一个部门。',dept,'断网点击创建，恢复后慢速重试，核对唯一回执','1440×900')
  elif c=='F05':
   ok('仅覆盖从部门管理到建档和查看资料。取消重开无残留，重建成功后列表可见，用户数和角色数均保持 1。',dept,'新建空部门，取消重开、保存并回读','桌面操作，三档回读')
  else:pending('当前只有 1 个启用管理员。未停用唯一管理账号，未建立或停用其他用户。',dept,'核查账号与角色计数、部门记录及可用入口')
 elif r=='/workspace/todos':
  if c=='D01':
   fail(122,'新增默认负责人正确。两条不同任务打开改派后，弹窗只显示新负责人，未显示目标任务、原负责人等任何识别信息，尤其手机端无法辨认目标。',g('待办核验'),'从演示甲和乙分别点改派并取消，再打开新增检查初值。未实际改派')
  else:
   fail(123,'本人演示甲完成后提示成功，列表剩演示乙。搜索甲无结果，两个列表均未提供已完成记录的只读入口。',[g('待办回查'),g('个人待办样本'),'screenshots/task-before-done.png','screenshots/task-complete.png','screenshots/task-complete-ack.png'],'完成本轮新建个人演示甲，刷新工作台，切换我创建的，查截止状态并按甲乙标题搜索','桌面完成，三档回查')
 elif r=='/purchase/followup' and c=='D09':
  ok('PC-FWJFPW 和基准日保留，失败时按钮可重用，慢速重试时显示加载状态，审批前置校验拒绝生成，无误报成功。',[fu,'screenshots/followup-stable.png','screenshots/followup-check.png'],'模拟网络失败，按原值重试，检查审批前置提示及列表','1440×900')
 elif c=='D09' and offline:
  if r=='/finance/settlement':
   fail(119,'锁定请求仍在等待时弹窗已关闭。断网失败仅见提示，重新进入备注丢失，列表仍为空。没有实际锁定。',[offline,g('结算重开')],'仅填临时备注，浏览器断网暂停请求后使其失败，恢复网络再打开新增结算')
  else:
   ok('离线等待期间按钮禁用。请求在浏览器端以断网结束，中文错误可见，原值完整，按钮恢复。取消后回读无新增。未验证服务端提交。',offline,'在离线标签页填入演示字段，暂停发送并模拟断网失败，检查恢复后关闭，联网刷新')
 elif r=='/finance/tax' and c in ['D04','D05']:
  fail(124,'所需的可退税金额缺必填标记。留空后只出现网络提示，未见本地字段错误、aria-invalid 或焦点定位。' if c=='D04' else '等待网络提示消失后移焦，金额仍为空且未见字段错误。补填 1.23 前后均无字段错误状态。仅判定客户端校验。',g('空值校验'),'离线留空可退税金额，点击领用，观察提示消失和焦点，再补填，不联网领用')
 elif c=='D07':
  p=three('补充操作',r);assert not any(y['stale']for y in p)
  pending('关闭重开未残留经办人。缺第二条可编辑来源计划或单据，无法验证编辑转新增及跨单切换。',[proofs,p],'输入临时经办人、取消重开、核对清空状态和可用来源')
 elif r=='/sample/requests' and c=='F03':
  ok('打样页原始明细分别保留 CNY 10.25 和 USD 1.01，均未申请付款。该页没有比例换算，两处财务汇总的混加问题单列 Q1207-120。',[g('打样金额'),g('打样回读'),money],'登记两种币种的模拟打样成本，刷新原单并对照费用类型及未申请状态','桌面保存，三档回读')
 elif r=='/finance/reports' and c=='C05':
  pending('四个业务下拉均实测末项和还原。点击原生日期图标和 Alt+方向键后，页面截图及无障碍树未捕获日历定位，无法核实边缘日期可点击。',[g('报表浮层'),g('日期与金额')],'打开业务选择器、选取末项并还原，点击两日期框，按方向键和回车')
 elif c.startswith('E'):
  if r.startswith('/quality'):
   pending('查验中为 0，创建 QC 时采购合同下拉无结果。未启动实际查验，没有可上传或查看凭证的业务对象。',[proofs,grouped('关联来源','/quality/inspections')],'核对两个 QC 入口、可用任务状态及采购来源。商品图片不计为 QC 凭证')
  else:
   pending('已给 UIQA530-P-01 保存三幅 PNG，原商品图可打开。关联单据只显示产品信息，详情和可用表单无原图或可下载附件，未用打印件替代。',[proofs,grouped('文件入口',r),grouped('关联文件','/masterdata/products')],'在商品详情打开主图，再进入对应单据详情、末段及编辑或新增表单检索文件入口')
 elif c=='F04':
  z=grouped('边界档案',r)
  why='未找到可对照的已有异常数值。不制造负库存、超额或异常账务。'
  if z:why='检查首条测试档案的零值、关联信息或未维护字段，未见可比较的异常显示。合法零值不代表异常。'
  if r=='/sample/deliveries':why='USD 0.01 草稿费用和已审核费用 0 有口径说明。留样仍为 1。未超寄或产生异常账务。';proofs.append(g('寄样'))
  if r=='/sample/requests':why='两种币种明细均为正常正值，跨币种合计失败另列财务 F03。未取得本页异常费用记录。';proofs.append(money)
  if r=='/sales/quotations':why='草稿以 3 × USD 0.01 得 USD 0.03，属于合法小额，未替代异常价格测试。'
  pending(why,[proofs,z],seen+'，核对可用记录和异常提示')
 elif c=='C06':
  pending('当前首表未达到 21 条，缺跨第二页所需记录。'+('采购合同仍是草稿，未生成跟单计划。' if r=='/purchase/followup' else '需满足上游单据、审批或财务录入条件。'),[proofs,fu if r=='/purchase/followup'else []],seen+'，核对记录数与分页入口')
 elif c=='C08':
  pending('缺可从该列表打开的两种业务状态。当前可见资料和其他模块状态未作为替代。',proofs,seen+'，核对不同状态记录的查看条件')
 elif c in ['D02','D03','D06','D04','D05']:
  why='无可用入库计划，生成入库单禁用。可操作临时经办人，未验证有计划时的联动或提交错误。'
  if r=='/sales/shipments':why='21 份出口合同仍为草稿，出口合同 A 无匹配结果，没有两个可切换的来源。'
  if r=='/quality/tasks':why='未分配查验中任务，无正式登记表单，无法实测该表的回填、切换及滚动。'
  pending(why,[proofs,grouped('补充操作',r),grouped('关联来源','/quality/inspections') if r.startswith('/quality')else []],seen)
 elif c in ['D08','D09','D10','F05']:
  if r=='/system/mcp':why='服务关闭。未启用服务、查看凭据或变更接入配置。'
  elif r=='/workspace/notifications':why='没有可操作的测试消息。未标记、删除或伪造通知。'
  elif r=='/purchase/followup':why='客户测试合同仍待审批。生成尝试明确提示采购合同审批通过后才能生成跟单计划。';proofs.append(fu)
  elif r.startswith('/warehouse/'):why='无已审批合同、发货或有效库位来源，未进行出入库。'
  elif r=='/finance/reimbursements':why='无第二个审批人，登记报销单禁用。'
  else:why='只测离线交互，缺获授权的正式业务提交与成功回执。'
  pending(why,proofs,seen)
 else:raise ValueError((r,c))
 assert t['evidence']
print(Counter(t['result']for t in checks))
