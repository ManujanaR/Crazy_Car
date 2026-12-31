// Plays the start of the story with real keys and a real mouse: films, bed, coffee, key, front door, car, open road; then Restart and back inside.
// node Source/test-story.mjs [folder for pictures]
import assert from 'node:assert/strict'
import {existsSync,createReadStream} from 'node:fs'
import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {browse,wait} from './chrome.mjs'
import {again,films,length,parts,shotAt,errand,onRoad} from './story.mjs'

// The script itself: every film exists, times fit, and each line and title is over before its film is.
for(const q of [...parts,...again])if(q.film)assert.ok(films[q.film])
for(const [name,f] of Object.entries(films)){
 for(const l of f.lines||[])assert.ok(l.at+1<length(f),name+': '+l.text)
 for(const l of f.titles||[])assert.ok(l.at+l.time<=length(f)+.01,name+': '+l.big)
 assert.equal(shotAt(f,0).shot,f.shots[0]);assert.equal(shotAt(f,length(f)+9).shot,f.shots.at(-1));assert.equal(shotAt(f,length(f)+9).share,1)
}
assert.match(errand({seated:false},9,true),/9 m/);assert.match(errand({seated:true},0,false),/door/);assert.ok(onRoad({seated:true,ready:true,cross:-3,v:2})&&!onRoad({seated:true,ready:true,cross:-13,v:2}))

const root=fileURLToPath(new URL('..',import.meta.url)),web=createServer((q,r)=>{
 const f=q.url==='/'?root+'Drive.html':/^\/Ready\/(Light\/)?[a-z0-9]+\.glb$/.test(q.url)&&root+q.url.slice(1);if(!f||!existsSync(f))return r.writeHead(404).end()
 r.writeHead(200,{'Content-Type':f.endsWith('html')?'text/html; charset=utf-8':'model/gltf-binary'});createReadStream(f).pipe(r)
})
await new Promise(r=>web.listen(0,'127.0.0.1',r))
try{await browse(`http://127.0.0.1:${web.address().port}/`,process.argv[2],async({call,ev,until,press,says,shot})=>{
 const text=id=>ev(`(e=>e.hidden?'':e.textContent)(document.getElementById('${id}'))`),film=()=>ev(`document.body.classList.contains('cinema')`)
 const key=(type,code)=>call('Input.dispatchKeyEvent',{type,code,key:code})
 const tap=async code=>{await key('keyDown',code);await key('keyUp',code)}
 // Walk or drive until something is true. `far` is the distance in the line at the top.
 const hold=async(code,done,what)=>{await key('keyDown',code);const end=Date.now()+22000;while(!await done()){if(Date.now()>end){await shot('story-stuck');throw Error('Stuck: '+what+' · '+await text('goal'))}await wait(40)}await key('keyUp',code)}
 const far=async()=>+((await text('goal')).match(/(\d+) m$/)?.[1]??0),within=n=>async()=>await far()<=n,after=ms=>{const end=Date.now()+ms;return async()=>Date.now()>end}
 const turn=async quarter=>{const dx=quarter*Math.PI/2/.005;for(const [type,x] of [['mousePressed',800],['mouseMoved',800+dx/2],['mouseMoved',800+dx],['mouseReleased',800+dx]])await call('Input.dispatchMouseEvent',{type,x,y:400,button:'left',buttons:1,clickCount:1});await wait(80)}
 await until(`!!document.getElementById('story').onclick`,'start screen');await wait(300);await shot('story-start');await press('#story')
 await until(`document.getElementById('status').hidden&&document.body.classList.contains('cinema')`,'first film');await wait(5200);assert.ok(await film());await shot('story-film')
 await tap('Space');await wait(300);assert.ok(await film(),'waking up follows');assert.equal(await text('goal'),'');await tap('Space')
 await says('Answer');await tap('KeyW');await tap('Enter');await until(`!document.getElementById('words').hidden`,'Alex speaks');assert.match(await text('words'),/^Alex: /);await tap('Space')
 await until(`document.getElementById('goal').textContent.includes('coffee')`,'coffee');const start=await far();assert.ok(start>12)
 // Out of the bedroom, along the hall, between table and armchair to the kitchen, sliding along whatever stands in the way
 await hold('KeyW',after(2600));await turn(.26);await key('keyDown','KeyA');await hold('KeyW',within(6),'hall');await key('keyUp','KeyA');await key('keyDown','KeyD');await hold('KeyW',async()=>!await far(),'coffee machine');await key('keyUp','KeyD');await says('Make a coffee');await shot('story-coffee')
 await tap('Enter');await tap('Enter');await until(`document.getElementById('goal').textContent.includes('key')`,'coffee is made')
 await turn(-2);await hold('KeyA',after(1300));await hold('KeyW',within(2),'table');await hold('KeyD',async()=>!await far(),'key');await says('Take the key');await shot('story-key');await press('#guide')
 await until(`document.getElementById('goal').textContent.includes('front door')`,'key is taken')
 await turn(2);await hold('KeyW',async()=>await far()>=16,'back past the table');await key('keyDown','KeyA');await hold('KeyS',after(2000));await hold('KeyW',after(2200));await hold('KeyS',async()=>!await far(),'front door');await key('keyUp','KeyA');await says('Open the door');await shot('story-door');await tap('Enter')
 await until(`document.body.classList.contains('cinema')`,'second film');await wait(4000);await shot('story-ride');await press('#skip')
 await until(`document.getElementById('goal').textContent.startsWith('Go to your M5')`,'outside');await shot('story-outside')
 await tap('KeyC');await until(`document.getElementById('goal').textContent==='Close the door'`,'in the car');await wait(900);await press('#guide')
 await says('Fasten');await press('#guide');await says('Hold brake');await press('#guide');await says('Start');await press('#guide');await says('Select Drive');await press('#guide');await says('Release parking');await press('#guide');await says('Release brake');assert.equal(await text('goal'),'Drive out to the road');await press('#guide')
 await hold('KeyW',film,'driveway');await wait(1500);await shot('story-world');await tap('Space')
 await until(`!document.body.classList.contains('cinema')&&document.getElementById('goal').hidden&&document.getElementById('skip').hidden`,'free world');await wait(1200);await shot('story-free')
 assert.equal(await ev(`document.querySelector('#gears .on').dataset.gear`),'D');assert.ok(await ev(`+document.getElementById('speed').textContent>30`));assert.ok(await ev(`document.getElementById('report').hidden`))
 // Restart puts the car back in front of the garage, and one can go inside again.
 await tap('Escape');await press('#reset');await until(`!document.getElementById('look').hidden&&document.getElementById('look').textContent.startsWith('Go inside your home')`,'home again')
 await tap('Enter');await until(`document.getElementById('look').textContent.startsWith('Back to the car')`,'inside again');await shot('story-inside');await tap('Enter');await until(`document.getElementById('look').textContent.startsWith('Go inside')`,'outside again')
});console.log('Story: every film, everything at home by keys and mouse, the car, the road, and home again')}finally{web.closeAllConnections();web.close()}
