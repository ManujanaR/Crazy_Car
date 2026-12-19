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

export function audio(){
 let ac,mix
 const volume={motor:.74,air:.44},players=[],clips={},active={}
 const bank=JSON.parse(document.getElementById('recordings')?.textContent||'{}')
 if(bank.horn)volume.horn=.72
 function unlock(){
  if(!window.AudioContext||!Object.keys(bank).length)return
  if(ac){if(ac.state==='suspended')ac.resume();return}
  ac=new AudioContext()
  mix=ac.createDynamicsCompressor();mix.connect(ac.destination)
  for(const [name,data] of Object.entries(bank)){
   const pcm=new Int16Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
   const buffer=ac.createBuffer(2,pcm.length/2,24000)
   for(let ch=0;ch<2;ch++){
    const lane=buffer.getChannelData(ch)
    for(let i=0;i<lane.length;i++)lane[i]=pcm[i*2+ch]/32768
   }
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
 return {unlock,effect,volume,update,pause,available:!!Object.keys(bank).length}
}
