const p=(await taskSpace(13)).page('p1'),fs=await import('node:fs/promises')
const s=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs')
const d='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209',out=[]
async function reveal(selector){for(let i=0;i<5;i++){const r=await p.evaluate(selector=>{const e=document.querySelector(selector);if(!e)throw Error('Missing reveal target');const r=e.getBoundingClientRect();return{top:r.top,bottom:r.bottom,h:innerHeight,w:innerWidth}},selector);const dy=r.top<100?r.top-130:r.bottom>r.h-24?r.bottom-r.h+48:0;if(!dy)return;await p.mouse.move(r.w-20,r.h/2);await p.mouse.wheel(0,dy);await s.ready(p)}}
const cases=[['tax','核销退税','verification-documents'],['misc','杂费管理','misc-fee-items'],['settlement','结算核算','settlements'],['reimbursements','报销管理','reimbursements'],['port','口岸数据导入','port-import-batches']]
for(const [w,h]of[[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false})
 await s.financeHome(p)
 for(const[key,title,endpoint]of cases){
  await p.cdp('Network.enable');await p.cdp('Network.setBlockedURLs',{urls:['*/api/v1/finance/'+endpoint+'*']})
  try{
   await p.reload();await s.ready(p);await p.waitForFunction(()=>!document.querySelector('.ant-message-notice'))
   const position=cases.findIndex(c=>c[0]===key)+5;await reveal('.finance-module-card:nth-child('+position+')');
   const bad=await s.observe(p,'count-'+key+'-failed-'+w,d,out)
   const card=bad.cards.find(c=>c.title===title)
   if(card?.metric!=='—'||!bad.text.includes('部分入口数量未能读取'))throw Error('Failed count was not identified: '+title)
   await p.cdp('Network.setBlockedURLs',{urls:[]})
   await reveal('.finance-home .ant-alert button');await s.readButton(p,'重试');await s.ready(p)
   await reveal('.finance-module-card:nth-child('+position+')');const good=await s.observe(p,'count-'+key+'-retried-'+w,d,out)
   if(good.cards.find(c=>c.title===title)?.metric!=='1'||good.text.includes('部分入口数量未能读取'))throw Error('Count did not recover: '+title)
  }finally{await p.cdp('Network.setBlockedURLs',{urls:[]})}
  await fs.writeFile(d+'/card-counts.json',JSON.stringify(out,null,2))
 }
}
console.log({verified:out.length});console.log((await p.snapshot()).slice(-300))
