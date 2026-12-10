import json,re,sys
from pathlib import Path
p=Path(__file__).parent

def rgba(s):
 n=list(map(float,re.findall(r'[\d.]+',s)));return n[:3]+([n[3]] if len(n)>3 else [1]) if len(n)>=3 else [255,255,255,1]
def blend(f,b):return [f[i]*f[3]+b[i]*(1-f[3]) for i in range(3)]+[1]
def lum(c):
 s=[v/255 for v in c[:3]];a=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in s];return sum(v*w for v,w in zip(a,[.2126,.7152,.0722]))
results=[]
for file in sys.argv[1:]:
 for x in json.load(open(p/file)):
  for t in x.get('texts',[]):
   if t['disabled'] or not t['text'] or any(float(a['opacity'])!=1 for a in [t]+t['ancestors']):continue
   bg=[255,255,255,1]
   for a in reversed([{'bg':t['bg']}]+t['ancestors']):bg=blend(rgba(a['bg']),bg)
   fg=blend(rgba(t['color']),bg);l1,l2=sorted([lum(fg),lum(bg)]);ratio=(l2+.05)/(l1+.05)
   results.append({'file':file,'id':x['id'],'text':t['text'],'ratio':ratio,'color':t['color'],'effective_background':bg[:3],'size':t['fontSize'],'weight':t['fontWeight']})
(p/'contrast-results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
seen=set()
for r in results:
 key=(r['text'],r['color'],tuple(r['effective_background']))
 if r['ratio']<4.5 and key not in seen:print(r);seen.add(key)
print('measurements',len(results),'below4.5unique',len(seen))
