import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
// What the car model lacks below its engine cover: the S68 V8 with its turbos between the banks, and the front end that breaks before it.
// shortcut: shapes and sizes follow photos and BMW's descriptions, not drawings; replace them if a measured model turns up.
const V=(...p)=>new T.Vector3(...p),steel=0x5c6064,alloy=0x74787c,black=0x17181b,rubber=0x0d0d0f,hot=0x7a5a44
function tint(g,color,stripe){
 if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv')
 const c=new T.Color(color),p=g.attributes.position,a=new Float32Array(p.count*3)
 for(let i=0;i<p.count;i+=3){const k=stripe?stripe(p,i):1;for(let j=0;j<3;j++)a.set([c.r*k,c.g*k,c.b*k],(i+j)*3)}
 g.setAttribute('color',new T.BufferAttribute(a,3));return g
}
const box=(w,h,l,x,y,z,color,{turn=0,parts=[1,1,1],stripe}={})=>tint(new T.BoxGeometry(w,h,l,...parts),color,stripe).rotateZ(turn).translate(x,y,z)
const rod=(r,l,x,y,z,color,axis='z',r2=r,n=20)=>{const g=tint(new T.CylinderGeometry(r2,r,l,n),color);if(axis==='z')g.rotateX(Math.PI/2);if(axis==='x')g.rotateZ(Math.PI/2);return g.translate(x,y,z)}
const pipe=(r,color,...points)=>tint(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),28,r,10),color)
export function engineBay(car){
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.6,roughness:.58}),dull=new T.MeshStandardMaterial({vertexColors:true,metalness:.05,roughness:.75}),parts=[]
 // `unit`: moves with the engine as one block. `hard`: moves without bending. The rest folds with the body.
 const part=(name,kind,material,...list)=>{const m=new T.Mesh(mergeGeometries(list),material);m.name=name;m.userData[kind]=true;m.receiveShadow=true;m.visible=false;car.add(m);parts.push(m)}
 // Core with fins: thin light and dark columns
 const fins=n=>(p,i)=>.45+.55*(Math.floor((p.getX(i)+p.getX(i+1)+p.getX(i+2))/3*n)&1)
 part('Crash beam','soft',metal,box(1.24,.11,.055,0,.52,2.33,alloy,{parts:[40,4,2]}),...[-.5,.5].map(x=>box(.09,.1,.24,x,.52,2.2,steel,{parts:[3,3,8]})))
 part('Radiator','soft',metal,box(.92,.4,.045,0,.5,2.1,0x9a9ea3,{parts:[92,8,1],stripe:fins(100)}),box(.92,.03,.06,0,.71,2.1,black,{parts:[30,1,1]}),box(.92,.03,.06,0,.29,2.1,black,{parts:[30,1,1]}),...[-.49,.49].map(x=>box(.06,.42,.07,x,.5,2.1,black,{parts:[2,8,1]})))
 part('Condenser','soft',metal,box(.86,.34,.018,0,.52,2.16,0x6f7479,{parts:[86,8,1],stripe:fins(140)}))
 part('Oil cooler','soft',metal,box(.56,.13,.05,0,.21,2.12,0x85898d,{parts:[56,4,1],stripe:fins(90)}),...[-.3,.3].map(x=>rod(.025,.14,x,.21,2.12,steel,'y')))
 const blades=Array.from({length:9},(_,i)=>{const g=tint(new T.BoxGeometry(.055,.14,.008),black);return g.rotateY(.5).translate(0,.115,0).rotateZ(i*Math.PI*2/9).translate(0,.49,2.02)})
 part('Fan','hard',dull,...blades,rod(.05,.05,0,.49,2.02,black),tint(new T.TorusGeometry(.2,.014,8,40),black).translate(0,.49,2.02),...[0,1,2].map(i=>{const g=tint(new T.BoxGeometry(.42,.018,.012),rubber);return g.rotateZ(i*Math.PI/3).translate(0,.49,2)}))
 // What the bumper and the lamps hide: the plastic carrier, side braces, washer tank and the loom, whose torn wires hang out.
 const cable=(color,...points)=>pipe(.0045,color,...points)
 part('Front carrier','soft',dull,box(1.5,.05,.07,0,.8,2.12,black,{parts:[40,1,1]}),box(1.3,.045,.06,0,.27,2.2,black,{parts:[40,1,1]}),...[-1,1].flatMap(s=>[box(.05,.5,.06,s*.6,.54,2.13,black,{parts:[2,10,1]}),box(.24,.2,.16,s*.71,.62,1.98,0x202226,{parts:[4,4,3]}),box(.07,.12,.62,s*.62,.68,1.85,steel,{parts:[2,2,10]}),box(.16,.2,.2,s*.72,.36,2.02,0x26282c,{parts:[3,3,3]}),pipe(.018,rubber,[s*.7,.5,2.08],[s*.62,.4,2.16],[s*.4,.33,2.14])]))
 part('Loom','soft',dull,pipe(.011,rubber,[.68,.74,2.08],[.4,.68,2.2],[.1,.66,2.21],[-.3,.68,2.2],[-.68,.74,2.08]),...[-1,1].flatMap(s=>[cable(0x7d1512,[s*.62,.7,2.12],[s*.6,.52,2.28],[s*.52,.34,2.32],[s*.56,.2,2.36]),cable(0xb8b8b0,[s*.6,.7,2.12],[s*.52,.5,2.26],[s*.44,.42,2.36],[s*.38,.3,2.33]),cable(0x15161a,[s*.66,.7,2.1],[s*.7,.46,2.24],[s*.66,.3,2.3],[s*.72,.2,2.28]),box(.035,.02,.03,s*.38,.29,2.33,0xc8c8c2)]))
 // The block with two banks at 90 degrees, valve covers with ribs and bolts
 const bank=s=>[box(.17,.2,.52,s*.2,.6,1.5,alloy,{turn:-s*Math.PI/4}),box(.19,.07,.55,s*.285,.685,1.5,black,{turn:-s*Math.PI/4}),...[0,1,2,3].flatMap(i=>[box(.2,.018,.018,s*.31,.71,1.29+i*.14,rubber,{turn:-s*Math.PI/4}),rod(.014,.05,s*.33,.73,1.33+i*.12,steel,'y')])]
 part('Engine block','unit',metal,box(.36,.24,.54,0,.42,1.5,steel),...[-.19,.19].flatMap(x=>[0,1,2,3,4].map(i=>box(.014,.22,.018,x,.42,1.27+i*.115,alloy))),...bank(1),...bank(-1),rod(.17,.2,0,.42,1.14,alloy,'z',.13),rod(.13,.16,0,.42,.96,steel))
 part('Oil sump','unit',dull,box(.33,.12,.5,0,.24,1.5,black),box(.24,.05,.3,0,.165,1.45,black),...[0,1,2,3,4,5].map(i=>box(.34,.1,.01,0,.24,1.29+i*.085,rubber)),rod(.012,.02,.08,.135,1.4,steel,'y'))
 part('Oil filter','unit',dull,rod(.042,.13,.22,.33,1.76,black,'y'),rod(.03,.03,.22,.41,1.76,steel,'y'))
 // Turbos in the hot V with the cross-bank manifold: every turbo is fed from both sides.
 const turbo=(x,z)=>[tint(new T.TorusGeometry(.055,.032,12,28),hot).rotateY(Math.PI/2).translate(x,.75,z),rod(.05,.07,x+.05,.75,z,steel,'x',.038),tint(new T.TorusGeometry(.05,.027,12,28),alloy).rotateY(Math.PI/2).translate(x+.11,.75,z),rod(.03,.05,x+.15,.75,z,alloy,'x')]
 part('Turbochargers','unit',metal,...turbo(-.06,1.36),...turbo(-.06,1.62))
 part('Manifold','unit',metal,...[-1,1].flatMap(s=>[0,1,2,3].map(i=>pipe(.017,i%2?0x6d5b52:hot,[s*.17,.68,1.29+i*.14],[s*.11,.74,1.31+i*.13],[-.06,.76,i%2?1.62:1.36]))))
 const ring=(x,y,r)=>[rod(r,.035,x,y,1.81,steel),rod(r*.45,.05,x,y,1.815,black)],round=[[0,.32,.075],[.16,.5,.045],[.1,.62,.04],[-.12,.6,.05],[-.17,.44,.04]]
 part('Belts','unit',dull,...round.flatMap(p=>ring(...p)),tint(new T.TubeGeometry(new T.CatmullRomCurve3(round.map(([x,y,r])=>{const d=Math.hypot(x,y-.48)||1;return V(x+x/d*r,y+(y-.48)/d*r,1.81)}),true),60,.008,6),rubber))
 part('Coolant hoses','soft',dull,pipe(.022,rubber,[.4,.68,2.06],[.36,.72,1.95],[.2,.66,1.84],[.12,.6,1.78]),pipe(.022,rubber,[-.4,.33,2.06],[-.36,.3,1.95],[-.22,.36,1.84],[-.12,.4,1.78]),pipe(.013,0x3a3d40,[.3,.21,2.1],[.3,.24,1.95],[.24,.3,1.82]))
 part('Front axle','hard',metal,box(.94,.06,.1,0,.2,1.62,steel),...[-1,1].flatMap(s=>[pipe(.022,alloy,[s*.4,.22,1.62],[s*.58,.26,1.63],[s*.72,.27,1.61]),rod(.018,.34,s*.56,.36,1.61,steel,'x')]))
 // Behind the rear bumper
 part('Rear beam','soft',metal,box(1.2,.11,.055,0,.52,-2.3,alloy,{parts:[40,4,2]}),...[-.48,.48].map(x=>box(.09,.1,.22,x,.52,-2.17,steel,{parts:[3,3,8]})))
 part('Rear carrier','soft',dull,box(1.5,.3,.03,0,.62,-2.2,0x1b1c20,{parts:[30,6,1]}),...[-1,1].map(s=>box(.2,.3,.2,s*.72,.5,-2.1,black,{parts:[3,4,3]})),cable(0x7d1512,[.5,.7,-2.24],[.42,.5,-2.34],[.46,.3,-2.38]),cable(0xb8b8b0,[-.5,.7,-2.24],[-.55,.46,-2.33],[-.48,.32,-2.38]))
 part('Silencer','hard',metal,rod(.1,.7,0,.32,-2.1,steel,'x'),...[-1,1].map(s=>pipe(.03,steel,[s*.3,.32,-2.1],[s*.46,.31,-2.18],[s*.55,.3,-2.32])))
 // Seen only when the car lies on its side or roof: covers with ribs and bolts, the exhaust in its tunnel and the rear axle.
 const cover=(w,l,x,z)=>[box(w,.012,l,x,.112,z,0x191a1d,{parts:[6,1,6]}),...[-.3,0,.3].map(k=>box(.018,.014,l*.9,x+k*w,.103,z,0x24262a)),...[-1,1].flatMap(a=>[-1,1].map(b=>rod(.014,.012,x+a*w*.44,.102,z+b*l*.44,steel,'y')))]
 part('Underbody','soft',dull,...cover(1.3,.7,0,1.95),...[-1,1].flatMap(s=>[...cover(.55,.95,s*.46,.55),...cover(.55,.85,s*.46,-.45)]),...cover(.9,.4,0,-2.2))
 part('Exhaust','soft',metal,...[-1,1].map(s=>pipe(.034,0x8a7f74,[s*.09,.11,1],[s*.09,.1,.2],[s*.08,.1,-.6],[s*.16,.12,-1.2],[s*.3,.13,-1.9])),rod(.09,.42,0,.12,.1,0x7d766e),box(1.1,.05,.09,0,.12,-1.4,steel),...[-1,1].flatMap(s=>[pipe(.02,alloy,[s*.35,.12,-1.2],[s*.55,.15,-1.35],[s*.72,.2,-1.4]),pipe(.02,alloy,[s*.35,.12,-1.62],[s*.55,.15,-1.5],[s*.72,.2,-1.42])]))
 return parts
}
// The model's engine cover, struts and pipes are one mesh of about 600 loose pieces. Tell them apart by which triangles touch.
export function pieces(mesh){
 const P=mesh.geometry.attributes.position,I=mesh.geometry.index.array,up=Int32Array.from({length:P.count},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},same=new Map()
 for(let i=0;i<P.count;i++){const k=P.getX(i).toFixed(4)+P.getY(i).toFixed(4)+P.getZ(i).toFixed(4),j=same.get(k);if(j===undefined)same.set(k,i);else up[find(i)]=find(j)}
 for(let i=0;i<I.length;i+=3){up[find(I[i+1])]=find(I[i]);up[find(I[i+2])]=find(I[i])}
 const number=new Map(),of=new Uint16Array(P.count),list=[]
 for(let i=0;i<P.count;i++){const r=find(i);if(!number.has(r)){number.set(r,list.length);list.push({n:0,box:new T.Box3()})}const k=of[i]=number.get(r);list[k].n++;list[k].box.expandByPoint(V().fromBufferAttribute(P,i))}
 return {of,list}
}
