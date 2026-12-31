import {settings,field,setup} from './powertrain.mjs'
const key='crazy-car.g90.v1'
export function restore(s){
 try{
  const data=JSON.parse(localStorage.getItem(key))
  if(!data)return
  for(const k of ['driftBest'])if(Number.isFinite(data[k])&&data[k]>0)s[k]=data[k]
  for(const k of ['100','200','quarter']){
   const value=data.personal?.[k]
   if(Number.isFinite(value)&&value>0)s.personal[k]=value
  }
  for(let i=0;i<2;i++){
   const p=data.presets?.[i]
   if(p&&Object.keys(settings).every(k=>Number.isInteger(p[field(k)])&&settings[k][p[field(k)]])&&p.drive<=p.dsc)s.presets[i]=setup(p)
  }
 }catch{}
}
export function save(s){
 let old
 try{old=JSON.parse(localStorage.getItem(key))}catch{}
 // Keeps records this version no longer shows, such as the old circuit's best lap.
 try{
  localStorage.setItem(key,JSON.stringify({...old,presets:s.presets,driftBest:s.driftBest,personal:s.personal}))
  return true
 }catch{return false}
}
