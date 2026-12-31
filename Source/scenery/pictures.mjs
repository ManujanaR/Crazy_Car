// Makes the small pictures of the landscape from the Poly Haven originals (CC0). Run once by hand.
// usage: node pictures.mjs <folder with the downloads> <output folder>
import sharp from 'sharp'
const [,,P,out]=process.argv
const save=(name,s,q=78)=>s.jpeg({quality:q,mozjpeg:true}).toFile(`${out}/${name}.jpg`)
// Colour spreads outwards under the cut-out, so that leaves get no dark or blue edges far away.
async function leaf(name,color,alpha,size,crop){
 const prep=f=>{let s=sharp(f);if(crop)s=s.extract(crop);return s.resize(size,crop?Math.round(size*crop.height/crop.width):size,{kernel:'lanczos3'})}
 const {data:c,info}=await prep(color).removeAlpha().raw().toBuffer({resolveWithObject:true}),a=await prep(alpha).removeAlpha().greyscale().raw().toBuffer(),{width:w,height:h}=info
 const pre=Buffer.alloc(w*h*3),one=Buffer.alloc(w*h*3);for(let i=0;i<w*h;i++){const k=a[i]>150?1:0;for(let q=0;q<3;q++){pre[i*3+q]=c[i*3+q]*k;one[i*3+q]=255*k}}
 const blur=async(b,s)=>sharp(b,{raw:{width:w,height:h,channels:3}}).blur(s).raw().toBuffer(),o=Buffer.from(c)
 let mean=[0,0,0],n=0;for(let i=0;i<w*h;i++)if(a[i]>150){n++;for(let q=0;q<3;q++)mean[q]+=c[i*3+q]}
 for(let i=0;i<w*h*3;i++)if(a[i/3|0]<=150)o[i]=mean[i%3]/n
 for(const s of [12,3]){const [p,m]=[await blur(pre,s),await blur(one,s)];for(let i=0;i<w*h*3;i++)if(a[i/3|0]<=150&&m[i]>6)o[i]=Math.min(255,p[i]*255/m[i])}
 await save(name,sharp(o,{raw:{width:w,height:h,channels:3}}),80);await save(name+'A',sharp(a,{raw:{width:w,height:h,channels:1}}),82)
}
const T=(m,f)=>`${P}/m/${m}/textures/${m}_${f}_1k.jpg`,G=(n,k)=>`${P}/tex/${n}_${k}.jpg`,A=f=>`${P}/alpha/${f}`
const plain=(name,f,size,q)=>save(name,sharp(f).resize(size,size),q)
// Four small branches full of scanned leaves
async function sprigs(){
 let seed=5;const r=(a,b)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const f=T('searsia_lucida','diff'),a=await sharp(A('searsia_lucida_Alpha.png')).resize(1024).removeAlpha().greyscale().raw().toBuffer(),c=await sharp(f).removeAlpha().raw().toBuffer()
 const all=Buffer.alloc(4<<20);for(let i=0;i<1<<20;i++){c.copy(all,i*4,i*3,i*3+3);all[i*4+3]=a[i]}
 // [left, top, width, height, turn that lets the tip point up]
 const spots=[[60,75,135,145,-45],[225,75,120,95,45],[500,25,95,185,12],[290,130,180,120,70],[35,205,145,195,-28],[195,240,155,160,-40],[375,235,145,150,48]]
 const leaves=await Promise.all(spots.map(async([left,top,width,height,turn])=>sharp(await sharp(all,{raw:{width:1024,height:1024,channels:4}}).extract({left,top,width,height}).rotate(-turn,{background:'#0000'}).png().toBuffer()).trim().png().toBuffer()))
 const layers=[],n=512
 for(let q=0;q<4;q++){
  const X=q%2*n,Y=(q>>1)*n,twigs=[],put=[]
  const grow=(x,y,ang,len,d)=>{
   const x1=x+Math.sin(ang)*len,y1=y-Math.cos(ang)*len;twigs.push(`<path d="M${x} ${y}L${x1} ${y1}" stroke="#4b3d2c" stroke-width="${2+d*2}"/>`)
   for(let i=0;i<(d?7:9);i++){const t=r(.1,1.05);put.push([x+(x1-x)*t,y+(y1-y)*t,ang+(i%2?-1:1)*r(.35,1.25),r(46,72)])}
   if(d)for(const k of [-1,0,1])grow(x1,y1,ang+k*r(.45,.8),len*r(.6,.85),d-1)
  }
  grow(n/2,n-6,0,115,2);grow(n/2,n-60,-.9,110,1);grow(n/2,n-60,.9,110,1)
  layers.push({input:Buffer.from(`<svg width="${n}" height="${n}">${twigs.join('')}</svg>`),left:X,top:Y})
  for(const [i,[x,y,ang,size]] of put.entries()){
   const h=Math.round(size),l=await sharp(leaves[r(0,6.99)|0]).resize({height:h}).modulate({brightness:.62+.55*i/put.length+r(-.08,.08),saturation:1.15,hue:Math.round(r(-8,10))}).png().toBuffer({resolveWithObject:true}),w=l.info.width
   // Turned about its stem
   const box=h*2+4,s=await sharp({create:{width:box,height:box,channels:4,background:'#0000'}}).composite([{input:l.data,left:Math.round(box/2-w/2),top:2}]).png().toBuffer()
   const t=await sharp(s).rotate(ang*57.3,{background:'#0000'}).png().toBuffer({resolveWithObject:true}),R=t.info.width/2,lx=Math.round(x-R),ly=Math.round(y-R)
   if(lx<2||ly<2||lx+R*2>n-2||ly+R*2>n+R*.7)continue
   const high=Math.min(R*2,n-ly);layers.push({input:high<R*2?await sharp(t.data).extract({left:0,top:0,width:t.info.width,height:Math.floor(high)}).png().toBuffer():t.data,left:X+lx,top:Y+ly})
  }
 }
 const whole=await sharp({create:{width:n*2,height:n*2,channels:4,background:'#0000'}}).composite(layers).png().toBuffer()
 await leaf('leaves',await sharp(whole).flatten({background:'#46582a'}).png().toBuffer(),await sharp(whole).extractChannel('alpha').png().toBuffer(),1024)
}
await Promise.all([
 leaf('needles',T('fir_tree_01','twig_diff'),A('fir_tree_01_twig_alpha.png'),1024),
 sprigs(),
 leaf('sprays',T('jacaranda_tree','leaves_diff'),A('jacaranda_tree_leaves_alpha.png'),1024),
 leaf('fern',T('fern_02','diff'),A('fern_02_Alpha.png'),512),
 plain('bush',T('searsia_lucida','diff'),512),
 leaf('grass',A('grass2k.jpg'),A('grass2k.png'),1536,{left:0,top:1510,width:2048,height:538}),
 plain('firBark',T('fir_tree_01','bark_diff'),512),plain('firBarkN',T('fir_tree_01','bark_nor_gl'),512),
 plain('leafyBark',T('tree_small_02','branch_diff'),512),plain('broadBark',T('jacaranda_tree','branches_diff'),512),plain('broadTrunk',T('jacaranda_tree','trunk_diff'),512),
 plain('rock',T('rock_moss_set_02','diff'),1024),plain('rockN',T('rock_moss_set_02','nor_gl'),1024,70),plain('crag',T('rock_moss_set_01','diff'),1024),
 plain('dry0',T('namaqualand_boulder_04','diff'),512),plain('dry1',T('namaqualand_boulder_02','diff'),512),
 plain('forest',G('forrest_ground_01','Diffuse'),1024,74),plain('forestN',G('forrest_ground_01','nor_gl'),512),plain('meadow',G('leafy_grass','Diffuse'),1024,74),plain('sand',G('sandy_gravel_02','Diffuse'),512,80),
 plain('gravel',G('coast_sand_01','Diffuse'),1024,74),plain('cliff',G('aerial_rocks_02','Diffuse'),1024,74),plain('stone',G('rock_face_03','Diffuse'),512,80),
 (async()=>{ // Clouds: how thick (red) and how bright (green)
  const w=3072,h=768,d=await sharp(P+'/sky/kloofendal_48d_partly_cloudy_puresky.jpg',{limitInputPixels:false}).extract({left:0,top:0,width:8192,height:2048}).resize(w,h,{fit:'fill'}).removeAlpha().raw().toBuffer(),o=Buffer.alloc(w*h*3)
  for(let i=0;i<w*h;i++){const r=d[i*3],g=d[i*3+1],b=d[i*3+2],t=Math.min(1,Math.max(0,(r/(b+1)-.6)/.3));o[i*3]=255*t*t*(3-2*t);o[i*3+1]=(r+g+b)/3;o[i*3+2]=0}
  await save('clouds',sharp(o,{raw:{width:w,height:h,channels:3}}),80)
 })()
])
