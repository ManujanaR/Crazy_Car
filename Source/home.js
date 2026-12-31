import * as T from 'three'
import {spots} from './story.mjs'

// What the story adds to the apartment: a phone, a coffee cup, the car key, and a soft light over the next thing to touch.
export function belongings(scene){
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),box=(w,h,l,color,more)=>new T.Mesh(new T.BoxGeometry(w,h,l),new T.MeshStandardMaterial({color,roughness:.35,...more}))
 // Laid on whatever lies below the spot
 const lay=(name,o)=>{const [x,y,z]=spots[name];ray.set(new T.Vector3(x,y,z),down);o.position.set(x,(ray.intersectObjects(scene.children,true).find(h=>h.object.isMesh)?.point.y??y-.4)+.006,z);scene.add(o);return o}
 const phone=new T.Group(),screen=box(.066,.002,.14,0x000000,{emissive:0x8fd0ff,emissiveIntensity:0});phone.add(box(.074,.008,.155,0x101215),screen);screen.position.y=.006;phone.rotation.y=.5
 const cup=new T.Group(),mug=new T.Mesh(new T.CylinderGeometry(.036,.027,.075,24,1,true),new T.MeshStandardMaterial({color:0xf4f1ea,roughness:.3,side:T.DoubleSide})),drink=new T.Mesh(new T.CircleGeometry(.033,24).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x2a1508,roughness:.15}));mug.position.y=.0375;drink.position.y=.062;cup.add(mug,drink)
 const key=new T.Group(),shell=box(.042,.014,.078,0x0c0d10,{roughness:.2}),stripe=box(.043,.004,.02,0x2f7fe0,{metalness:.6}),ring=new T.Mesh(new T.TorusGeometry(.016,.002,8,24).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0xc9ced4,metalness:1,roughness:.25}));stripe.position.set(0,.006,.012);ring.position.z=.052;key.add(shell,stripe,ring);key.rotation.y=.9
 lay('phone',phone);lay('coffee',cup);lay('key',key);cup.visible=false
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'#ffffffff');r.addColorStop(.25,'#9fd4ffaa');r.addColorStop(1,'#5fb0ff00');g.fillStyle=r;g.fillRect(0,0,64,64)
 // Seen through walls, so it also shows the way.
 const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending}));glow.visible=false;scene.add(glow)
 const at={phone,coffee:cup,key}
 return {
  // `target`: the next thing to touch, `far`: how far away it is
  update(time,target,far,ringing){
   screen.material.emissiveIntensity=ringing?1.2+.6*Math.sin(time*9):0
   glow.visible=!!target&&target!=='phone';if(!glow.visible)return
   const [x,y,z]=spots[target];glow.position.set(x,at[target]?at[target].position.y+.09:y,z);glow.scale.setScalar((.28+.05*Math.sin(time*3))*Math.max(1,far*.22));glow.material.opacity=.5+.2*Math.sin(time*3)
  },
  used(name){if(name==='coffee')cup.visible=true;if(name==='key')key.visible=false},
  // The coffee goes along once it is made.
  taken(){cup.visible=false}
 }
}
