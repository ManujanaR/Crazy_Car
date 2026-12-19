import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {TAARenderPass} from 'three/addons/postprocessing/TAARenderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'

// Extra passes are confined to parked WebGL studio shots. Release their buffers on exit.
export function studioPass(renderer,scene,camera){
 const shader=Reflector.ReflectorShader
 const floor=new Reflector(new T.CircleGeometry(6.9,96),{
  textureWidth:768,textureHeight:512,multisample:0,clipBias:.001,
  shader:{...shader,fragmentShader:shader.fragmentShader.replace(
   'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
   'gl_FragColor = vec4( base.rgb, .16 );')}
 })
 floor.material.transparent=true;floor.material.depthWrite=false
 floor.rotation.x=-Math.PI/2;floor.layers.set(1)
 floor.renderOrder=-1;scene.add(floor)
 const taa=new TAARenderPass(scene,camera),output=new OutputPass()
 output.renderToScreen=true
 const image=new T.WebGLRenderTarget(renderer.domElement.width,renderer.domElement.height,{type:T.HalfFloatType})
 let last=''
 return {
  draw(s,stable){
   floor.position.set(s.x,.002,s.z)
   const key=[...camera.position.toArray(),...camera.quaternion.toArray(),s.lights,s.high,s.brake,
    s.ambient,s.brightness,s.night,s.rain,...Object.values(s.opening),...s.glass].join()
   taa.accumulate=stable&&key===last
   last=key
   if(!taa.accumulate){
    taa.accumulateIndex=-1
    renderer.render(scene,camera)
    return
   }
   // No need to redraw two full 3D views once the 32 jittered samples converge.
   if(taa.accumulateIndex<32)taa.render(renderer,image,image,0)
   output.render(renderer,null,image)
  },
  dispose(){
   scene.remove(floor);floor.geometry.dispose();floor.dispose()
   taa.dispose();image.dispose();output.dispose()
  }
 }
}
