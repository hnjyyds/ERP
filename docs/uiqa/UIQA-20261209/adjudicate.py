import json
from pathlib import Path
p=Path(__file__).parent
load=lambda name:json.loads((p/name).read_text())
rows=[]
def add(page,region,check,scene,viewport,action,expected,actual,result,evidence,reason=''):
 rows.append(dict(page=page,region=region,checks=check,scene=scene,viewport=viewport,action=action,expected=expected,actual=actual,result=result,evidence=evidence,reason=reason))
for x in load('card-counts.json'):
 failed='-failed-' in x['id'];title=next(c['title'] for c in x['cards'] if c['metric']=='—') if failed else {'tax':'核销退税','misc':'杂费管理','settlement':'结算核算','reimbursements':'报销管理','port':'口岸数据导入'}.get(x['id'].split('-')[1],x['id'])
 add('/finance',title+'入口计数','A05/F02', '独立读取失败' if failed else '恢复重试',x['viewport'],'仅阻断该GET→刷新→解除阻断→点击重试','失败显示不可用并常驻提示；成功恢复真实计数','—、数量暂不可用、部分入口数量未能读取' if failed else '数量恢复1，提示消失；金额摘要保持','通过',['card-counts.json','screenshots/'+x['id']+'.png'],'仅这5个来源的失败/恢复；大数据total仍缺真实UI样本')
for name,route,region in [('shortcut-draft.json','/','管理快捷入口'),('tax-draft.json','/finance/tax','核销单领用')]:
 data=load(name)
 for w in [1440,1280,390]:
  xs=[x for x in data if x['viewport'][0]==w and ('default-' in x['id'] or 'reopened-' in x['id'] or 'filled' in x['id'])]
  add(route,region,'D01/D06/D07', '完整可编辑草稿→取消→重开',[w,900 if w==1440 else 720 if w==1280 else 844],'填写各可编辑字段，仅点击明确的关闭/取消，重新打开','恢复默认字段与顶部位置；末尾按钮可达','字段恢复默认；390px核销通过外层modal-wrap滚动到末尾，再开回顶部' if 'tax' in name else '名称和目标清空，图标layout-dashboard，排序100；刷新配置仍0条','通过',[name]+['screenshots/'+x['id']+'.png' for x in xs],'仅新增草稿取消路径；未提交、未验证编辑切换记录及所有退出方式')
for x in load('report-checkbox.json'):
 add('/finance/reports','包含已登记','B07/G03','Space勾选并查询' if x['checked'] else 'Space取消并查询',x['viewport'],'键盘Space切换，实际点击查询','选中1条，取消0条；复选框与文字同行居中',f"选中={x['checked']}，结果{x['rows'].__len__()}条；图形{x['input']['height']}px，标签{x['label']['height']}px",'通过',['report-checkbox.json',f"screenshots/checkbox-{x['viewport'][0]}-{x['state']}.png"],'仅该控件；不是整页所有键盘路径通过')
# Table rows are added only after visual review of final screenshots.
if (p/'table-review-approved.json').exists():
 data=load('table-readonly.json');plan=load('table-coverage-plan.json')
 for page in plan:
  for w in [1440,1280,390]:
   xs=[x for x in data if x['route']==page['route'] and x['viewport'][0]==w]
   assert len(xs)==3 and not any(x['rootOverflow'] for x in xs)
   add(page['route'],'主列表首/末列、末行和分页','B02/B08/C07/G01/G04','当前有数据列表',xs[0]['viewport'],'侧栏进入→实际滚到表首→表内横滚末列→纵滚末行及分页','同一行内容垂直居中，状态/日期可读；末列操作及分页可见，整页不横溢','已查看三状态截图；当前样本行内对齐、列宽与滚动通过','通过',['table-readonly.json']+['screenshots/'+x['id']+'.png' for x in xs],'当前主列表与样本；详情/弹窗/其他状态、大数据与分页切换不据此签收')
(p/'逐场景台账.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
md='# 逐场景执行台账\n\n本表通过仅指具体场景；A～G整项与整页结果见原三批矩阵。实际操作使用ego-lite，截图均经查看。\n\n|页面|区域|编号|场景/视口|操作|预期|实际|结果|证据|边界|\n|---|---|---|---|---|---|---|---|---|---|\n'
for x in rows:
 cells=[x['page'],x['region'],x['checks'],x['scene']+' / '+'×'.join(map(str,x['viewport'])),x['action'],x['expected'],x['actual'],x['result'],'、'.join(f'[{Path(e).name}]({e})' for e in x['evidence']),x['reason']]
 md+='|'+'|'.join(str(s).replace('|','／').replace('\n',' ') for s in cells)+'|\n'
(p/'逐场景执行台账.md').write_text(md)
print('Adjudicated scenario rows:',len(rows))
