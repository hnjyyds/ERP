from pathlib import Path
import os,json,struct,re
os.chdir(Path(__file__).resolve().parent)
def read(p):return json.loads(Path(p).read_text())
def save(p,v):Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def md(p,v):Path(p).write_text(v.strip()+'\n')
data=read('热区复验.json');build=data['build']
baseline=read('初验/热区复验.json')
assert data['closed']and baseline['closed']and build!=baseline['build']
assert len(data['checks'])==7
assert [x['view'][0]for x in data['checks']]==[390,390,1440,1280,720,360,320]
table=['|视口|标签|可用按钮数|按钮外框|实测最小宽高|文字间距|中心与四边|证据|','|---|---|---:|---|---|---|---|---|']
for c in data['checks']:
 d=c['view'];x=c['rows']
 assert len(x)==4 and all(r['center']and r['hit'] and all(r['edges']) and r['focusable'] and r['focused']for r in x),(d,x)
 assert all(r['valueGap']>=0 and r['width']==d[0] and r['right']<=d[0] for r in x)
 assert all(t['apart']and t['fit']and t['actionsRight']<=d[0] for t in c['titles']),(d,c['titles'])
 w,h=[min(r['range'][i] for r in x) for i in (0,1)]
 if d[0]<=720:assert min(w,h)>=44 and all(min(r['box'])>=44 for r in x)
 else:assert all(r['box']==[24,28]for r in x)
 table.append('|%d×%d|%s|4|%d×%d|%d×%d|%d px|命中|[首屏](%s) · [连接区](%s)|'%(d[0],d[1],c['which'],*x[0]['box'],w,h,min(r['valueGap']for r in x),c['header']['shot'],c['visible']['shot']))
print(build,'热区与标题核验完成')
