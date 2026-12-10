const p=(await taskSpace(13)).page('p1'),fs=await import('node:fs/promises')
const safe=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261207/continuous/safe-dialog-driver.mjs')
const read=await import('/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209/read-only-session.mjs')
const d='/Users/dev/Documents/新裴贸易/docs/uiqa/UIQA-20261209',out=[]
async function home(){await read.ready(p);await read.noDialog(p);await read.menu(p);await p.snapshot();await p.click('loc=href:/');await read.ready(p)}
async function capture(id){await read.ready(p);const state=await safe.readDialogState(p);const active=state.dialogs.filter(x=>x.visible);if(active.length!==1||active[0].title!=='管理快捷入口')throw Error('Unexpected manager state');const data=await p.evaluate(()=>{const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';const dialog=[...document.querySelectorAll('[role=dialog]')].find(visible);const values={};for(const name of ['名称','目标页面','图标','排序']){const e=dialog.querySelector('[aria-label="'+name+'"]');if(!e||!visible(e))throw Error('Missing known field');values[name]=e.value}return{url:location.href,viewport:[innerWidth,innerHeight],values,rows:[...document.querySelectorAll('.dashboard-shortcut-managed-row')].map(e=>e.innerText),dialog:dialog.getBoundingClientRect().toJSON(),bundle:[...document.scripts].map(e=>e.src)}});if(data.rows.length!==0)throw Error('Unexpected persisted shortcut: stop, do not clean up automatically');await p.screenshot({path:d+'/screenshots/'+id+'.png'});out.push({id,...data});await fs.writeFile(d+'/shortcut-draft.json',JSON.stringify(out,null,2));return data}
for(const[w,h]of[[1440,900],[1280,720],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await home()
 await safe.openKnownDraft(p,'管理快捷入口');await read.ready(p);const initial=await capture('shortcut-default-'+w)
 await p.fill('input[aria-label="名称"]','UIQA-DRAFT-NO-SUBMIT-'+w)
 await p.selectOption('select[aria-label="目标页面"]',{label:'商品资料'})
 await p.selectOption('select[aria-label="图标"]',{label:'待办'})
 await p.fill('input[aria-label="排序"]','77')
 const filled=await capture('shortcut-filled-'+w)
 if(filled.values['名称']!==('UIQA-DRAFT-NO-SUBMIT-'+w)||filled.values['排序']!=='77'||filled.values['目标页面']===initial.values['目标页面']||filled.values['图标']===initial.values['图标'])throw Error('Draft fields not changed as intended')
 await safe.closeKnownDraft(p,'cancel');await safe.openKnownDraft(p,'管理快捷入口');await read.ready(p)
 const reopened=await capture('shortcut-reopened-'+w)
 if(JSON.stringify(reopened.values)!==JSON.stringify(initial.values))throw Error('Draft reset failed')
 await safe.closeKnownDraft(p,'x')
}
await p.reload();await read.ready(p);await safe.openKnownDraft(p,'管理快捷入口');await capture('shortcut-refreshed-empty');await safe.closeKnownDraft(p)
console.log({verified:out.length,noSubmitButtonClicked:true});console.log((await p.snapshot()).slice(-250))
