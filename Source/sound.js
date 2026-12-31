import {noises,perform} from './score.mjs'
import {surfaces} from './physics.mjs'
import {at} from './course.mjs'
import {vehicles} from './vehicles.mjs'
const road=['road','gravel','meadow','scrape','squeal','fire','crackle','knock','hiss']
const weather=['rain','drum','pane','wind','blade','spray','sand','crunch']
const beds=['forest','town','sea']
const clamp=x=>Math.min(1,Math.max(0,x))

const exposed=(s,inside)=>!inside||s.glass.some(x=>x>.04)||Object.values(s.opening).some(x=>x>.04)

// The recorded V8: the revs of each piece, and where one hands over to the next
const v8=[['v8_idle',960],['v8_low',2000,1200,1650],['v8_mid',2500,2050,2450],['v8_high',4740,3000,4000]]
// How something at `q` sounds at `ear`: quieter with distance, from its side, higher while it comes closer. `near` is the distance of full loudness.
export function hear(ear,q,near=4){
 const dx=q.x-ear.x,dz=q.z-ear.z,d=Math.hypot(dx,dz)||.001,left=(dx*Math.cos(ear.yaw)-dz*Math.sin(ear.yaw))/d,away=(((q.vx||0)-(ear.vx||0))*dx+((q.vz||0)-(ear.vz||0))*dz)/d
 return {gain:Math.min(1,(near/Math.max(near,d))**1.15),pan:-.85*left*Math.min(1,d/3),rate:343/Math.max(200,343+away)}
}
// Birds, streets and the sea around a place. Birds are silent at night and in bad weather.
export function surroundings(s){
 const p=at(s.index),forest=clamp(1-p.town-p.desert-p.coast)
 return {forest:forest*s.daylight*(1-clamp(Math.max(s.rainfall,s.snowfall)*1.6))*(1-.5*s.sky.wind)*(1-.6*s.snow),town:p.town*(.35+.65*s.daylight)*(1-.5*s.rainfall),sea:p.coast*(.55+.45*s.sky.wind)}
}
// `real`: the recorded V8 is there. `cut`: the cabin recordings too, which the public download leaves out.
export function levels(s,inside,real=false,cut=true){
 const road=clamp(Math.abs(s.v)/27),rpm=s.rpm
 const load=clamp(s.gas)*(s.shift?.35:1)
 const open=exposed(s,inside)
 const engine=s.ready&&s.ice?(open?1:.76)*(s.sound?1.18:.78)*clamp(rpm/650):0
 const up=clamp((rpm-850)/680),mid=clamp((rpm-1600)/800),high=clamp((rpm-2400)/1050)
 const pull=engine*up*(.34+.66*load)
 // The recordings end near 3100 rpm. The top one follows the engine to its 7200 rpm redline.
 const rate=base=>Math.min(1.68,Math.max(.78,rpm/base)),top=Math.max(.78,rpm/3070)
 const outside=inside?0:1,spd=Math.abs(s.v)
 const flats=s.damage.wheels.filter(w=>w.flat).length,hard=surfaces[s.surface].rough?0:1
 const slide=Math.abs(s.lateral)+Math.abs(s.yawRate)*1.2,dry=(1-.65*s.wet)*(1-s.snow),full={}
 if(real){
  // Outside the pipes, inside the same note through the body, taking over where the cabin recordings end
  const share=inside?(open?.55:cut?.22+1.05*clamp((rpm-3000)/1200):.75+.5*clamp((rpm-3000)/1200)):1.15
  for(const [i,[name,base,from,to]] of v8.entries()){const next=v8[i+1],a=i?clamp((rpm-from)/(to-from)):1,b=next?1-clamp((rpm-next[2])/(next[3]-next[2])):1;full[name]=[engine*share*(.42+.58*load)*(.75+.35*clamp(rpm/6000))*Math.sqrt(a*b),Math.max(.6,rpm/base)]}
 }
 const cabin=real&&inside?1-.75*clamp((rpm-3300)/1100):real?.3:1,tail=real?0:outside
 return {
  ...full,
  idle:[cabin*engine*(1-up)*.73,rate(800)],
  low:[cabin*pull*(1-mid),rate(1490)],
  mid:[cabin*pull*mid*(1-high),rate(2190)],
  high:[cabin*pull*high,top],
  coast:[cabin*engine*up*(1-load)*.52,rate(1740)],
  exhaust_low:[tail*engine*(.35+.65*load)*(1-mid)*.8,rate(1490)],
  exhaust_mid:[tail*pull*mid*(1-high)*.85,rate(2190)],
  exhaust_high:[tail*pull*high*.9,top],
  // IconicSounds Electric: a rising tone while the car moves without the engine.
  electric:[s.ready&&!s.ice&&!s.park&&s.gear!=='R'?(open?.6:1)*(s.sound?1.3:.8)*clamp(spd/4)*(.35+.65*clamp(s.gas)):0,1+spd/22+.12*clamp(s.gas)],
  rain:[clamp(s.rainfall)*(open?1:.4),1],
  // Drops on the roof and the glass, wind around the body, and the rubber of the wipers
  drum:[inside?clamp(s.rainfall)*.95:0,.9+.2*clamp(s.rainfall)],
  wind:[clamp(s.sky.wind-.2+.25*s.gust)*(open?.75:.4),.7+.4*s.sky.wind+.2*s.gust],
  blade:[(s.swish||0)*(inside?.35:.08),.8+.4*(s.swish||0)],
  // Water thrown up by the tyres, sand hissing past, and snow pressed flat
  spray:[hard*s.wet*(1-s.snow)*clamp(spd/22)*(open?.8:.45),.75+.35*clamp(spd/40)],
  sand:[s.sand*(open?.8:.4),1+.15*s.gust],
  crunch:[s.snow*clamp(spd/8)*(open?.9:.6),.7+.5*clamp(spd/25)],
  road:[road*(open?.6:.55)*(1-.5*s.snow),.8+.38*road],
  // Stones and sand under the tyres
  gravel:[(s.surface==='grass'&&real?0:surfaces[s.surface].rough)*clamp(spd/9+Math.min(1,s.slip/5)*.4)*(open?.5:.3)+flats*.35*clamp(spd/9),.7+.5*clamp(spd/30)],
  meadow:[s.surface==='grass'&&real?clamp(spd/9)*(open?.6:.3):0,.75+.5*clamp(spd/30)],
  // Rubber that slides over dry asphalt
  squeal:[hard*dry*clamp(Math.max((slide-2.6)/5,(s.slip-2)/5,s.brake>.9&&spd>12?.12:0))*clamp(spd/4+s.slip/6)*(open?1.3:.95),.85+.3*clamp(spd/35)],
  // Drops on the windscreen
  pane:[inside?clamp(s.rainfall)*.55:0,1],
  // Flames, an engine without oil, and steam from the radiator
  fire:[s.damage.fire*(open?1:.55),.9+.2*s.damage.fire],
  crackle:[s.damage.fire*(open?.8:.45),1],
  knock:[s.ice&&s.damage.oilLevel<.3?(open?.9:.6)*clamp((.3-s.damage.oilLevel)*6):0,Math.max(.5,rpm/1500)],
  hiss:[s.damage.leak&&s.damage.coolant>0?s.damage.leak*(open?.35:.12)*clamp((s.heat-60)/40):0,1],
  // Metal along a rail or a wall
  scrape:[(s.damage.scrape||0)*(open?1:.7),.8+.4*clamp(spd/25)]
 }
}

export function audio(){
 let ac,mix,tail,ownPan,world,wall
 let revOsc=null,revSub=null,revGain=null,nextBeep=0,hornOsc=null,hornOsc2=null,hornGain=null,lastSpoken='',lastSpokenAt=0
 const volume={motor:.74,air:.44,weather:.6,world:.6,voice:.82},players=[],clips={},active={}
 const bank=typeof document!=='undefined'?JSON.parse(document.getElementById('recordings')?.textContent||'{}'):{}
 volume.horn=.72;volume.film=.7
 let voiceOn=true
 let pickedVoice=null
 function selectVoice(){
  if(typeof window==='undefined'||!window.speechSynthesis)return null
  const list=window.speechSynthesis.getVoices()||[]
  return list.find(v=>/en-(GB|US|AU)/i.test(v.lang)&&/natural|samantha|daniel|serena|google|aria|libby/i.test(v.name))
   ||list.find(v=>/^en/i.test(v.lang))||list[0]||null
 }
 if(typeof window!=='undefined'&&window.speechSynthesis){
  pickedVoice=selectVoice()
  if(window.speechSynthesis.onvoiceschanged!==undefined){
   window.speechSynthesis.addEventListener('voiceschanged',()=>{pickedVoice=selectVoice()})
  }
 }
 function chime(kind='info'){
  if(!ac||volume.voice<=.01)return
  const now=ac.currentTime
  const notes=kind==='warn'?[587,440]:kind==='ready'?[523,659,784]:[523,659]
  notes.forEach((freq,i)=>{
   const o=ac.createOscillator(),g=ac.createGain()
   o.type='sine';o.frequency.value=freq
   const t=now+i*.085
   g.gain.setValueAtTime(.0001,t)
   g.gain.exponentialRampToValueAtTime(.065*volume.voice,t+.016)
   g.gain.exponentialRampToValueAtTime(.0001,t+.22)
   o.connect(g).connect(mix);o.start(t);o.stop(t+.24)
  })
 }
 // Estimated end of the current sentence, so the microphone ignores the car's own voice.
 let quiet=0
 // `manner`: {rate,pitch} of somebody else than the car, who speaks without its chime
 function speak(text,kind='info',force=false,manner){
  if(!voiceOn||!text||typeof window==='undefined'||volume.voice<=.01)return
  const now=performance.now()
  if(!force&&text===lastSpoken&&now-lastSpokenAt<1800)return
  lastSpoken=text;lastSpokenAt=now;quiet=now+700+text.length*75
  if(!manner)chime(kind)
  if(!window.speechSynthesis)return
  try{
   window.speechSynthesis.cancel()
   const u=new SpeechSynthesisUtterance(text)
   if(pickedVoice)u.voice=pickedVoice
   u.lang=pickedVoice?.lang||'en-GB'
   u.rate=manner?.rate??1.02;u.pitch=manner?.pitch??.96;u.volume=Math.min(1,volume.voice)
   window.speechSynthesis.speak(u)
  }catch{}
 }
 function updateReverse(s,open){
  if(!ac)return
  const activeRev=s.ready&&!s.park&&s.gear==='R'
  if(activeRev&&!revOsc){
   revOsc=ac.createOscillator();revSub=ac.createOscillator();revGain=ac.createGain()
   revOsc.type='triangle';revOsc.frequency.value=260
   revSub.type='sine';revSub.frequency.value=130
   revGain.gain.value=0
   revOsc.connect(revGain);revSub.connect(revGain);revGain.connect(mix)
   revOsc.start();revSub.start();nextBeep=ac.currentTime+.05
  }
  if(!revGain)return
  if(!activeRev){
   const o=revOsc,sub=revSub,g=revGain
   revOsc=revSub=revGain=null
   g.gain.setTargetAtTime(0,ac.currentTime,.04)
   setTimeout(()=>{try{o.stop();sub.stop()}catch{}},180)
   return
  }
  const spd=Math.abs(s.v)
  revOsc.frequency.setTargetAtTime(240+spd*48,ac.currentTime,.05)
  revSub.frequency.setTargetAtTime(120+spd*24,ac.currentTime,.05)
  revGain.gain.setTargetAtTime((open?.042:.024)*volume.air*(spd>.1?1:.45),ac.currentTime,.06)
  // Soft BMW-style interior reverse warning pulse when actually reversing
  if(spd>.15&&ac.currentTime>=nextBeep){
   nextBeep=ac.currentTime+.62
   const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
   o.type='sine';o.frequency.value=920
   g.gain.setValueAtTime(.0001,t)
   g.gain.exponentialRampToValueAtTime((open?.055:.035)*volume.air,t+.012)
   g.gain.exponentialRampToValueAtTime(.0001,t+.16)
   o.connect(g).connect(mix);o.start(t);o.stop(t+.18)
  }
 }
 function addLoop(name,buffer,out=mix,list=players){
  const voice=ac.createBufferSource(),gain=ac.createGain()
  voice.buffer=buffer;voice.loop=true;gain.gain.value=0
  voice.connect(gain).connect(out);voice.start()
  list.push({voice,gain,name});return gain
 }
 function unlock(){
  if(!window.AudioContext)return
  if(ac){if(ac.state==='suspended')ac.resume();return}
  ac=new AudioContext()
  mix=ac.createDynamicsCompressor();mix.connect(ac.destination)
  // The own exhaust: duller off the throttle, and from its side when one stands beside the car
  tail=ac.createBiquadFilter();tail.type='lowpass';tail.frequency.value=2000;ownPan=ac.createStereoPanner();tail.connect(ownPan).connect(mix)
  // Everything around the car passes through its body when the windows are shut.
  world=ac.createBiquadFilter();world.type='lowpass';world.frequency.value=9000;wall=ac.createGain();world.connect(wall).connect(mix)
  // The tailpipe note reuses the cabin recordings with more bass and a harder edge.
  const boom=ac.createBiquadFilter(),edge=ac.createWaveShaper(),bark=ac.createBiquadFilter(),pipe=ac.createGain()
  boom.type='lowshelf';boom.frequency.value=170;boom.gain.value=9
  edge.curve=Float32Array.from({length:513},(_,i)=>Math.tanh((i/256-1)*2.6));edge.oversample='2x'
  bark.type='peaking';bark.frequency.value=420;bark.Q.value=.8;bark.gain.value=5
  pipe.gain.value=.55
  boom.connect(edge).connect(bark).connect(pipe).connect(mix)
  // One second of a soft chord whose partials all fit the loop exactly.
  const hum=ac.createBuffer(2,24000,24000)
  for(let ch=0;ch<2;ch++){
   const lane=hum.getChannelData(ch)
   for(const [f,a] of [[110,.09],[165,.06],[220+ch,.05],[331-ch,.035],[495,.015]])for(let i=0;i<24000;i++)lane[i]+=a*Math.sin(2*Math.PI*f*i/24000+ch)
  }
  addLoop('electric',hum)
  // Two seconds of dull noise with sharper crackles, joined without a click
  const grit=ac.createBuffer(1,48000,24000),g=grit.getChannelData(0)
  for(let i=0,low=0,snap=0;i<50400;i++){
   low+=.12*(Math.random()*2-1-low);snap=Math.random()<.004?Math.random()*1.2:snap*.93
   const v=low*1.5+snap*(Math.random()*2-1)*.5
   if(i<48000)g[i]=v;else{const t=(i-48000)/2400;g[i-48000]=g[i-48000]*t+v*(1-t)}
  }
  if(!bank.gravel)addLoop('gravel',grit)
  // Looped noise from a function of the running sample, its end faded into its start
  const loop=(name,seconds,make)=>{
   if(bank[name])return
   const n=seconds*24000,b=ac.createBuffer(1,n,24000),lane=b.getChannelData(0)
   for(let i=0;i<n+2400;i++){const v=make(i);if(i<n)lane[i]=v;else{const t=(i-n)/2400;lane[i-n]=lane[i-n]*t+v*(1-t)}}
   addLoop(name,b)
  }
  const white=()=>Math.random()*2-1
  {let hit=0,tone=0,low=0;loop('drum',3,()=>{if(Math.random()<.006){hit=.3+Math.random()*.7;tone=.12+Math.random()*.3}hit*=.985;low+=tone*(white()-low);return low*hit*1.6})}
  {let a=0,b=0;loop('wind',6,i=>{a+=.035*(white()-a);b+=.06*(a-b);return b*7*(.65+.35*Math.sin(2*Math.PI*i/72000))})}
  {let a=0,b=0;loop('blade',1,()=>{a+=.3*(white()-a);b+=.06*(a-b);return (a-b)*.8})}
  {let a=0,b=0;loop('spray',3,()=>{const v=white();a+=.45*(v-a);b+=.08*(a-b);return (a-b)*.55})}
  {let a=0;loop('sand',4,i=>{const v=white();a+=.5*(v-a);return (v-a)*.4*(.6+.4*Math.sin(2*Math.PI*i/48000))})}
  {const tones=[610,1370,2230,3190].map(f=>[f,Math.random()*7]);let low=0,grip=0;loop('hiss',2,()=>{const w=white();const v=(w-low)*.3;low=w;return v});let deep=0,pop=0;loop('fire',4,()=>{deep+=.02*(white()-deep);if(Math.random()<.0006)pop=.3+Math.random()*.7;pop*=.985;return deep*2.6+pop*white()*.5})
   loop('knock',1,i=>{const t=(i%2400)/24000;return Math.exp(-t*70)*(Math.sin(2*Math.PI*310*t)+.6*Math.sin(2*Math.PI*870*t))*.7})
   loop('scrape',2,i=>{low+=.35*(white()-low);if(i%180===0)grip=.3+.7*Math.random();return grip*(low*.5+tones.reduce((v,[f,p])=>v+Math.sin(2*Math.PI*f*i/24000+p+low*3)*.07,0))})}
  {let hit=0,low=0;loop('crunch',2,()=>{if(Math.random()<.012)hit=.3+Math.random()*.7;hit*=.99;low+=.22*(white()-low);return low*(.25+hit*1.5)})}
  {let a=0,b=0;loop('road',4,()=>{a+=.09*(white()-a);b+=.01*(a-b);return (a-b)*1.6})}
  {let a=0,b=0;loop('rain',4,()=>{a+=.5*(white()-a);b+=.05*(a-b);return (a-b)*.35})}
  // Without a recording: the starter turns, then the engine catches and settles.
  if(!bank.startup){
   const b=clips.startup=ac.createBuffer(1,40800,24000),lane=b.getChannelData(0);let p=0
   for(let i=0;i<40800;i++){const t=i/24000,crank=t<.55;p+=2*Math.PI*(crank?28:53+95*Math.exp(-(t-.55)*3.2))/24000;lane[i]=(.5*Math.sin(p)+.3*Math.sin(2*p)+.15*Math.sin(3*p)+.15*white())*(crank?.5+.5*Math.sin(2*Math.PI*14*t):1)*Math.min(1,t/.04,(1.7-t)/.35)*.5}
  }
  const buffers={}
  for(const [name,data] of Object.entries(bank)){
   // '1:' marks one channel, everything else is stereo.
   const ch=data.startsWith('1:')?1:2,pcm=new Int16Array(Uint8Array.from(atob(ch===1?data.slice(2):data),c=>c.charCodeAt(0)).buffer),buffer=buffers[name]=ac.createBuffer(ch,pcm.length/ch,24000)
   for(let k=0;k<ch;k++){
    const lane=buffer.getChannelData(k)
    for(let i=0;i<lane.length;i++)lane[i]=pcm[i*ch+k]/32768
   }
   if(once.test(name))clips[name]=buffer
   else if(name.startsWith('v8_'))addLoop(name,buffer,tail)
   else if(beds.includes(name))addLoop(name,buffer,world)
   else if(!placed.test(name)){addLoop(name,buffer);if(['low','mid','high'].includes(name))addLoop('exhaust_'+name,buffer,boom)}
  }
  // Four places for the nearest cars, one for a siren, and one for each kind of water
  const slot=(...names)=>{const pan=ac.createStereoPanner(),list=[];pan.connect(world);for(const n of names)if(buffers[n])addLoop(n,buffers[n],pan,list);return {pan,list,car:null}}
  if(buffers.small){others.push(...Array.from({length:4},()=>slot('small','truck','roll')));siren=slot('siren_ambulance','siren_police','siren_fire')}
  for(const n of ['river','fall'])if(buffers[n])waters[n]=slot(n)
 }
 const once=/^(startup|horn|crash\d|knock\d|shatter|debris|screech|ignite|thunder|splash|door\w+)$/,placed=/^(small|truck|roll|siren_|river|fall)/,others=[],waters={};let siren
 const set=({voice,gain},level,rate=1)=>{gain.gain.setTargetAtTime(level,ac.currentTime,.08);voice.playbackRate.setTargetAtTime(rate,ac.currentTime,.05)}
 // Other cars, sirens and running water, each from its own direction
 function around(s,ear){
  const near=s.traffic.filter(c=>!c.off).map(c=>({c,d:Math.hypot(c.x-ear.x,c.z-ear.z)})).filter(q=>q.d<130).sort((a,b)=>a.d-b.d).slice(0,others.length).map(q=>q.c)
  // A car keeps its place, so its sound does not jump to another ear.
  for(const o of others)if(!near.includes(o.car))o.car=null
  for(const c of near)if(!others.some(o=>o.car===c)){const o=others.find(o=>!o.car);if(o)o.car=c}
  for(const {pan,list,car} of others){
   if(!car){for(const p of list)set(p,0);continue}
   const v=car.v||0,q=hear(ear,{x:car.x,z:car.z,vx:Math.sin(car.yaw)*v,vz:Math.cos(car.yaw)*v}),heavy=car.model==='firetruck'||car.type==='bus',big=['raptor','jeep','urus','x5m'].includes(car.model),g=volume.world*q.gain
   // A gearbox: the note climbs and falls back every 9 m/s.
   const revs=v<1?.75:.85+.6*((v%9)/9)
   pan.pan.setTargetAtTime(q.pan,ac.currentTime,.05)
   // Every car has its own pitch of horn.
   if(car.alarm>s.time&&!(car.honked>s.time)){car.honked=s.time+2.5;once1('horn',volume.world*1.6*Math.min(1,q.gain*2.5),{rate:.82+(car.look||0)%7*.045,pan:q.pan,outside:true,hold:.8})}
   for(const p of list)if(p.name==='roll')set(p,g*1.5*clamp(v/16),(.6+v/32)*q.rate);else set(p,(p.name==='truck')===heavy?g*(heavy?1.4:.8):0,revs*(big?.72:heavy?.9:1.05)*q.rate)
  }
  const call=s.traffic.filter(c=>c.call&&!c.off&&!c.free&&vehicles[c.model]?.flash).map(c=>({c,d:Math.hypot(c.x-ear.x,c.z-ear.z)})).filter(q=>q.d<450).sort((a,b)=>a.d-b.d)[0]?.c
  if(siren){
   const q=call&&hear(ear,{x:call.x,z:call.z,vx:Math.sin(call.yaw)*call.v,vz:Math.cos(call.yaw)*call.v},14)
   if(q)siren.pan.pan.setTargetAtTime(q.pan,ac.currentTime,.05)
   for(const p of siren.list){const on=q&&p.name===({ambulance:'siren_ambulance',police:'siren_police',firetruck:'siren_fire'})[call.model];set(p,on?volume.world*1.1*q.gain:0,on?q.rate:1)}
  }
  for(const [n,{pan,list}] of Object.entries(waters)){const p=ear[n],q=p&&hear(ear,p,n==='fall'?22:12);if(q)pan.pan.setTargetAtTime(q.pan,ac.currentTime,.2);for(const l of list)set(l,q&&q.gain>.02?volume.world*1.3*q.gain:0)}
 }
 // Plays a recording once. False if there is none, then the made one takes over.
 function once1(name,level,{rate=1,pan=0,outside=false,hold=0}={}){
  if(!ac||!clips[name])return false
  const voice=ac.createBufferSource(),gain=ac.createGain(),side=ac.createStereoPanner();voice.buffer=clips[name];voice.playbackRate.value=rate;gain.gain.value=level;side.pan.value=pan
  voice.connect(gain).connect(side).connect(outside?world:mix);voice.start()
  if(hold){voice.loop=true;voice.loopStart=.1;gain.gain.setTargetAtTime(0,ac.currentTime+hold,.02);voice.stop(ac.currentTime+hold+.15)}
  return true
 }
 function effect(name,on){
  if(!ac)return
  // Fallback dual-tone BMW horn synthesizer if no recorded horn clip is embedded
  if(name==='horn'&&!clips.horn){
   if(on&&!hornOsc){
    hornOsc=ac.createOscillator();hornOsc2=ac.createOscillator();hornGain=ac.createGain()
    hornOsc.type='sawtooth';hornOsc2.type='sawtooth'
    hornOsc.frequency.value=415;hornOsc2.frequency.value=505
    const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1900
    hornGain.gain.value=0
    hornOsc.connect(lp);hornOsc2.connect(lp);lp.connect(hornGain).connect(mix)
    hornOsc.start();hornOsc2.start()
    hornGain.gain.setTargetAtTime(.18*volume.horn,ac.currentTime,.015)
   }else if(!on&&hornOsc){
    const a=hornOsc,b=hornOsc2,g=hornGain;hornOsc=hornOsc2=hornGain=null
    g.gain.setTargetAtTime(0,ac.currentTime,.02);setTimeout(()=>{try{a.stop();b.stop()}catch{}},120)
   }
   return
  }
  if(!clips[name]||!!active[name]===on)return
  const now=ac.currentTime
  if(!on){
   const {voice,gain,started}=active[name]
   const end=name==='horn'?Math.max(now,started+.075):now
   gain.gain.setTargetAtTime(0,end,.011)
   voice.stop(end+.06)
   delete active[name]
   return
  }
  const voice=ac.createBufferSource(),gain=ac.createGain()
  voice.buffer=clips[name]
  if(name==='horn'){voice.loop=true;voice.loopStart=.1}
  gain.gain.value=volume[name==='horn'?'horn':'motor']
  voice.connect(gain).connect(mix)
  active[name]={voice,gain,started:now}
  voice.onended=()=>{if(active[name]?.voice===voice)delete active[name]}
  voice.start()
 }
 // `ear`: {x,z,yaw} of the listener, and `river` and `fall`, the nearest running water
 function update(s,inside,ear){
  if(!ac)return
  const open=exposed(s,inside)
  active.horn?.gain.gain.setTargetAtTime(volume.horn*(open?1:.73),ac.currentTime,.02)
  hornGain?.gain.setTargetAtTime(.18*volume.horn*(open?1:.73),ac.currentTime,.02)
  updateReverse(s,open)
  const real=!!bank.v8_high,values=levels(s,inside,real,!!bank.idle),own=ear&&!inside?hear(ear,s,3):{gain:1,pan:0},place=surroundings(s),now=ac.currentTime
  tail.frequency.setTargetAtTime((500+s.rpm*.35+5200*clamp(s.gas))*(inside?open?.8:.42:1),now,.08);ownPan.pan.setTargetAtTime(own.pan,now,.08)
  world.frequency.setTargetAtTime(inside?open?5200:750:11000,now,.12);wall.gain.setTargetAtTime(inside?open?.7:.42:1,now,.12)
  if(ear)around(s,ear)
  for(const {voice,gain,name} of players){
   if(name in place){gain.gain.setTargetAtTime(place[name]*volume.world*.8,now,.5);continue}
   if(!values[name])continue
   const [level,rate]=values[name]
   gain.gain.setTargetAtTime(level*(weather.includes(name)?volume.weather:own.gain*volume[road.includes(name)?'air':'motor']),now,.065)
   voice.playbackRate.setTargetAtTime(rate,ac.currentTime,.04)
  }
 }
 function play(seconds,volumeOf,make){
  if(!ac)return
  const n=seconds*24000|0,b=ac.createBuffer(1,n,24000),lane=b.getChannelData(0);for(let i=0;i<n;i++)lane[i]=make(i/24000)*Math.min(1,(seconds-i/24000)*20)
  const voice=ac.createBufferSource(),gain=ac.createGain();voice.buffer=b;gain.gain.value=volumeOf;voice.connect(gain).connect(mix);voice.start()
 }
 // A blow: a dull thud, folding metal and, if any broke, glass falling. Force and place change every part of it.
 function crash(force,seed,inside,glass){
  const k=clamp(force/14),pick=n=>Math.floor(seed*977%1*n),loud=volume.air*(inside?1.5:2)*(.4+.6*k),rate=.9+.2*(seed*31%1)
  if(once1((k>.3?'crash':'knock')+pick(k>.3?5:4),loud*1.3,{rate:rate*(1.05-.25*k)})){
   if(k>.3)once1('debris',loud*.8*k,{rate});if(k>.6)once1('crash'+(pick(5)+2)%5,loud*.8,{rate:.75});if(glass)once1('shatter',loud*.9,{rate});return
  }
  const long=.5+1.6*k,tones=Array.from({length:7},(_,i)=>[(170+i*230)*(.8+.5*((seed*(i+3)*7.3)%1)),4+i*2.2+6*(1-k),.5/(i+1.5)]),folds=Array.from({length:3+k*9|0},(_,i)=>[Math.random()*.35*long,.3+Math.random()*.7]),chips=glass?Array.from({length:26},()=>[.04+Math.random()*.9,2600+Math.random()*5200,Math.random()*.2]):[]
  let low=0,body=0
  play(long+(glass?.6:0),volume.air*(inside?1.6:2.1)*(.35+.65*k),t=>{
   const w=Math.random()*2-1;low+=.06*(w-low);body+=.4*(w-body)
   let v=low*4*Math.exp(-t*9)*(.5+k)+body*.8*Math.exp(-t*(16-9*k))
   for(const [f,fade,a] of tones)v+=a*k*Math.sin(2*Math.PI*f*t)*Math.exp(-t*fade)*.5
   for(const [at,a] of folds)if(t>at)v+=body*a*Math.exp(-(t-at)*38)*.9
   for(const [at,f,a] of chips)if(t>at)v+=a*Math.sin(2*Math.PI*f*(t-at))*Math.exp(-(t-at)*45)
   return Math.max(-1,Math.min(1,v))
  })
 }
 function bang(inside){let low=0;play(.5,volume.air*(inside?2.2:1.2),t=>{low+=.18*(Math.random()*2-1-low);return low*2.4*Math.exp(-t*17)*Math.min(1,t*900)})}
 function ring(seconds){play(seconds,volume.air*.16,t=>Math.sin(2*Math.PI*4150*t)*Math.min(1,t*4)*Math.exp(-t*2.2/seconds))}
 // Thunder: a crack that rolls away, different each time
 function thunder(inside){
  if(!ac||once1('thunder',volume.weather*(inside?1.5:2.3),{rate:.85+Math.random()*.3,pan:Math.random()*1.4-.7}))return
  const n=24000*5,b=ac.createBuffer(1,n,24000),lane=b.getChannelData(0),rolls=Array.from({length:5},(_,k)=>[k*.55+Math.random()*.5,.9-.14*k])
  let low=0,deep=0
  for(let i=0;i<n;i++){
   const t=i/24000,power=rolls.reduce((sum,[at,p])=>t>at?sum+p*Math.exp(-(t-at)*2.2)*Math.min(1,(t-at)*30):sum,0)
   low+=(.02+.2*Math.exp(-t*5))*(Math.random()*2-1-low);deep+=.02*(low-deep);lane[i]=(low*1.3+deep*6)*power*Math.min(1,(5-t)*2)
  }
  const voice=ac.createBufferSource(),gain=ac.createGain();voice.buffer=b;gain.gain.value=volume.weather*(inside?1.4:2.2);voice.connect(gain).connect(mix);voice.start()
 }
 function pause(on){
  if(ac){if(on)ac.suspend();else ac.resume()}
  if(on&&typeof window!=='undefined'&&window.speechSynthesis)try{window.speechSynthesis.cancel()}catch{}
 }
 function setVoiceEnabled(on){
  voiceOn=!!on
  if(!voiceOn&&typeof window!=='undefined'&&window.speechSynthesis)try{window.speechSynthesis.cancel()}catch{}
 }
 // Music of the story: one piece at a time, `null` lets it fade away
 let tune
 function score(name,rounds){tune?.();tune=name&&ac?perform(ac,film(),name,rounds):null}
 let filmBus
 const film=()=>{if(!filmBus){filmBus=ac.createGain();filmBus.connect(mix)}filmBus.gain.value=volume.film;return filmBus}
 const noise=name=>play(noises[name][0],volume.film*noises[name][1],noises[name][2])
 // A door that opens or latches, an igniting fire, a splash
 const cue=(name,level=1,pan=0)=>once1(name,volume.air*level,{pan,rate:.94+Math.random()*.12})
 return {unlock,effect,cue,score,noise,speak,speaking:()=>performance.now()<quiet,chime,setVoiceEnabled,volume,update,thunder,crash,bang,ring,pause,available:!!Object.keys(bank).length}
}
