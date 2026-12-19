const clamp=x=>Math.min(1,Math.max(0,x))

const exposed=(s,inside)=>!inside||s.glass.some(x=>x>.04)||Object.values(s.opening).some(x=>x>.04)

export function levels(s,inside){
 const road=clamp(Math.abs(s.v)/27),rpm=s.rpm
 const load=clamp(s.gas)*(s.shift?.35:1)
 const open=exposed(s,inside)
 const engine=s.ready&&s.ice?(open?1:.76)*(s.sound?1.18:.78)*clamp(rpm/650):0
 const up=clamp((rpm-850)/680),mid=clamp((rpm-1600)/800),high=clamp((rpm-2400)/1050)
 const shore=s.districtCoast||0
 const pull=engine*up*(.34+.66*load)
 const rate=base=>Math.min(1.68,Math.max(.78,rpm/base))
 return {
  idle:[engine*(1-up)*.73,rate(800)],
  low:[pull*(1-mid),rate(1490)],
  mid:[pull*mid*(1-high),rate(2190)],
  high:[pull*high,rate(3070)],
  coast:[engine*up*(1-load)*.52,rate(1740)],
  surf:[shore*(open?.34:.085),1],
  rain:[s.rain?(open?.38:.18):0,1],
  road:[road*(open?.55:.32),.8+.38*road]
 }
}

function synth(ac,name){
 const sr=24000,n=name==='startup'?40800:name==='horn'?12000:48000,buf=ac.createBuffer(2,n,sr)
 const base={idle:53.3,low:99.3,mid:146,high:204.7,coast:116}[name]
 let seed=name.length*997+13
 const noise=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
 const l=buf.getChannelData(0),r=buf.getChannelData(1)
 if(base){
  const f=Math.round(base*n/sr)*sr/n
  for(let i=0;i<n;i++){
   const t=2*Math.PI*f*i/sr
   let v=.48*Math.sin(t)+.28*Math.sin(2*t+.4)+.16*Math.sin(3*t)+.09*Math.sin(.5*t)+.06*Math.sin(4*t)
   if(name==='coast')v*=.75
   l[i]=v*.18;r[i]=v*.18
  }
 }else if(name==='horn'){
  for(let i=0;i<n;i++){
   const t=i/sr,env=Math.min(1,t/.02)
   const v=(.45*Math.sin(2*Math.PI*400*t)+.45*Math.sin(2*Math.PI*500*t)+.15*Math.sin(2*Math.PI*800*t)+.12*Math.sin(2*Math.PI*1000*t))*.18*env
   l[i]=v;r[i]=v
  }
 }else if(name==='startup'){
  for(let i=0;i<n;i++){
   const t=i/sr,crank=t<.55?Math.sin(2*Math.PI*14*t)*.5+.5:1
   const f=t<.55?28:53+95*Math.exp(-(t-.55)*3.2)
   const env=Math.min(1,t/.04)*Math.min(1,(1.7-t)/.35)
   const v=(.5*Math.sin(2*Math.PI*f*t)+.3*Math.sin(4*Math.PI*f*t)+.15*noise())*crank*env*.22
   l[i]=v;r[i]=v
  }
 }else{
  let lpL=0,lpR=0
  const alpha=name==='rain'?.38:name==='road'?.06:.12
  for(let i=0;i<n;i++){
   const swell=name==='surf'?.55+.45*Math.sin(2*Math.PI*i/n):.85
   lpL+=(noise()-lpL)*alpha;lpR+=(noise()-lpR)*alpha
   l[i]=lpL*swell*.22;r[i]=lpR*swell*.22
  }
  const fade=2400
  for(let i=0;i<fade;i++){
   const a=i/fade
   l[i]=l[i]*a+l[n-fade+i]*(1-a);r[i]=r[i]*a+r[n-fade+i]*(1-a)
  }
 }
 return buf
}

export function audio(){
 let ac,mix
 const volume={motor:.74,air:.44,horn:.72},players=[],clips={},active={}
 const bank=JSON.parse(document.getElementById('recordings')?.textContent||'{}')
 const names=['startup','horn','idle','low','mid','high','coast','road','rain','surf']
 const hasBank=!!Object.keys(bank).length
 function unlock(){
  if(!window.AudioContext)return
  if(ac){if(ac.state==='suspended')ac.resume();return}
  ac=new AudioContext()
  mix=ac.createDynamicsCompressor();mix.connect(ac.destination)
  for(const name of hasBank?Object.keys(bank):names){
   let buffer
   if(hasBank){
    const pcm=new Int16Array(Uint8Array.from(atob(bank[name]),c=>c.charCodeAt(0)).buffer)
    buffer=ac.createBuffer(2,pcm.length/2,24000)
    for(let ch=0;ch<2;ch++){
     const lane=buffer.getChannelData(ch)
     for(let i=0;i<lane.length;i++)lane[i]=pcm[i*2+ch]/32768
    }
   }else buffer=synth(ac,name)
   if(name==='startup'||name==='horn'){clips[name]=buffer;continue}
   const voice=ac.createBufferSource(),gain=ac.createGain()
   voice.buffer=buffer;voice.loop=true;gain.gain.value=0
   voice.connect(gain).connect(mix);voice.start()
   players.push({voice,gain,name})
  }
 }
 function effect(name,on){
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
 function update(s,inside){
  if(!ac)return
  active.horn?.gain.gain.setTargetAtTime(volume.horn*(exposed(s,inside)?1:.73),ac.currentTime,.02)
  const values=levels(s,inside)
  for(const {voice,gain,name} of players){
   const [level,rate]=values[name]
   gain.gain.setTargetAtTime(level*volume[['road','rain','surf'].includes(name)?'air':'motor'],ac.currentTime,.065)
   voice.playbackRate.setTargetAtTime(rate,ac.currentTime,.04)
  }
 }
 function pause(on){if(ac){if(on)ac.suspend();else ac.resume()}}
 return {unlock,effect,volume,update,pause,available:true}
}
