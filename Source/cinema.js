import {spline} from './eyes.mjs'
import {length,shotAt} from './story.mjs'

// Plays the films of the story live in the game: camera, black bars, fades, subtitles and titles.
// `point(space,[x,y,z])` gives a place in the scene that `space` belongs to. `cue(name)`, `say(line)` and `music(name)` are heard.
export function cinema($,{point,cue,say,music}){
 const lerp=([a,b],k)=>a.map((v,i)=>v+(b[i]-v)*k)
 let film,t=0,then,told=0
 function text(line){$('words').textContent=line?(line.who?line.who+': ':'')+line.text:'';$('words').hidden=!line}
 function play(next,done){
  film=next;t=0;then=done;told=0;document.body.classList.add('cinema');text();$('title').hidden=true;$('veil').style.opacity=1
  if(film.music)music(film.music)
 }
 // `stop` ends a film without going on to the next part.
 const stop=()=>{then=()=>{};end()}
 function end(){
  if(!film)return
  const done=then;film=null;document.body.classList.remove('cinema');text();$('title').hidden=true;$('veil').style.opacity=0;$('lids').hidden=true;done()
 }
 function view(camera,dt){
  const before=t;t+=dt
  const due=x=>x.at>=before&&x.at<t
  for(const c of film.cues||[])if(due(c))cue(c.do)
  for(const l of film.lines||[])if(due(l)){text(l);say(l);told=t+1.6+l.text.length*.06}
  if(told&&t>told){told=0;text()}
  const title=(film.titles||[]).find(x=>t>=x.at&&t<x.at+x.time);$('title').hidden=!title
  if(title){$('title').firstChild.textContent=title.big;$('title').lastChild.textContent=title.small;$('title').style.opacity=Math.min(1,(t-title.at)/.9,(title.at+title.time-t)/.7)}
  const {shot,share,since,left}=shotAt(film,t),k=share*.55+.45*share*share*(3-2*share)
  camera.up.set(0,1,0)
  if(shot.path){
   // The head turns: the direction runs from key to key, not the point it looks at.
   const eye=spline(shot.path,share),sight=spline(shot.path.map(([at,a,b])=>{const d=b.map((v,i)=>v-a[i]),n=Math.hypot(...d);return [at,d.map(v=>v/n)]}),share)
   camera.position.copy(point(shot.space,eye));camera.lookAt(point(shot.space,eye.map((v,i)=>v+sight[i])))
  }else camera.position.copy(point(shot.space,lerp(shot.eye,k))),camera.lookAt(point(shot.space,lerp(shot.aim,k)))
  camera.fov=shot.fov[0]+(shot.fov[1]-shot.fov[0])*k;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const dark=shot.dark?1:Math.max(shot.in?1-since/shot.in:0,shot.out?1-left/shot.out:0)
  $('veil').style.background=shot.veil||'#000';$('veil').style.opacity=Math.max(0,Math.min(1,dark));$('lids').hidden=!shot.lids
  // Sleepy eyes: the lids open and fall shut again, and the picture is blurred until they are wide open.
  if(shot.lids){
   const l=shot.lids,i=Math.max(0,l.findIndex(q=>q[0]>since)-1),[t0,a]=l[i],[t1,b]=l[i+1],e=Math.max(0,Math.min(1,(since-t0)/(t1-t0))),open=a+(b-a)*e*e*(3-2*e),blur=film.shots[0]===shot?(1-open)*9:0
   $('lids').style.setProperty('--open',open.toFixed(3));$('lids').style.backdropFilter=blur>.2?`blur(${blur.toFixed(1)}px)`:'none'
  }
  if(t>=length(film))end()
 }
 return {play,view,skip:end,stop,get on(){return !!film}}
}
