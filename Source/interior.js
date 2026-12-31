import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {floorplan,stand,walk} from './inside.mjs'
import {rooms} from './stops.mjs'

// A room to look around in. It has its own scene and only one is kept, because some fill 100 MB.
export function interior(renderer,environment,fetchModel){
 const camera=new T.PerspectiveCamera(66,1,.06,400),at={x:0,y:0,z:0};let scene,plan,eyes=1.6
 function leave(){
  scene?.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();for(const v of Object.values(o.material))if(v?.isTexture&&v!==scene.environment)v.dispose();o.material.dispose()})
  scene=plan=null
 }
 async function enter(name){
  const room=rooms[name],reply=await fetchModel(room.of)
  const {scene:root}=await new GLTFLoader().parseAsync(await reply.arrayBuffer(),''),node=root.getObjectByName('near'),meshes=[]
  leave();scene=new T.Scene();scene.background=new T.Color(room.back??0xc9dcea);scene.environment=environment();scene.environmentIntensity=.55
  node.updateMatrixWorld(true);node.traverse(o=>{if(o.isMesh){meshes.push({pos:o.geometry.attributes.position.array,index:o.geometry.index.array});if(o.material.emissive.getHex())o.material.emissiveIntensity=1}})
  const light=new T.DirectionalLight(0xfff3e0,.7);light.position.set(4,9,6);scene.add(node,new T.HemisphereLight(0xffffff,0xb8a894,1.7),light)
  plan=floorplan(meshes);Object.assign(at,{x:room.at[0],z:room.at[1],y:room.floor,r:room.slim})
  at.y=stand(plan,at.x,at.z,room.floor)??room.floor;eyes=at.y+1.6;camera.position.set(at.x,eyes,at.z)
  return room
 }
 // Forward and sideways in shares of walking speed, seen from where one looks.
 // `film` places the camera instead of the walker, `sway(way walked)` moves the head with the steps.
 function draw(ahead,side,yaw,pitch,dt,film,sway){
  if(film)film(camera);else{
  const from={...at},v=2.4*dt,parts=Math.ceil(v/.08)||1
  for(let i=0;i<parts;i++)walk(plan,at,(Math.sin(yaw)*ahead+Math.cos(yaw)*side)*v/parts,(Math.cos(yaw)*ahead-Math.sin(yaw)*side)*v/parts)
  const w=sway?.(Math.hypot(at.x-from.x,at.z-from.z))||{x:0,y:0,roll:0};eyes=T.MathUtils.damp(eyes,at.y+1.6,9,dt)
  camera.position.set(at.x+Math.cos(yaw)*w.x,eyes+w.y,at.z-Math.sin(yaw)*w.x);camera.rotation.set(pitch,yaw+Math.PI,w.roll,'YXZ');camera.fov=66
  }
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  // Indoors the light does not follow the hour.
  renderer.toneMappingExposure=1.15;scene.environment=environment();renderer.render(scene,camera)
 }
 return {enter,leave,draw,at,get scene(){return scene}}
}
