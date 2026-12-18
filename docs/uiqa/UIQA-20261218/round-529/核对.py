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
assert build=='index-B9FAeuR2.js'
checks=get('覆盖矩阵')
assert len(set(map(key,checks)))==len(checks)==172
root=Path('../../UIQA-20261207')
prefix='../UIQA-20261218/round-529/'
prior=read('../round-528/复验后逐项结果.json')
assert {key(x) for x in prior if x['result']=='未测'}==set(map(key,checks))
assert len(get('状态'))==126
assert all(x['view']==x['state']['view'] and x['state']['route']==x['route'] and x['state']['wide']<=x['view'][0]+1 for x in get('状态'))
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
 body='核对页面内容、操作开关和关闭说明' if r=='/system/mcp' else '查看列表、统计及末段'
 if len(lines)>6:body+=f'，桌面核对首表全部 {len(doc[0]["records"])} 张单据，两种较小视口核对首尾样本'
 elif lines:body+='，进入'+(codes or '展开行')+'核对详情'
 if c=='C06':
  n=len(rows(page));assert v['options'][0].startswith('20')and v['options'][1].startswith('50')
  assert rows(v['reset'])==rows(page)
  partial(f'首表共 {n} 条，切换到最小的每页 20 条后还原，行序不变。缺 {21-n} 条才能跨页。',[v['optionsShot'],v['smallShot'],v['lastShot']],'查看页码、排序和末段，切换每页 50 → 20 → 50 核对行序')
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
  partial(detail,[pics,more,special,group('终态与异常',r),group('状态入口',r)],body)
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
  partial(reason+'无可安全提交的测试对象，未验证正式提交触发的必填错误常驻与补填消除。',[b,group('状态入口',r)],'核对只读与必填控件、焦点和选项','三档')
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
   partial('逐张核对 21 份详情，未发现已有可预览或下载的原图和附件。生成打印件不等同于打开既有文件。',doc,body+'，定位图像与可下载附件','桌面逐张，另两档抽样')
 elif c=='F03':
  partial('21 张打样单均显示暂无打样费用，未登记业务费用。',doc,body+'，核对费用汇总和明细','桌面逐张，另两档抽样')
 elif c=='F04':
  if r in ['/masterdata/products','/masterdata/customers','/masterdata/suppliers','/masterdata/partners']:
   why='另查停用测试档案。停用和未维护字段是允许的状态，未据此推断异常数据展示。'
  elif r in ['/finance/tax','/finance/port-data']:
   why='QA261112-CR01 可在核销与口岸交叉查询。核销完成与口岸导入匹配分属两个状态，未发现可用于超额或负值核对的异常样本。'
  else:why='本次列表及可达明细没有可对照的同一笔异常样本。未人为制造超额、负数或破坏性边界。'
  partial(why,[pics,group('基础资料',r),more,group('终态与异常',r)],body+'，检查异常提示、负数和超额口径')
 elif c=='C05':
  g=all3('报表浮层',r)
  assert all(len(x['items'])==4 and all(y['edge']['keys'][-1]['hit'] for y in x['items']) for x in g)
  partial('四个业务下拉三档均选到末项并还原。起止日期采用浏览器原生控件。分别点击图标并用 Alt+方向键、回车后，网页截图未能提供面板定位与边缘命中证据。',[g,all3('日期与金额',r)],'打开四个报表下拉并选择，分别点击起止日期的图标位置，方向键、回车并复核日期值及画面','三档')
 elif c=='D01':
  partial('UIQA525 本人待办仅提供改派，弹窗没有当前待办内容，已对照工作台新增默认值、取消及重开。未核对完整编辑回填。',[more,group('跨入口','/')],'从工作台打开新增待办，取消重开，再从我创建的进入改派查看，不提交','三档')
 elif c=='F01':
  a=all3('跨入口','/workspace/notifications')
  home=headers(all3('状态','/'));notices=headers(all3('状态','/workspace/notifications'))
  idx={'/sales/contracts':1,'/sales/quotations':2,'/warehouse/outbound-orders':3,'/warehouse/inbound-orders':4,'/sample/deliveries':5}.get(r)
  if idx is not None:
   chain=[[y for y in x['steps']if y['key']in [f'message{idx}',f'target{idx}',f'object{idx}']]for x in a]
   assert all(len(s)==3 for s in chain)
   code=next(v for v in chain[0][0]['text'].splitlines()if '已审批通过' in v).split(' ')[-1]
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
 if c=='A05' and r=='/finance/payments':
  t.update(observed='菜单重入后另在临时隔离网络时主动查询，联网点击重试',scope='三档查询重试，桌面核对空态')
 if c=='A05' and r=='/warehouse/inbound-orders':t['scope']='三档重试，桌面核对空态'
 if c=='F01':
  t['evidence']=shots([t['evidence'],get('工作台通知'),group('终态与异常',r)])
  idxs={'/finance/fees':[7],'/finance/payments':[8,9],'/finance/reimbursements':[6]}
  if r in idxs:
   subset=[[z for z in x['steps'] if any(z['key'] in [f'message{i}',f'target{i}',f'found{i}']for i in idxs[r])] for x in a]
   t.update(evidence=shots([t['evidence'],subset]),scope='三档提醒下钻，桌面核对原单',observed='从已读审批消息点击查看单据，再核对业务列表和原单、首页预览')
   t['reason']=('审批消息落地报销列表，能看到 QA261112-RB01 已付款及对应审批人。' if r=='/finance/reimbursements' else '申请在原发票明细可见，消息跳转未定位到该申请，见 Q1207-115。')+'工作台首页未显示同一对象，未完成四处核对。'
 if c=='D03' and r=='/sales/shipments':t['reason']='三档来源下拉均仅有 EC-F8D7RX。已选中并清空，缺第二份可切换的已审批合同。'
 if c=='C08' and r=='/finance/settlement':t['reason']='两张来源出货单只能对照选项。实际结算仅 FS-PT3G9T 已锁定，缺另一种结算状态。'
 if c=='D09' and r=='/workspace/notifications':t['evidence']=shots([t['evidence'],group('终态与异常',r)])
 assert 'result'in t and t.get('evidence')
