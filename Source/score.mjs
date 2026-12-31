// Music and household sounds of the story, made in code.
// A note: [second, MIDI pitch, length, loudness, voice]. Voices: p piano, s strings, b bass, k drum, t tick
const chords={D:[50,57,62,66,69],Bm:[47,54,59,62,66],G:[43,50,59,62,67],A:[45,52,61,64,69],Em:[40,52,59,64,67]}
// One chord: long strings, a bass note and a broken chord on the piano
function bar(at,name,long,{piano=.3,strings=.11,bass=.16,pattern=[0,2,3,4,3,2],up=12}={}){
 const c=chords[name],list=c.slice(1).map(m=>[at,m,long*1.12,strings/2,'s'])
 if(bass)list.push([at,c[0]-(c[0]>45?12:0),long*1.05,bass,'b'])
 if(piano)pattern.forEach((k,i)=>list.push([at+i*long/pattern.length,c[k]+up,long*.7,piano*(i?.72:1),'p']))
 return list
}
const line=(names,long,o={},from=0)=>names.flatMap((n,i)=>bar(from+i*long,n,long,o))
const beat=(from,to,gap,loud=.5)=>Array.from({length:Math.floor((to-from)/gap)},(_,i)=>[from+i*gap,36,.4,loud*(i%4?.6:1),'k'])
const ticks=(from,to,gap)=>Array.from({length:Math.floor((to-from)/gap)},(_,i)=>[from+i*gap,90,.05,i%2?.05:.09,'t'])
export const scores={
 // About 41 s: a few lone notes, then the strings, then the full chord under the title
 morning:[...[[1,69],[2.4,66],[3.9,62],[5.6,64]].map(([t,m])=>[t,m,3.2,.26,'p']),...line(['D','Bm','G','A'],4.4,{piano:.2,bass:.1},6.6),...line(['Bm','G','D'],4,{piano:.3,strings:.16},24.2),...bar(36.2,'D',5,{piano:.36,strings:.2,bass:.24,pattern:[0,2,4]}),[36.2,36,1,.5,'k']],
 home:line(['D','G','Bm','A','D','Em','G','A'],6,{piano:.13,strings:.045,bass:0,pattern:[2,4,3]}),
 ride:[...line(['Bm','Bm'],2.75,{piano:0,strings:.13}),...line(['Bm','G','D','A','Bm','G'],2.4,{piano:.2,strings:.13,pattern:[0,2,3,4]},5.5),...beat(5.5,19.6,.6),...ticks(5.5,19.6,.3)],
 world:[...line(['D','A','Bm','G','D'],3,{piano:.32,strings:.24,bass:.3,pattern:[0,2,3,4,3,2]}),...beat(0,14.4,.6,.6),...ticks(3,14.4,.3),...bar(15,'D',5,{piano:.3,strings:.16,pattern:[0,2,4]})]
}
export const lengths={home:48}
// Plays a score into `out` and returns how to end it. With `rounds` it repeats.
export function perform(ac,out,name,rounds=1){
 const bus=ac.createGain(),start=ac.currentTime+.06,voices=[];bus.connect(out)
 for(let r=0;r<rounds;r++)for(const [t,midi,long,loud,voice] of scores[name]){
  const at=start+t+r*(lengths[name]||0),f=440*2**((midi-69)/12),g=ac.createGain(),o=ac.createOscillator();g.connect(bus);voices.push(o)
  let end=at+long
  if(voice==='p'){
   o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(loud,at+.012);g.gain.exponentialRampToValueAtTime(loud*.3,at+.4);g.gain.exponentialRampToValueAtTime(.0004,end)
  }else if(voice==='s'){
   const soft=ac.createBiquadFilter();soft.type='lowpass';soft.frequency.value=900;o.type='sawtooth';o.frequency.value=f;o.detune.value=midi%2?6:-6;o.connect(soft).connect(g)
   g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(loud,at+long*.35);g.gain.setValueAtTime(loud,at+long*.7);g.gain.linearRampToValueAtTime(0,end)
  }else if(voice==='b'){o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(loud,at+.08);g.gain.linearRampToValueAtTime(0,end)}
  else if(voice==='k'){o.type='sine';o.frequency.setValueAtTime(130,at);o.frequency.exponentialRampToValueAtTime(42,at+.14);g.gain.setValueAtTime(loud,at);g.gain.exponentialRampToValueAtTime(.001,end)}
  else{o.type='square';o.frequency.value=6200;g.gain.setValueAtTime(loud,at);g.gain.exponentialRampToValueAtTime(.0004,end)}
  if(voice!=='s')o.connect(g)
  o.start(at);o.stop(end+.02)
 }
 return (fade=1.2)=>{const now=ac.currentTime;bus.gain.setValueAtTime(bus.gain.value,now);bus.gain.linearRampToValueAtTime(0,now+fade);setTimeout(()=>{for(const o of voices)try{o.stop()}catch{};bus.disconnect()},fade*1000+80)}
}
const tone=(t,f)=>Math.sin(2*Math.PI*f*t),hit=(t,at,fall)=>t<at?0:Math.exp(-(t-at)*fall)*Math.min(1,(t-at)*400)
let low=0
const hiss=k=>low+=k*(Math.random()*2-1-low)
// [seconds, loudness, wave at a time]
export const noises={
 alarm:[1.1,.22,t=>[0,.16,.32,.48].reduce((n,a)=>n+(t>a&&t<a+.09?.6*tone(t,1960)+.3*tone(t,3920):0),0)],
 ring:[2,.3,t=>[[0,784],[.18,988],[.36,1175],[.72,988],[.9,1175],[1.08,1568]].reduce((n,[a,f])=>n+tone(t,f)*hit(t,a,7)*.5,0)],
 answer:[.3,.25,t=>tone(t,t<.12?880:1320)*hit(t,0,9)],
 // Grinder, pump, then a thin stream into the cup
 coffee:[4.2,.5,t=>t<1.3?(hiss(.5)*.8+.25*tone(t,118)*tone(t,31))*Math.min(1,t*12,(1.3-t)*12):t<2?.18*tone(t,54)*Math.min(1,(t-1.3)*8):(hiss(.22)*.55+.1*tone(t,50))*Math.min(1,(t-2)*3,(4.2-t)*4)],
 keys:[.7,.3,t=>[[0,4100],[.07,5300],[.13,3700],[.24,4700],[.36,5900]].reduce((n,[a,f])=>n+(tone(t,f)+.6*tone(t,f*1.47))*hit(t,a,22)*.35,0)],
 door:[.9,.7,t=>hiss(.12)*(hit(t,0,40)*2.4+hit(t,.16,60)*1.4)+tone(t,92)*hit(t,.16,24)*.5+hiss(.03)*Math.max(0,t-.3)*(.9-t)*4],
 step:[.16,.26,t=>(hiss(.1)*1.6+tone(t,82)*.35)*hit(t,0,38)]
}
