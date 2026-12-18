from pathlib import Path
def copy(name,source=None):
 s=Path((source or name)+'.mjs').read_text().replace("round-532'","round-532/复验'").replace('index-CFy18dfB','index-cY6eVB3v').replace("'p27'","'p45'").replace("'p28'","'p46'").replace("dir+'/../../UIQA-20261117","dir+'/../../../UIQA-20261117")
 if name=='财务翻页':
  import re
  s=re.sub(r'^const routes=.*$',"const routes=['/finance/receipts','/finance/payments','/finance/fees','/finance/tax','/finance/settlement']",s,flags=re.M)
 if name=='入仓校验':
  s=s.replace('PC-FWJFPW','PC-BAG2EA').replace("await fill('库位','UIQA532-A01')","await fill('库位','UIQA532-A01');await fill('经办人','')").replace(" await select(p,'PC-PXXF6Q','PC-PXXF6Q');r.switch=await state('io-switch',d)","")
 if name=='双行查验':
  s=s[:s.index('const a=await get(\'双商品\')')]+"const r=await get('../双行任务'),t='/quality/tasks'\n"+s[s.index("await run('双行切换'"):]
 if name=='复查错误':
  s=s.replace("get('QC建档'))[1]","get('../QC建档'))[2]")
 Path('复验/'+name+'.mjs').write_text(s)
for file in ['辅助','审辅助','切换订单','入仓校验','双行查验','复查错误']: copy(file)
copy('财务翻页','分页')
