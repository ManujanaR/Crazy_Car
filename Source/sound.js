export function audio(){
 let ac,motor,air,fx,voices,wind,rain,tires,horn,hum,whine,blink,hit,shift
 const volume={motor:.63,air:.45,fx:.55}
 function tone(bus,type,hz=100){
  const o=ac.createOscillator(),g=ac.createGain()
  o.type=type;o.frequency.value=hz;g.gain.value=0;o.connect(g).connect(bus);o.start()
  return (gain,f=hz)=>{g.gain.setTargetAtTime(gain,ac.currentTime,.045);o.frequency.setTargetAtTime(f,ac.currentTime,.028)}
 }
 function noise(bus,hz){
  const o=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
  o.buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
  const data=o.buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1
  o.loop=true;f.type='bandpass';f.frequency.value=hz;g.gain.value=0
  o.connect(f).connect(g).connect(bus);o.start()
  return v=>g.gain.setTargetAtTime(v,ac.currentTime,.055)
 }
 function unlock(){
  if(!window.AudioContext)return
  if(ac){if(ac.state==='suspended')ac.resume();return}
  ac=new AudioContext()
  const mix=ac.createDynamicsCompressor();mix.connect(ac.destination)
  ;[motor,air,fx]=Object.keys(volume).map(k=>{const g=ac.createGain();g.gain.value=volume[k];g.connect(mix);return g})
  voices=[1,2,4,4.04,6,8,12].map((v,i)=>tone(motor,i===2?'triangle':'sine'))
  wind=noise(air,420);rain=noise(air,4200);tires=noise(air,1300)
  horn=[tone(fx,'sawtooth',410),tone(fx,'sawtooth',490)]
  hum=noise(air,190);whine=tone(motor,'sine')
 }
 function beep(hz=1300,d=.045,gain=.09,delay=0,end=hz){
  if(!ac)return
  const t=ac.currentTime+delay,g=ac.createGain(),o=ac.createOscillator()
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+d)
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(gain,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d)
  o.connect(g).connect(fx);o.start(t);o.stop(t+d)
 }
 function update(s,inside,input){
  if(!ac)return
  const u=Math.abs(s.v),sealed=inside&&!Object.values(s.opening).some(Boolean)&&s.glass.every(v=>!v)
  const k=sealed?.38:1
  motor.gain.setTargetAtTime(volume.motor*k,ac.currentTime,.1)
  air.gain.setTargetAtTime(volume.air*k,ac.currentTime,.1)
  fx.gain.setTargetAtTime(volume.fx,ac.currentTime,.1)
  const load=s.ice?(.18+.65*s.gas)*(s.shift?.32:1):0
  voices.forEach((v,i)=>v(load*[.21,.17,.33,.11,.08,.06,.023][i],Math.max(12,s.rpm/60)*[1,2,4,4.04,6,8,12][i]))
  whine(s.ready&&!s.ice?.017*s.gas:0,235+u*24)
  wind((u/70)**1.5*.78);rain(s.rain?.22:0)
  hum((s.ready?s.fan*.028:0)+(s.glass.some((v,i)=>v!==+s.windows[i])?.42:0))
  tires(Math.min(.45,s.slip*.075+s.impact))
  horn.forEach(v=>v(input.horn?.14:0))
  if(s.signal&&blink!==Math.floor(s.time*3))beep(854,.073,.095,0,390)
  if(s.impact&&!hit)beep(127,.45,.62,0,28)
  if(s.shift&&!shift)beep(103,.19,.25,0,36)
  blink=Math.floor(s.time*3);shift=s.shift;hit=s.impact
 }
 return {unlock,update,beep,volume,pause:on=>on?ac?.suspend():ac?.resume()}
}
