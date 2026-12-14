from pathlib import Path
from collections import Counter,defaultdict
import json,re
r=Path('docs/uiqa/UIQA-20261214/standards-continue')
def read(name,default=None):
 p=r/name
 return json.loads(p.read_text()) if p.exists() else default
targets=read('覆盖矩阵.json')
sources=read('文件能力源码索引.json',{})
browser=read('界面执行记录.json',[])
filters=read('筛选实测.json',[])
supp=read('追加退出及日期.json',[])
port_form=read('口岸表单滚动.json',[])
inactive_product=read('停用商品详情.json',[])
outbound_popup=read('出库计划下拉复现.json',[])
def groups(rows):
 d=defaultdict(list)
 for x in rows:d[x['route']].append(x)
 return d
bind,filt,sup=map(groups,(browser,filters,supp))
def complete(xs):return len({x['viewport'][0] for x in xs})==3
def result(item):
 route,code=item['route'],item['id']
 all_views=bind[route]
 entry_views=[x for x in all_views if 'list' in x]
 views=[x for x in entry_views if not x.get('partial')]
 ff=[x for x in filt[route] if not x.get('error')]
 ss=[x for x in sup[route] if not x.get('error')]
 forms=[(x['viewport'],x['form'])for x in views if x.get('form')]
 ds=[(x['viewport'],x['details'])for x in views if 'details'in x]
 evidence=[x['shot'] for x in views if 'shot'in x]
 fs=[s for _,f in forms for s in f['shots']]
 inter='，'.join(str(x['viewport'][0])+' '+str(x.get('partial',x.get('error','')))[:140]for x in all_views if x.get('partial')or x.get('error'))
 if code[0]=='E':
  source=sources.get(route)
  scanned=complete(entry_views)
  entry_shots=[x['shot'] for x in entry_views if 'shot' in x]
  has_input=any(x['list']['files'] or (x.get('form') or {}).get('baseline',{}).get('files',0) or any(v['detail']['files']for v in (x.get('details') or {}).get('data',[])) for x in entry_views)
  # Check the route entry and all reachable business-page modules, with shared
  # FinancePage shell separately checked. Source findings remain reviewable.
  if source and scanned and not has_input:
   definite=not source['uploadReferences'] and not source['mediaReferences'] and not source['financeShellReferences']
   uncertain=source['uncertainControls']
   bad=[]
   for line in uncertain:
    f,num=line.rsplit(':',1)
    content=Path(f).read_text().splitlines()[int(num)-1]
    if re.search(r'<(?:FileText|FileSpreadsheet|FilePenLine|FilePlus2|FileCheck2)\b',content):continue
    bad.append(line)
   if definite and not bad:
    return '不适用','在三档从真实入口核对可见页面，并检查页面及子组件的文件相关实现。该路由没有图片或附件上传、替换、预览和下载功能。',entry_shots+fs[:3],'无对应功能'
  if has_input:return '未测','已确认当前页面有文件选择控件。仍需明确授权的上传、替换、删除或保存动作及样本。',evidence+fs[:6],'具备能力，业务写入待测'
  return '未测','已采集列表和可进入的详情。文件能力仍有需确认的入口，或缺少可打开的已有附件。',evidence+fs[:6],'功能或样本待核'
 if complete(entry_views):
  if code=='C07' and route in ('/system/mcp','/workspace/schedules','/workspace/notifications') and all(not x['list']['tables'] for x in entry_views):
   return '不适用','三档核对页面结构。该路由使用配置区、日程列表或消息列表，没有数据表格。',[x['shot'] for x in entry_views],'无对应表格'
  if code=='C08' and route in ('/system/mcp','/finance/port-data'):
   return '不适用','三档核对配置区或数据表。源码确认该路由没有按记录状态进入单条详情的操作。',[x['shot'] for x in entry_views],'无单记录详情'
  if route=='/system/mcp' and code in ('C03','D01','D06','D07'):
   return '不适用','三档核对配置区。该路由用开关和凭证操作管理设置，源码没有下拉筛选或可编辑的业务单据表单。',[x['shot'] for x in entry_views],'无对应选择或业务单据表单'
  if route=='/finance/port-data' and code=='D10':
   return '不适用','三档核对导入区域。报关批次使用页内表单，页面源码没有需要执行关闭或取消的弹窗。',[x['shot'] for x in entry_views],'无对应弹窗'
 if code=='C04':
  date=list({x['viewport'][0]:x for x in sup[route]+ff if 'date' in x}.values())
  if complete(date) and all(not any(c['type']=='date' or '日期' in str(c['label']) or '日期' in str(c['placeholder']) for c in x['date']['selectors']) for x in date):
   return '不适用','三档检查列表筛选和适用的高级筛选，没有起止日期条件。源码列表筛选同样没有日期范围。',[x['date']['shot']for x in date],'无对应日期条件'
  return '未测','日期选择、查询及重置尚未凑齐三档验证。',evidence,'日期分支待核'
 if code=='A01':
  q=[x for x in ff if x.get('refresh')]
  if complete(q) and all(x['refresh']['match'] for x in q) and route in ['/system/mcp','/finance/port-data','/workspace/notifications']:
   # Message rows can mark as read and therefore are not considered list-only.
   if route!='/workspace/notifications':
    return '通过','三档从实际菜单进入，URL、页头和区域标题一致，刷新后保持。本路由没有单条详情页面或离开页面的详情入口。',[x['refresh']['shot']for x in q],'入口及刷新'
  return '未测','已核对可见菜单、页头和 URL，仍需补齐详情刷新以及返回列表原对象。',evidence,'详情刷新/返回'
 if code=='D01':
  return '未测',f'实际打开并记录 {len(forms)}/3 档主要新增或生成表单，核对标题、字段和首屏。尚缺编辑当前记录及其他入口的完整三档覆盖。',evidence+fs,'编辑或其他分支'
 if code=='D06':
  if route=='/warehouse/outbound-plans':
   return '未测','三档已抵达两个表单操作段末尾。手机端发货计划字段导致弹窗内容区产生横向溢出，尚需修复后重验字段完整性。',fs+[x['selectionShot'] for x in outbound_popup if x.get('selectionShot')],'横向溢出后需复验'
  if route=='/finance/port-data' and complete(port_form) and all(len(x['controls'])==11 and all(c['visible'] for c in x['controls']) for x in port_form):
   return '通过','三档逐个滚到导入批次、明细段全部字段和导入按钮。元素边界完整且中心可命中，未触发导入。',[c['shot']for x in port_form for c in x['controls'] if c.get('shot')],'两段内嵌表单'
  if len(forms)==3 and route in ['/warehouse/inbound-plans','/warehouse/outbound-plans'] and all(any(c['type']=='submit' and c['rect']['bottom']<=v[1]+1 and c['rect']['top']>=60 for c in f['bottomState']['controls']) for v,f in forms):
   return '通过','三档从顶部打开生成和排库位表单，移动到最后一段保存操作区，确认末段按钮可见且完整，实际操作未提交。',fs,'表单可达性已完成'
  return '未测',f'已打开 {len(forms)}/3 档表单，尝试定位末段操作。其他表单、动态行及底栏遮挡仍待完整核对。',evidence+fs,'长表单分支'
 if code=='D07':
  ok=sum(f['edited'] is True and f['reset'] is True for _,f in forms)
  return '未测',f'普通字段未提交草稿在 {ok}/3 档取消重开后恢复。编辑到新增和切换记录分支未完整验收。',evidence+fs,'切换记录和编辑'
 if code=='D10':
  if len(forms)==3 and route in ('/finance/fees','/finance/reimbursements'):
   closed=all(f['afterEscape'] and f['afterEscapeFocus']['label']==f['name'] and f['afterCloseFocus']['label']==f['name'] for _,f in forms)
   explicit=[x for x in ss if x.get('exit') and x['exit']['focus']['label']=='发票登记' and x['exit']['visibleDialog']==0]
   if closed and route=='/finance/fees' and complete(explicit) and all(f['closeMode']=='cancel' for _,f in forms):
    return '通过','唯一弹窗费用发票登记已在三档走过取消、右上角关闭及 Escape。所有退出方式遮罩均解除，焦点回到入口。详情的付款和审批为页内区块。',fs+[x['exit']['shot']for x in explicit],'三种退出已测试'
   if closed and route=='/finance/reimbursements' and all(f['closeMode']=='close' for _,f in forms):
    return '通过','报销登记弹窗三档实测 Escape 和右上角关闭。遮罩解除，焦点回到新增报销。弹窗无单独取消按钮。',fs,'全部适用退出方式'
  if len(forms)==3 and route in ['/warehouse/inbound-plans','/warehouse/outbound-plans']:
   ok=all(f['afterEscape'] and f['afterEscapeFocus']['label']==f['name'] and f['afterCloseFocus']['label']==f['name'] and f['closeMode']=='close' and not any(c['label'].replace(' ','')=='取消' for c in f['baseline']['controls'])for _,f in forms)
   if ok:return '通过','单个生成排库位弹窗三档实测 Escape 和右上角关闭。两种方式均清除遮罩且焦点返回入口。弹窗没有单独取消按钮。',fs,'关闭方式已走通'
  exits=[x for x in ss if x.get('exit')]
  return '未测',f'主要表单 Escape 与明确关闭覆盖 {len(forms)}/3 档，另有 {len(exits)} 档右上角关闭记录。其他编辑、处理或嵌套弹窗的关闭及焦点仍需核验。',evidence+fs+[x['exit']['shot'] for x in exits],'其他弹窗的退出'
 if code=='C03':
  if route=='/finance/port-data' and complete(ff) and all(len(x['cases'])==1 and x['cases'][0].get('verified') and x['cases'][0].get('closed') for x in ff):
   return '通过','三档实际打开唯一的进出口枚举筛选，选中出口，确认回显后点击外部关闭。页面无关联筛选回填。',[x['shot']for x in ff],'进出口筛选'
  group=[x for x in ff if x.get('cases')]
  n=sum(c.get('verified',False)for x in group for c in x['cases'])
  if complete(group) and route=='/masterdata/document-parties' and all(len(x['cases'])==2 and all(c.get('verified')for c in x['cases']) for x in group):
   return '通过','三档的类型、状态两个列表下拉均实际打开、选中其他值并点击外部。所选业务标签保留，浮层成功关闭。两个控件是枚举下拉。',[x['shot']for x in group],'两枚举已核对'
  return '未测',f'列表下拉有 {n} 次选中、回显及外部关闭得到验证。其余高级筛选、搜索或关联回填仍有待验。',evidence+[x['shot']for x in group],'高级筛选或关联组合'
 if code=='C05':
  if route=='/warehouse/outbound-plans':
   repeats=[x for x in outbound_popup if x['viewport'][0]==390 and x.get('opened',{}).get('popup',{}).get('rect',{}).get('right',0)>390]
   if len(repeats)>=2:
    return '失败','390×844 两次打开生成/排库位的发货计划选择器，浮层右边界为 392px，内容区同时发生横向位移，所选日期缩写。1280×720 对照显示完整。', [x[k]for x in outbound_popup for k in ('selectionShot','popupShot') if x.get(k)],'Q1207-32'
  group=[x for x in ff if x.get('cases')]
  risks=[c for x in group for c in x['cases'] if c.get('contained')is False]
  return '未测',f'已记录 {sum(bool(c.get("popup"))for x in group for c in x["cases"])} 个实际展开下拉，边界疑点 {len(risks)} 个。列设置、日期、通知与其他父布局尚未全部验收。',evidence+[x['shot']for x in group],'其余浮层'
 if code=='C07':
  q=[x for x in ff if x.get('tableData')]
  table=[t for x in q for t in x['tableData'].get('tableResults',[])]
  reached=[t for t in table if t.get('reached')]
  if route=='/finance/port-data' and complete(q) and all(len(x['tableData']['tableResults'])==2 and all(t.get('reached') for t in x['tableData']['tableResults']) for x in q):
   return '通过','三档逐表到达报关数据与导入批次的最后一行和末列，并核对整页未撑宽。该页没有详情表及行操作列。',[t['shot'] for t in reached]+[x['shot']for x in q],'两表首末位置已核对'
  return '未测',f'已触达 {len(reached)}/{len(table)} 个列表表格末端。仍需继续核对详情表、末行入口或分页。',evidence+[t['shot']for t in reached],'详情及页末行为'
 if code=='C08':
  proofs=[];states=[]
  for view,d in ds:
   statuses={s['s']['cells'][1]for s in d['data'] if len(s['s']['cells'])>1}
   states.append((view[0],statuses))
   proofs+= [pic for v in d['data'] for pic in v['shots']]
  comparable={
   '/masterdata/suppliers':(5,{'启用','停用'}),
   '/masterdata/customers':(5,{'启用','停用'}),
   '/masterdata/partners':(6,{'启用','停用'}),
   '/masterdata/document-parties':(5,{'启用','停用'}),
   '/purchase/invoice-notices':(1,{'草稿','已收票'}),
  }
  if route in comparable and len(ds)==3:
   index,statepair=comparable[route]
   def correct(d):
    return len(d['data'])==2 and {v['s']['cells'][index] for v in d['data']}==statepair and all(
     v['detail']['url'].endswith('/'+v['s']['key']) and v['s']['cells'][0] in v['detail']['text'] for v in d['data'])
   if all(correct(d) for _,d in ds):
    return '通过','三档实际从两种当前状态的列表行进入详情（'+'、'.join(sorted(statepair))+'），核对业务编号及详情对象，停用或已收票行仍有可用入口。',proofs,'不同状态及可查看对象'
  if route=='/masterdata/products' and len(ds)==3 and complete(inactive_product):
   active=all(any(v['s']['cells'][6]=='启用' and v['s']['cells'][1] in v['detail']['text'] and v['detail']['url'].partition('?')[0].endswith('/'+v['s']['key']) for v in d['data'])for _,d in ds)
   inactive=all(x.get('detail',{}).get('hasCode') and x['detail']['url'].partition('?')[0].endswith('/'+x['row']['key']) for x in inactive_product)
   if active and inactive:
    return '通过','三档从实际列表进入启用商品，再选择停用、查询并打开 UIQA-20261117-05-P02。两种状态的详情对象和编号均与所选列表记录一致。',proofs+[x['shot']for x in inactive_product],'启用和停用记录已测'
  if complete(views) and len(ds)==3 and route=='/sales/contracts' and all(len(d['distinct'])==len(d['data'])>=2 and all(v['detail']['url'].endswith('/'+v['s']['key']) and v['s']['cells'][0] in v['detail']['text'] for v in d['data']) for _,d in ds):
   return '通过','三档均实际打开列表现有不同状态的合同，详情 URL 和显示业务编号与所选行对应。',proofs,'不同状态对象均核对'
  return '未测','已从可用入口抽查现有记录，三档及状态覆盖仍未齐。'+ ' '.join(str(w)+' '+','.join(sorted(s)) for w,s in states),proofs or evidence,'缺状态样本或查看覆盖'
 raise ValueError(code)
out=[]
for n,x in enumerate(targets,1):
 verdict,actual,proof,reason=result(x)
 out.append(dict(number=n,batch=x['batch'],route=x['route'],page=x['page'],id=x['id'],action=x['action'],expected=x['expected'],result=verdict,actual=actual,reason=reason,shots=list(dict.fromkeys(proof))))
(r/'逐项结果.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('views',len(browser),len(filters),len(supp),'totals',dict(Counter(x['result']for x in out)))
print('passes',[(x['route'],x['id'])for x in out if x['result']=='通过'])
