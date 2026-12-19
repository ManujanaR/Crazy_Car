// Optional local build only. The public source distribution contains no recordings.
import {execFileSync} from 'node:child_process'
const day='2025 BMW M5 - POV First Drive (Binaural Audio).mp4'
const night='2025 BMW M5 - POV Night Drive (Binaural Audio).mp4'
const cuts=[
 ['idle',day,923,2.95,25,280],
 ['low',day,639.45,1.65,36,430],
 ['mid',day,683.15,1.86,45,510],
 ['high',day,571.62,1.74,58,650],
 ['road',night,767.5,2.2,290,2500],
 ['coast',night,706.55,1.27,40,480]
]
export function recordings(){
 const bank={}
 for(const [name,file,start,duration,hp,lp] of cuts){
  const filter='highpass=f='+hp+',lowpass=f='+lp+',lowpass=f='+lp
  const bytes=execFileSync('ffmpeg',['-nostdin','-v','error','-ss',String(start),'-i',file,'-t',String(duration),
   '-map','0:a:0','-af',filter,'-ac','2','-ar','24000','-f','f32le','-'],{stdio:['ignore','pipe','inherit']})
  const samples=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
  const fade=2400,n=samples.length/2-fade
  if(n<24000)throw Error('Short audio cut: '+name)
  // Crossfade the first 100 ms across the tail, keeping the two ears phase-aligned.
  const out=new Float32Array(n*2)
  let energy=0,peak=0
  for(let i=0;i<out.length;i++){
   const frame=i>>1
   if(frame<fade){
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
 return bank
}
