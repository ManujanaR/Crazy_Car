// Optional local build only. The public source distribution contains no recordings.
import {execFileSync} from 'node:child_process'
import {existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {extname,join} from 'node:path'
const horn='Ambience/M5-horn.mp3'
const day='2025 BMW M5 - POV First Drive (Binaural Audio).mp4'
const night='2025 BMW M5 - POV Night Drive (Binaural Audio).mp4'
const cuts=[
 ...(process.argv.includes('--ambience')?[
  ['rain','Ambience/Rain.ogg',0,9.6,80,7800]
 ]:[]),
 ['startup',night,5.9,1.7,32,3500],
 ...(existsSync(horn)?[['horn',horn,.235,.28,260,7200]]:[]),
 ['idle',day,923,2.95,25,280],
 ['low',day,639.45,1.65,36,430],
 ['mid',day,683.15,1.86,45,510],
 ['high',day,571.62,1.74,58,650],
 ['road',night,767.5,2.2,290,2500],
 ['coast',night,706.55,1.27,40,480]
]
// The downloads in Sounds/: [name, file or [archive, file in it], start, seconds, high pass, low pass, kind].
// 'tone' finds the loop length where the note repeats, 'loop' only fades the end into the start, 'once' plays through. Beds are stereo, the rest is mono and placed by the game.
const big=n=>n+'_BigSoundBank.com.wav',engine=n=>['Engine/performance-cars-free-sample-pack-mutedio.zip','performance-cars-free-sample-pack-mutedio/'+n+'-performance-cars-mutedio.wav'],rally=n=>['Crash/stunt-rally-sounds.zip','sounds/'+n+'.wav']
const gathered=[
 ['v8_idle',engine('022'),7.6,5.5,30,9000,'tone'],['v8_low',engine('055'),2.1,.85,35,9000,'tone'],['v8_mid',engine('034'),28.1,.85,40,9500,'tone'],['v8_high',engine('029'),10.3,5.6,45,11000,'tone'],
 ['small',engine('008'),1.1,1.9,40,6000,'tone'],['truck','Engine/'+big('VEHCar_Truck engine (ID 1145)'),6,6,30,5000,'tone'],['roll','Traffic/'+big('VEHCar_Car passing 50km h 3 (ID 2987)'),5.6,1.6,120,7000,'loop'],
 ['siren_ambulance','Traffic/'+big('VEHSirn_Ambulance siren 1 (ID 1463)'),2,4.5,200,7000,'tone'],['siren_police','Traffic/'+big('VEHSirn_Siren french gendarmerie (ID 0886)'),2,9,200,7000,'tone'],['siren_fire','Traffic/'+big('VEHSirn_Vehicle siren (ID 2731)'),48,7.5,200,7000,'loop'],
 ['drum','Nature/'+big('RAINMetl_Rain on car roof (ID 1293)'),20,8,60,8000,'loop'],['pane','Nature/'+big('RAINGlas_Rain on car windshield (ID 1295)'),3,8,100,9000,'loop'],
 ['wind','Nature/'+big('WIND_Strong wind 1 (ID 0146)'),40,14,40,2600,'bed'],['sand','Nature/'+big('WIND_Strong wind 1 (ID 0146)'),41,10,700,9000,'loop'],
 ['spray',rally('water_cont'),0,3,250,9000,'loop'],['gravel',rally('gravel'),0,1.65,80,9000,'loop'],['meadow',rally('grass'),.1,2.6,80,8000,'loop'],
 ['scrape',rally('crash/scrap'),.4,3.1,120,9000,'loop'],['squeal',rally('tire_squeal'),1.5,.85,250,8000,'tone'],
 ['fire','Crash/'+big('FIREIgn_Gasoline fire 1 (ID 1340)'),.9,8.2,40,7000,'loop'],['crackle','Crash/'+big('FIREBurn_Big branching fire 1 (ID 0987)'),10,10,120,9000,'loop'],
 ['forest','Nature/'+big('AMBForst_Forest (ID 0100)'),18,18,250,10000,'bed'],['town','Nature/'+big('AMBSubn_Village city center 1 (ID 1346)'),60,18,80,9000,'bed'],['sea','Nature/'+big('WATRWave_Small waves and beach 1 (ID 1446)'),60,22,50,9000,'bed'],
 ['river','Nature/'+big('WATRFlow_Mountain stream 1 (ID 2754)'),40,8,60,9000,'loop'],['fall','Nature/'+big('WATRFlow_Small waterfall 2 (ID 0219)'),6,8,40,8000,'loop'],
 ...['06','07','11','12','08'].map((n,i)=>['crash'+i,rally('crash/'+n),0,1,30,11000,'once']),...['02','03','04','05'].map((n,i)=>['knock'+i,rally('crash/'+n),0,.45,60,11000,'once']),
 ['shatter','Crash/'+big('GLASBrk_Glass burst (ID 0148)'),0,1.8,200,11500,'once'],['debris',['Crash/sfx_breaking_and_falling.zip','bfh1_metal_falling_01.ogg'],0,2.4,80,11000,'once'],['screech','Crash/'+big('VEHSkid_Screeching tires 1 (ID 2368)'),0,2.1,200,9000,'once'],
 ['ignite','Crash/'+big('FIREIgn_Gasoline fire 1 (ID 1340)'),0,1.2,30,7000,'once'],['thunder','Nature/'+big('THUN_Thunder (ID 2718)'),.4,16,25,6000,'once'],['splash',rally('water3'),0,1.9,60,9000,'once'],
 ['doorOpen','Traffic/'+big('VEHDoor_Car door 1 (ID 0971)'),1.7,.9,60,9000,'once'],['doorShut','Traffic/'+big('VEHDoor_Car door 1 (ID 0971)'),4.36,.8,35,9000,'once'],
 // The same door from the seat: the air it moves while it swings, then the thud, deeper and duller than outside
 ['doorSwing','Traffic/'+big('VEHDoor_Car door 1 (ID 0971)'),7.76,.6,120,3000,'once'],['doorIn','Traffic/'+big('VEHDoor_Car door 1 (ID 0971)'),8.4,.8,30,3600,'once',',bass=g=9:f=85']
]
const rate=24000
function sample([name,source,start,seconds,hp,lp,kind,more='']){
 const zip=Array.isArray(source),file='Sounds/'+(zip?source[0]:source);if(!existsSync(file))return
 const ch=kind==='bed'?2:1,folder=mkdtempSync(join(tmpdir(),'cut-'));let bytes
 try{
  const from=zip?join(folder,'a'+extname(source[1])):file;if(zip)writeFileSync(from,execFileSync('unzip',['-p',file,source[1]],{maxBuffer:64e6}))
  bytes=execFileSync('ffmpeg',['-nostdin','-v','error','-ss',String(start),'-i',from,'-t',String(seconds),'-map','0:a:0','-af',`highpass=f=${hp},lowpass=f=${lp}${more}`,'-ac',String(ch),'-ar',String(rate),'-f','f32le','-'],{maxBuffer:64e6,stdio:['ignore','pipe','inherit']})
 }finally{rmSync(folder,{recursive:true})}
 const all=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)),total=all.length/ch,fade=kind==='once'?0:kind==='tone'?1800:4800
 let n=total-fade
 if(kind==='tone'){
  // The shift where the start sounds most like what follows the end
  let best=-Infinity;for(let k=total-fade;k>Math.max(rate*.4,total-fade-rate*2.2);k--){let a=0,b=0;for(let i=0;i<fade;i+=2){a+=all[i]*all[k+i];b+=all[k+i]**2}const v=a/Math.sqrt(b+1e-9);if(v>best){best=v;n=k}}
 }
 if(!(n>rate*.15))throw Error('Short sound: '+name)
 const out=all.slice(0,n*ch);let energy=0,peak=0
 for(let i=0;i<out.length;i++){
  const f=Math.floor(i/ch)
  if(f<fade){const t=f/fade,[a,b]=kind==='tone'?[1-t,t]:[Math.cos(t*Math.PI/2),Math.sin(t*Math.PI/2)];out[i]=all[n*ch+i]*a+all[i]*b}
  if(kind==='once')out[i]*=Math.min(1,f/40,(n-1-f)/900)
  energy+=out[i]**2;peak=Math.max(peak,Math.abs(out[i]))
 }
 if(!(energy>0))throw Error('Silent sound: '+name)
 // Single snaps in a quiet recording are rounded off, otherwise the rest could not be heard.
 const gain=kind==='once'?.9/peak:Math.min(.16/Math.sqrt(energy/out.length),4.5/peak),press=kind!=='once'&&gain*peak>.95
 // '1:' marks one channel
 return (ch===1?'1:':'')+Buffer.from(Int16Array.from(out,x=>Math.round((press?Math.tanh(x*gain):x*gain)*32767)).buffer).toString('base64')
}
export function recordings(){
 const bank={}
 for(const [name,file,start,duration,hp,lp] of cuts){
  if(!existsSync(file))continue
  const filter='highpass=f='+hp+',lowpass=f='+lp+',lowpass=f='+lp
  const bytes=execFileSync('ffmpeg',['-nostdin','-v','error','-ss',String(start),'-i',file,'-t',String(duration),
   '-map','0:a:0','-af',filter,'-ac','2','-ar','24000','-f','f32le','-'],{maxBuffer:5*1024*1024,stdio:['ignore','pipe','inherit']})
  const samples=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
  const loop=name!=='startup'&&name!=='horn'
  // Keep the horn attack. The sustain repeats 3712 frames after the first 100 ms.
  const fade=2400,n=name==='horn'?fade+3712:samples.length/2-(loop?fade:0)
  if((name!=='horn'&&n<24000)||2*n>samples.length)throw Error('Short audio cut: '+name)
  const out=new Float32Array(n*2)
  let energy=0,peak=0
  for(let i=0;i<out.length;i++){
   const frame=i>>1
   if(name==='startup'){
    out[i]=samples[i]*Math.min(1,frame/120,(n-1-frame)/1200)
   }else if(name==='horn'&&frame>=n-480){
    const t=(frame-n+480)/480
    out[i]=samples[i]*(1-t)+samples[i-2*3712]*t
   }else if(loop&&frame<fade){
    const angle=frame/fade*Math.PI/2
    out[i]=samples[2*n+i]*Math.cos(angle)+samples[i]*Math.sin(angle)
   }else out[i]=samples[i]
   energy+=out[i]**2;peak=Math.max(peak,Math.abs(out[i]))
  }
  if(!(energy>0))throw Error('Silent cut: '+name)
  const gain=Math.min(.16/Math.sqrt(energy/out.length),.9/peak)
  const pcm=Int16Array.from(out,x=>Math.round(x*gain*32767))
  bank[name]=Buffer.from(pcm.buffer).toString('base64')
 }
 for(const q of gathered){const data=sample(q);if(data)bank[q[0]]=data}
 return bank
}
