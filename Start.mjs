import {createServer} from 'node:http'
import {createReadStream,existsSync,mkdirSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {execFile,spawn} from 'node:child_process'
import {homedir} from 'node:os'

const host='127.0.0.1',root=resolve(fileURLToPath(new URL('.',import.meta.url)))
// Only these files are served, and the prepared models in Ready/.
const files={'/Drive.html':'text/html; charset=utf-8','/voice/vosk.js':'text/javascript','/voice/model.tar.gz':'application/octet-stream'}
const server=createServer((req,res)=>{
 let pathname
 try{pathname=new URL(req.url,'http://'+host).pathname}catch{res.writeHead(400).end();return}
 if(pathname==='/')pathname='/Drive.html'
 const type=files[pathname]||(/^\/Ready\/(Light\/)?[a-z0-9]+\.glb$/.test(pathname)&&'model/gltf-binary')
 if(!type){res.writeHead(404).end();return}
 const selected=join(root,pathname)
 let stat
 try{stat=statSync(selected)}catch{res.writeHead(404).end();return}
 res.setHeader('Content-Type',type)
 res.setHeader('Content-Length',stat.size)
 if(req.method==='HEAD'){res.end();return}createReadStream(selected).pipe(res)
})
server.on('error',async error=>{
 // Started a second time: show the game that is already running.
 if(error.code==='EADDRINUSE'&&!process.argv.includes('--no-browser')&&await fetch('http://'+host+':45890/Drive.html',{method:'HEAD'}).then(r=>r.ok,()=>false))return fast('http://'+host+':45890/')
 console.error(error.code==='EADDRINUSE'?'The simulator is already running, or another program uses port 45890. Open http://'+host+':45890/ or close that program and try again.':error.message)
 process.exit(1)
})
// The browser the computer opens links with
const usual=url=>execFile({darwin:'open',win32:'explorer'}[process.platform]||'xdg-open',[url],err=>{if(err&&process.platform!=='win32')console.log('Open the link above.')})
// Further arguments go to Chrome.
// Laptops with two graphics chips give browsers the slow one. An own Chrome window with an own profile runs on the NVIDIA chip.
// On Windows the own window of Edge or Chrome puts the game's icon in the taskbar.
function fast(url){
 const windows=process.platform==='win32',icd='/usr/share/vulkan/icd.d/nvidia_icd.x86_64.json',chrome=(windows?[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA].filter(Boolean).flatMap(p=>[join(p,'Google/Chrome/Application/chrome.exe'),join(p,'Microsoft/Edge/Application/msedge.exe')]):['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/brave-browser']).find(existsSync)
 if(process.argv.includes('--normal')||!chrome||!windows&&(!existsSync(icd)||!existsSync('/proc/driver/nvidia/version')))return usual(url)
 const profile=windows?join(process.env.LOCALAPPDATA||homedir(),'Crazy_Car'):join(homedir(),'.local/share/bmw-simulator');mkdirSync(profile,{recursive:true})
 const began=Date.now(),game=spawn(chrome,['--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--app='+url,'--start-maximized',...(windows?[]:['--class=CrazyCar','--ozone-platform=x11','--use-angle=vulkan','--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE','--disable-webgl-image-chromium','--ignore-gpu-blocklist']),...process.argv.slice(2)],{stdio:'ignore',env:windows?process.env:{...process.env,VK_DRIVER_FILES:icd}})
 console.log('Opened in an own window'+(windows?'':' on the NVIDIA chip')+'. '+(windows?'Start.bat':'./Start.sh')+' --normal opens your usual browser.')
 game.on('error',()=>usual(url)).on('exit',code=>{if(code&&Date.now()-began<8000)usual(url);else if(Date.now()-began>8000)process.exit()})
}
server.listen(45890,host,()=>{
 const url='http://'+host+':'+server.address().port+'/'
 console.log('BMW simulator · '+url+' · Ctrl+C to stop')
 if(!process.argv.includes('--no-browser'))fast(url)
})
