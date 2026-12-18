from 台账 import *
prefix='../UIQA-20261218/round-533/'
def tally(ts):
 return {s:sum(x['result']==s for x in ts)for s in ['通过','失败','未测','不适用']}
def table(ts):
 lines=['|页面与路由|条款|范围|操作|预期|实际|判定|证据|','|---|---|---|---|---|---|---|---|']
 for t in ts:
  links=' '.join(f'[{y}]({y}.json)' for y in t['records'])+' '+' '.join(f'[图{i+1}]({p})'for i,p in enumerate(t['evidence']))
  lines.append(f"|{t['page']} `{t['route']}`|{t['id']}|{t['scope']}|{t['observed']}|{t['expected']}|{t['reason']}|{t['result']} {t.get('defect_id','')}|{links}|")
 return '\n'.join(lines)
meta='2026-12-18 20:47 起，上海时区，中文，ego-lite「新裴贸易 三批验收续检」。独立账套 18530，管理员用 127.0.0.1，测试审批员用 localhost。构建 `index-cY6eVB3v.js`。三档为 1440×900、1280×720 和 390×844，写入和提交在桌面各做一次，另行标注回读范围。'
pending=[x for x in rows if x['result']=='未测']
fails=[t for t in rows+reg if t['result']=='失败']
save('逐项结果.json',rows);save('新增回归.json',reg)
md('逐项执行台账','# UIQA533 · 逐项执行台账\n\n'+meta+'\n\n以页面与条款去重。F04 按实际异常类型记录，正常拦截不证明系统能处理历史脏数据。不得按本表推断所有异常组合均已覆盖。\n\n'+table(rows)+'\n\n## 追加回归\n\n'+table(reg))
md('未测项','# UIQA533 · 未测 '+str(len(pending))+' 项\n\n'+meta+'\n\n'+table(pending))
desc={
134:('P2','采购询价不能按供应商业务编号建立关联','需要从资料地址取内部标识，容易漏关联或录错对象。建议将自由输入的标识改为按业务编号和名称选择的供应商下拉，回填名称。'),
135:('P2','采购询价和出口报价将最小正单价显示成零','报价比较可能误把低价当成免费。建议单价支持四位有效小数，金额独立按币种格式化。仅核实页面显示，未判断存储是否丢失精度。'),
136:('P2','已停用货代可再次停用，也能在新费用发票中选中','操作与档案状态不一致，可能误用停用对象。建议在新单过滤或禁用停用项，历史单据保留名称。停用详情应隐藏重复操作。未提交发票，未判断保存结果。'),
137:('P2','已过有效期的核销单未进入已逾期筛选','催收可能漏单。建议核对到期状态的计算、刷新和任务调度，明确待提醒与逾期的规则。只确认当前部署的可见结果，未判定后台原因。')}
details=['# UIQA533 · 统一缺陷清单',meta,'下列问题在本轮独立环境复核。技术根因待定位，未修改产品代码。']
for i,(p,title,impact)in desc.items():
 group=[t for t in fails if t['defect_id']==f'Q1207-{i}']
 assert group
 details += [f'## Q1207-{i} · {p} · {title}',impact,table(group)]
md('统一缺陷清单','\n\n'.join(details))
bykey={key(t):t for t in rows+reg}
assert len(bykey)==31
files={};found=set();allrows=[];closed=[]
m=['# UIQA533 · 合并矩阵','',meta,'','|批次|页面|通过|失败|未测|不适用|','|---|---|---:|---:|---:|---:|']
for f in sorted(site.glob('B0*/matrix.json')):
 pp=read(f)
 for p in pp:
  for c in p['checks']:
   k=p['route'],c['id']
   if k in bykey:
    t=bykey[k];assert k not in found
    assert c['result']==('通过'if t in reg else '未测') or c.get('reason','').startswith('UIQA533'),k
    found.add(k)
    paths=['../'+prefix+z for z in [('统一缺陷清单.md'if t['result']=='失败'else'逐项执行台账.md'),*t['evidence']]]
    assert all((f.parent/z).is_file()for z in paths)
    c.update(result=t['result'],reason='UIQA533 2026-12-18。'+t['reason'],evidence=list(dict.fromkeys(c['evidence']+paths)))
    if t.get('defect_id'):c['defect_id']=t['defect_id']
   allrows.append(c)
  if all(t['result']in ('通过','不适用')for t in p['checks']):closed.append(p['route'])
  m.append('|'+f.parent.name+'|'+p['page']+'|'+'|'.join(map(str,tally(p['checks']).values()))+'|')
 files[f]=pp
assert len(allrows)==2016 and found==set(bykey)
md('结果矩阵','\n'.join(m))
stats=tally(rows);summary=tally(allrows)
print('全站',summary, len(closed))
images=sorted(Path('screenshots').glob('*.png'))
for f in images:
 b=f.read_bytes()[:24];assert b[:4]==b'\x89PNG'
assert len(fails)==summary['失败'] and len(pending)==summary['未测']
md('截图索引',f'# UIQA533 · {len(images)} 张截图\n\n'+'\n'.join(f'- [{p.stem}]({p})'for p in images))
writes=dict(origin='http://127.0.0.1:18530',products=1,suppliers=1,customers=1,partners=1,supplier_quotes=2,invoice_notice_drafts=1,shipment_approved=1,misc_items=1,allocations=3,verification_documents=1,reimbursements_rejected=1,stock_orders_submitted=2,inventory_posted=0)
md('验收报告',f"""# UIQA533 · 剩余条款核验

{meta}

本轮涉及 24 个页面入口，按路由和条款去重共 29 项，14 通过、4 失败、4 不适用、7 未测。另有采购询价和付费管理 D02 两项历史通过条款改判失败，共 6 个失败点，合并为 4 个问题。未修改应用代码，未提交推送。

与历史批次合并后，2016 项中通过 1503、失败 6、未测 7、不适用 500。{len(closed)} 个页面在合并台账中没有未测或失败。未在 8080 复核当前构建。8080 新标签登录过期，不能把独立账套验证结论直接用于它。

## 判定范围

F04 按实际可取得的异常或边界数据展示判定。依据检查表第 3 节和前次[边界样本参考](../round-530/测试数据/异常边界对照.csv)，保留原单号、缺失值、精度、跨页金额、拒绝原因及操作前后状态。用两个真实标签页独立操作，保留两页截图和可见字段。仅实际存在的异常样本或明确触发的保护流程计入结果。已测试拦截不等于验证了历史超发、超收、负留样、部分核付、超退等所有组合。没有通过数据库改数或新增异常账务来追求覆盖率。

三个 E06 在有图商品、业务详情和三档表单上验证，结合当前导出报价、采购合同和打样单的组件与字段模型，均无独立原图或附件查看功能。C08 在结算页只能取得一种状态，唯一允许值为 locked。以上 4 项不适用，不计入通过。

未测保留开票通知超收票、付费管理超付、财务报表原生日历面板和 MCP 接入四项。MCP 仅检查关闭页面、开关焦点及退出，没有签发或复制凭据。历史异常待从合适账套只读比对。日期首尾输入及业务选项已测，原生面板边缘需另取可见证据。

## 交付

[覆盖矩阵](页面覆盖矩阵.md) · [逐项台账](逐项执行台账.md) · [缺陷清单](统一缺陷清单.md) · [合并矩阵](结果矩阵.md) · [数据变更](业务变更.md) · [未测](未测项.md) · [原图 {len(images)} 张](截图索引.md)
""")
for f in Path('.').glob('*.md'):
 for z in re.findall(r'\]\(([^)]+)\)',f.read_text()):
  assert (f.parent/z).exists(),(f,z)
assert summary==dict(通过=1503,失败=6,未测=7,不适用=500)
if '--write'in sys.argv:
 for f,d in files.items():save(f,d)
 s=read(site/'ledger-summary.json')
 s.update(date='2026-12-18',status='in_progress',active_batch='B01 至 B03 · UIQA533',results=summary,pages_accepted=len(closed),latest_report=prefix+'验收报告.md',latest_standard_targets=29,latest_standard_concluded=22,latest_standard_unmeasured=7,latest_standard_results=stats,latest_standard_ledger=prefix+'逐项执行台账.md',latest_standard_additional_failures=2,latest_first_time_concluded=22,latest_first_time_results=stats,latest_primary_targets=29,latest_supplemental_regressions=2,latest_reopened=2,latest_business_changes=prefix+'业务变更.md',latest_business_writes=writes,latest_standard_after_retest=None,initial_standard_results=stats,observed_bundle_after_login='index-cY6eVB3v.js',browser_blocker='8080 登录过期，18530 独立账套操作已保留证据。')
 save(site/'ledger-summary.json',s)
 f=site/'统一缺陷清单.md'
 if not f.read_text().startswith('## 2026-12-18 UIQA533'):
  f.write_text('## 2026-12-18 UIQA533 · 4 个待修复问题\n\n原 29 项中通过 14、失败 4、不适用 4、未测 7。另有 2 条追加回归失败。全站合并通过 1503、失败 6、不适用 500、未测 7。\n\n'+'\n'.join(f'- Q1207-{i} {t[0]} {t[1]}'for i,t in desc.items())+f'\n\n[缺陷和复现证据]({prefix}统一缺陷清单.md) · [台账]({prefix}逐项执行台账.md) · [剩余项]({prefix}未测项.md)\n\n---\n\n'+f.read_text())
