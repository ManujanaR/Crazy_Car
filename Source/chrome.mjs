// A Chrome without a window that the tests click through with a real mouse and real keys.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
export const wait=ms=>new Promise(r=>setTimeout(r,ms))
// Opens `url`, runs `test` with the tools below and closes Chrome again. Pictures go to the folder `out`, if there is one.
export async function browse(url,out,test){
 const profile=mkdtempSync(join(tmpdir(),'chrome-')),port=9700+process.pid%200
 const chrome=spawn(process.env.CHROME||'google-chrome',['--headless=new','--no-first-run','--user-data-dir='+profile,'--remote-debugging-port='+port,'--window-size=1600,900','--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist',url],{stdio:'ignore'})
 try{
  let page;for(let i=0;i<60&&!page;i++){await wait(500);page=await fetch(`http://127.0.0.1:${port}/json`).then(r=>r.json()).then(l=>l.find(x=>x.type==='page')).catch(()=>0)}
  const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r)
  let id=0;const open=new Map(),errors=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)open.get(m.id)(m.result);else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)}
  const call=(method,params={})=>new Promise(r=>{open.set(++id,r);ws.send(JSON.stringify({id,method,params}))})
  const ev=async x=>{const r=await call('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description);return r.result.value}
  const until=async(x,what)=>{for(let i=0;i<120;i++){if(await ev(x))return;await wait(250)}throw Error('Waited in vain: '+what+' · '+await ev(`document.getElementById('guide').textContent`))}
  const click=async(x,y)=>{for(const type of ['mouseMoved','mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})}
  const press=async sel=>{const [x,y]=await ev(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);await click(x,y)}
  const says=t=>until(`!document.getElementById('guide').hidden&&document.getElementById('guide').textContent.startsWith(${JSON.stringify(t)})`,t)
  const shot=async n=>{if(out){const r=await call('Page.captureScreenshot',{format:'jpeg',quality:90});writeFileSync(join(out,n+'.jpg'),Buffer.from(r.data,'base64'))}}
  await call('Runtime.enable')
  await test({call,ev,until,click,press,says,shot});assert.deepEqual(errors,[])
 }finally{const gone=new Promise(r=>chrome.on('exit',r));chrome.kill();await gone;rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:200})}
}
