from pathlib import Path
from collections import Counter,defaultdict
import re,json,sys,struct
def read(f):return json.loads(Path(f).read_text())
def save(f,x):Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
def md(name,body):Path(name+'.md').write_text(body.strip()+'\n')
def shots(obj):return list(dict.fromkeys(re.findall(r'screenshots/[^"\s]+\.png',json.dumps(obj,ensure_ascii=False))))
def links(s):return ' · '.join(f'[图{i+1}]({file})'for i,file in enumerate(s))
def key(x):return x['route'],x['id']
cache={}
def get(f):
 if f not in cache:cache[f]=read(f+'.json') if Path(f+'.json').is_file()else []
 return cache[f]
def group(f,r):return [x for x in get(f) if x['route']==r and x.get('done') and x.get('build')==build]
def all3(f,r):
 a=sorted(group(f,r),key=lambda x:-x['view'][0])
 assert [x['view']for x in a]==views,(f,r,[x['view'] for x in a])
 return a
def headers(a):return [x['topShot']for x in a]
def rows(v):return v['tables'][0]['rows']
def setrow(state,why,proof,action,scope='三档'):
 t.update(result=state,reason=why,observed=action,scope=scope,evidence=shots([headers(base),proof]))
def partial(why,proof,action,scope='三档入口，桌面核对'):setrow('未测',why,proof,action,scope)
def passed(why,proof,action,scope='三档'):setrow('通过',why,proof,action,scope)
views=[[1440,900],[1280,720],[390,844]]
build=read('入口.json')['build']
assert build=='index-Qi5eNmuL.js'
checks=get('覆盖矩阵')
assert len(set(map(key,checks)))==len(checks)==176
root=Path('../../UIQA-20261207')
prefix='../UIQA-20261218/round-528/'
prior=read('../../UIQA-20261217/round-527/复验后逐项结果.json')
assert {key(x) for x in prior if x['result']=='未测'}==set(map(key,checks))
assert len(get('状态'))==126
assert all(x['view']==x['state']['view'] and x['state']['route']==x['route'] and x['state']['wide']<=x['view'][0]+1 for x in get('状态'))
sp=get('出货草稿')[0]
assert sp['done'] and sp['initial']==sp['check'] and sp['code']=='SP-66Y9HW' and sp['count']==1 and sp['after']==2 and len(sp['diff'])==1
assert sp['form']['fields']==sp['failure']['fields'] and not sp['failure']['busy'] and '网络连接异常' in str(sp['failure']['feedback']) and sp['saving']['busy'] and sp['code'] in str(sp['feedback']['feedback'])
dates=all3('日期交叉','/sales/shipments')
for x in dates:
 first,control=x['items']
 assert first['code']==sp['code'] and first['planned']['txt']=='2026-12-18' and '2026-12-18'in first['notice']['txt'] and first['line']['txt']==first['reload']['txt']=='2026-11-25'
 assert control['code']=='SP-DAEPEG' and control['line']['txt']==control['planned']['txt']==control['reload']['txt']=='2026-11-25'
for t in checks:
 r,c,name=t['route'],t['id'],t['page']
 base=all3('状态',r);v=base[0]
 text=v['state']['detail'];page=v['normal']
 doc=group('单据对照',r)
 more=group('跨入口',r)
 op=group('补充操作',r)
 extra=group('补验',r)
 special=group('核对范围',r)
 lines=[i for d in doc for i in d['records'] if i.get('detail')]
 codes='、'.join(dict.fromkeys(i['item']['code']for i in lines if i['item']['code']))
 pics=[x['shot']for x in lines] or [x.get('baseShot')for x in doc]
 body='查看列表、统计及末段'
 if lines:body+='，进入'+(codes or '展开行')+'核对详情'
 if c=='C06':
  n=len(rows(page));assert v['options'][0].startswith('20')and v['options'][1].startswith('50')
  assert rows(v['reset'])==rows(page)
  changed=r=='/sales/shipments'
  if changed:n=len(rows(all3('出货联动',r)[0]['before']))
  partial(('保存前 1 条，切换页容量后还原。新增后另查 2 条。' if changed else f'首表共 {n} 条，调整后恢复原顺序。')+f'每页最少 20 条，还差 {21-n} 条才能核对第 2 页。',[v['optionsShot'],v['smallShot'],sp['refreshShot'] if changed else v['lastShot']],'查看分页和排序入口，切换首表每页 50 → 20 → 50 核对编号')
 elif r=='/sales/shipments' and c=='D08':
  setrow('失败','列表从 1 条增至 2 条，显示成功回执。SP-66Y9HW 未审批，列表和提醒计划出运日为 12 月 18 日，货品行同名字段刷新后仍为 11 月 25 日。无法确认同一字段回读一致。',[sp,dates],'生成 1 pcs 演示草稿，返回列表、刷新、打开详情，比较同名日期和历史单','桌面保存，三档回读')
  t['defect_id']='Q1207-113'
 elif r=='/sales/shipments' and c=='D09':
  passed('网络异常有中文提示，失败后控件恢复，已填内容保留。恢复后慢速提交期间按钮不可重复操作，仅生成一笔 SP-66Y9HW。日期差异单列 D08。',sp,'临时隔离本标签页网络，点击生成，恢复后慢速重试并核对唯一回执','1440×900')
 elif r=='/sales/shipments' and c=='C08':
  a=all3('出货联动',r)
  for x in a:
   assert [y['id'] for y in x['items']]==[sp['code'],'SP-DAEPEG']
   for y,status in zip(x['items'],['草稿','已审批']):
    assert all(y['id'] in y[z]['body'] and status in y[z]['body'] for z in ['open','refresh']) and y['back']['route']==r
  passed('草稿 SP-66Y9HW 和已审批 SP-DAEPEG 都有可用查看入口，刷新保留目标和状态，返回到原列表。',a,'点击两个不同状态的查看详情，刷新并返回')
 elif r=='/finance/settlement' and c=='D03':
  a=all3('出货联动',r)
  for x in a:
   assert [y['id']for y in x['select']]==[sp['code'],'SP-DAEPEG']
   assert all(y['info']['fields'][1][1].startswith(y['id']) for y in x['select']) and x['clear']['fields'][1][1]=='搜索出运单号或客户'
  passed('出运单号从 SP-66Y9HW 更新为 SP-DAEPEG，清空后单号和客户名同时消失，恢复搜索提示。两单同属 QA261112 测试客户。未锁定结算。',a,'在单票结算选择两条不同出运单，切换并清空，关闭弹窗')
 elif c=='A05':
  a=group('加载恢复',r)[0];s=group('检索空态',r)[0]
  if r in ['/warehouse/stocktakes','/workspace/todos'] and special:s=special[0]
  failed='加载失败' in a['failed']['body']
  nohit=bool(s.get('empty'))and '没有' in s['empty']['body']
  if r=='/finance/payments':
   a=group('付款失败',r)
   failed=bool(a)and all('加载失败' in i['persistent']['body']and len(rows(i['after']))==1 for i in a)
  elif r=='/warehouse/inbound-orders':
   a=all3('双重重试',r)
   assert all([x[k]['body'].count('加载失败')for k in ['failed','restored','second']]==[2,1,0] for x in a)
  else:assert a['retry']==1 and failed and '加载失败'not in a['restored']['body']
  observation=('已见加载失败并联网重试。' if failed else '菜单重入显示旧数据，未取得独立加载失败证据。')+('未命中关键词后清空返回。' if nohit and s.get('reset') else '无匹配条件或清空路径未完整取证。')
  if r=='/warehouse/inbound-orders':observation='三档逐次点击重试，加载失败区域由 2 减至 1 再到 0。'+observation
  partial(observation+'当前账套已有记录，未取得首次建档之前的空白环境。',[a,s],'检查默认数据；菜单重入时隔离网络再恢复，核对可用搜索及清空入口')
 elif c in ['A06','C08']:
  detail={
  '经营总览':'汇总可见出货已审批、开票已收票及草稿，缺可由该入口直接进入的终态单据详情。','口岸数据':'QA261112-PORT01 已导入，QA261112-CD01 仍为未匹配，未核对已匹配的终态。','组织管理':'7 名用户均启用，不能把另一个启用用户当作停用对照。','待办工作区':'全局待办与我创建的未见可打开的已完成归档，未修改任务状态。','财务报表':'支付情况仅有已审批记录，缺同一报表的不同审批状态。','跟单中心':'一个逾期计划内存在不同节点状态，未获得第二种计划状态。','付款管理':'发票两条都是已付清，其中一张超付 20。超付金额不同不等于另一个付款状态。'
  }.get(name,'只有一种可进入的单据状态，无法核验另一状态的入口与详情。')
  partial(detail,[pics,more],body)
 elif c=='D07':
  b=all3('补充操作',r)
  if r=='/finance/port-data':
   partial('页内导入表单可以填写批次号，刷新后重置。未发现独立编辑转新增入口，未正式导入。',b,'页内输入测试批次号，刷新核对字段','三档')
  else:
   assert all(not z['stale']for z in b)
   partial('三档临时经办人均未残留。缺第二个可编辑源单，尚不能验证编辑切换新增和跨单隔离。',b,'填写临时经办人、关闭、重新打开，对照来源与经办人','三档')
 elif c in ['D04','D05']:
  b=all3('补充操作',r)
  reason='已审批入库单关联关闭计划，生成禁用。已移焦和补填临时经办人。'if r.startswith('/warehouse')else '核销单号为保存后自动生成的只读字段，已展开出运单。'
  partial(reason+'无可安全提交的测试对象，未验证正式提交触发的必填错误常驻与补填消除。',b,'核对只读与必填控件、焦点和选项','三档')
 elif c in ['D02','D03','D06']:
  proof=[more,op,pics]
  if name=='入仓':
   partial('可选择工厂并清除旧库位，但唯一采购计划已关闭，不能重新选中确认完整商品与数量。',proof,'核对采购计划，切换仓库并查看库位联动','三档')
  elif name=='我的 QC 任务':
   partial('已进入排期弹窗并核对排期按钮，另查待查验、已完成两种详情。查验中 0 条，未推进真实查验，缺正式录入表单。',proof,'查看可用排期、详情和当前状态','三档')
  else:
   partial('只发现一个可选业务对象。能选择并清空，但未能切换到第二个满足条件的对象。',proof,'打开来源选择器，选中当前候选并清空，退出未提交','三档')
 elif c in ['D08','D09','D10','F05']:
  blockers={
   '跟单中心':'核对模板、计划与回写界面。未保存业务配置、生成正式跟单计划或回写进度。',
   '组织管理':'只查看档案及编辑选项，不保存账号、组织配置和权限。',
   'MCP 接入':'服务目前关闭，接入配置和凭证不可见，未切换服务或生成令牌。',
   '消息工作区':'仅打开已读通知关联单据，未触发标记消息、删除或全部已读。',
   '口岸数据':'仅做查询及临时批次号输入，未实际导入或自动匹配。',
   '报销管理':'仅查看新增和现有已付款单据，不提交报销、付款或审批。'}
  why=blockers.get(name,'只查看现有仓库记录和表单，未生成正式单据、盘点、审批或调整库存。'if r.startswith('/warehouse') else '仅检查现有单据和录入条件，未进行收付、结算、核销或退税登记。')
  partial(why+{'D08':'缺成功保存、刷新回读。','D09':'缺提交中、失败保留与重试。','D10':'缺开启后的对话框退出路径。','F05':'业务路径未完成。'}[c],[extra,pics,op,more,special],body+'，检查可用入口及前置状态')
 elif c.startswith('E'):
  if r.startswith('/quality'):
   assert all('暂无凭证附件'in item['detail']['text']for item in lines)
   partial('待查验 QC-YWXN9M 和已完成 QC-8TXV57 均无凭证附件。需查验中可编辑记录，未启动实际查验，不把只读入口当上传。',[pics,more,extra],body+'，检查凭证附件区与状态限制','三档')
  else:
   assert len(lines)>0
   partial('抽查详情未出现可核对内容的原图或附件。生成打印件不等同于打开既有文件。',pics,body+'，定位图像与可下载附件','三档')
 elif c=='F03':
  partial('已完成打样样本费用为空，无非零单价、费率及舍入依据。未登记费用。',pics,body+'，核对费用汇总和明细')
 elif c=='F04':
  if r in ['/masterdata/products','/masterdata/customers','/masterdata/suppliers','/masterdata/partners']:
   why='另查停用测试档案。停用和未维护字段是允许的状态，未据此推断异常数据展示。'
  elif r in ['/finance/tax','/finance/port-data']:
   why='QA261112-CR01 可在核销与口岸交叉查询。核销完成与口岸导入匹配分属两个状态，未发现可用于超额或负值核对的异常样本。'
  else:why='本次列表及可达明细没有可对照的同一笔异常样本。未人为制造超额、负数或破坏性边界。'
  partial(why,[pics,group('基础资料',r),more],body+'，检查异常提示、负数和超额口径')
 elif c=='C05':
  g=all3('报表浮层',r)
  assert all(len(x['items'])==4 and all(y['edge']['keys'][-1]['hit'] for y in x['items']) for x in g)
  partial('四个业务下拉三档均选到末项并还原。起止日期采用浏览器原生控件。点击图标、方向键及确认后，网页截图未能提供面板定位与边缘命中证据。',[g,all3('日期与金额',r)],'打开四个报表下拉并选择，分别点击起止日期的图标位置，方向键、回车并复核日期值及画面','三档')
 elif c=='D01':
  partial('UIQA525 本人待办仅提供改派，弹窗没有当前待办内容，已对照工作台新增默认值、取消及重开。未核对完整编辑回填。',[more,group('跨入口','/')],'从工作台打开新增待办，取消重开，再从我创建的进入改派查看，不提交','三档')
 elif c=='F01':
  a=all3('跨入口','/workspace/notifications')
  home=headers(all3('状态','/'));notices=headers(all3('状态','/workspace/notifications'))
  idx={'/sales/contracts':1,'/sales/quotations':2,'/warehouse/outbound-orders':3,'/warehouse/inbound-orders':4,'/sample/deliveries':5}.get(r)
  if idx is not None:
   chain=[[y for y in x['steps']if y['key']in [f'message{idx}',f'target{idx}',f'object{idx}']]for x in a]
   assert all(len(s)==3 for s in chain)
   code=chain[0][0]['text'].splitlines()[1].split(' ')[-1]
   assert all(code in s[1]['info']['body']and code in s[2]['info']['body']for s in chain)
   info=f'三档从已读消息下钻 {code}，列表与详情同号，工作台首页预览缺同一提醒，无法完成四处比较。'
   partial(info,[chain,home],body+'，点击消息查看单据并进入详情，核对工作台摘要','三档')
  else:
   hits=[k for k in codes.split('、') if k and k in all3('状态','/workspace/notifications')[0]['state']['detail']]
   info=('通知中出现 '+ '、'.join(hits)+'。' if hits else '无同编号的完整提醒对照。')
   if r=='/workspace/schedules':info='首页、列表与详情可对照 UIQA523 个人日程，消息中心没有匹配提醒。'
   if r=='/organization/users':info='可查看人员档案及状态，缺对应的工作台人员状态提醒。'
   if r=='/reporting':info='首页展示逾期采购跟单，老板看板待审批记录为 0，业务对象与日期口径不同。'
   partial(info+'缺首页、列表、详情及提醒同时可核验的负责人、截止时间和当前状态。',[pics,more,special,home,notices],body+'，检索工作台和消息中的业务标识')
 else:raise ValueError((r,c))
 assert 'result'in t and t.get('evidence')
print(Counter(x['result']for x in checks))
