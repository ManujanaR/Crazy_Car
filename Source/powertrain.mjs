import {MathUtils} from 'three'
const {clamp,damp}=MathUtils
export const power=['Hybrid','Electric','eControl','Dynamic','Dynamic Plus']
const sport=['Comfort','Sport']
export const settings={
 Hybrid:power,Response:['Efficient','Sport','Sport Plus'],Program:['D1','D2','D3','S1','S2','S3'],
 Suspension:[...sport,'Sport Plus'],Steering:sport,Brakes:sport,Regen:['Low','Medium','High'],
 Sound:['Quiet','Enhanced'],Drive:['4WD','4WD Sport','2WD'],DSC:['On','MDM','Off']
}
export const field=k=>k.toLowerCase()
export const setup=s=>Object.fromEntries(Object.keys(settings).map(field).map(k=>[k,s[k]]))
export const standard={hybrid:0,response:0,program:0,suspension:0,steering:0,brakes:0,regen:1,sound:0,drive:0,dsc:0}
export const presets=[{...standard,response:1,program:1},
 {...standard,hybrid:4,response:2,program:5,suspension:2,steering:1,brakes:1,drive:1,dsc:1,sound:1}]
export const redline=[0,62,96,144,182,232,300,364,460]
export const lowest=km=>redline.findIndex(limit=>limit>km)
export function shift(s,n){
 s.ratio=n
 s.shift=[.19,.135,.085,.16,.105,.065][s.launch?5:s.program]
}
export function powertrain(s,gas,engaged,d){
 const u=Math.abs(s.v),km=u*3.6,manual=s.gear==='M',rev=s.gear==='R'
 // Launch Control uses full power and the fastest shifts whatever the setup.
 const mode=s.launch?4:s.hybrid,program=s.launch?5:s.program,level=program%3
 s.gas=damp(s.gas,engaged?gas:0,8+5*(s.launch?2:s.response),d)
 s.ice=s.ready&&s.fuel>0&&!s.damage.engine&&(mode>=2||manual||s.damage.hv||s.charge<.5||gas>=.98||km>=140||
  mode===0&&(s.gas>(s.ice?.22:.54)||km>128||s.charge<5))
 s.shift=Math.max(0,s.shift-d)
 if(!s.shift&&(s.gear==='D'||manual&&(s.launch===2||s.boost))){
  const n=s.ratio,point=[.35,.47,.61][level]+[.60,.50,.38][level]*s.gas
  if(n<8&&km>redline[n]*point)shift(s,n+1)
  else if(n>1&&km<redline[n-1]*(point-.15))shift(s,n-1)
 }
 const rpm=km*7200/redline[s.ratio]
 s.rpm=damp(s.rpm,!s.ice?0:s.launch===1?3100:engaged?clamp(rpm+Math.max(0,1-u/8)*s.gas*2550,800,7200):800,14,d)
 const thermal=clamp((118-s.heat)/16,0,1)
 const reserve=s.damage.hv?0:clamp(s.charge/(mode===3?18:3),0,1)
 // Effective wheel power per tonne, fitted to the dry standing start.
 const motor=55*reserve*thermal
 const combustion=s.ice?146*(.8+.2*thermal):0
 const share=mode===2?.12:mode===3?.64:mode===4?1:.76
 const assist=s.ice?motor*share*(mode>=3?1:s.gas):motor
 const total=Math.min(186,combustion+assist)
 s.electricShare=total?assist/total:0
 const torque=clamp(1.8*redline[1]/redline[s.ratio]+rpm/7600,.18,1)
 const cut=s.shift?[.52,.61,.74,.42,.57,.72][program]:1
 const ceiling=s.ice?Math.min(9.16,7.3+assist*.046):3.9*reserve*thermal
 const limit=rev?30:s.ice?s.package?305:250:140
 if(!engaged||!total||km>=limit||rpm>=7200&&!rev||s.launch===1)return 0
 return Math.min(ceiling,total/Math.max(1,u))*s.gas*torque*cut+Math.max(0,1-u/1.7)*.92
}
// Fuel in litres and battery in percent of 18.6 kWh. BMW states a 60 l tank, 10.2-10.3 l/100 km with an empty battery
// and about 25 kWh/100 km. The losses below are estimates that land near those figures.
export function energy(s,push,braking,u,d){
 if(!s.ready)return
 s.outside=6+12*s.daylight-9*s.snow-3*s.wet
 // One pedal does both: only what is left after regeneration counts.
 const demand=Math.max(0,push-braking)*u*2.52,draw=demand*s.electricShare/.88,recovered=Math.min(65,Math.max(0,braking-push)*u*1.65)
 // Heating and cooling cost more the further the cabin is from the air outside.
 const aux=.35+(s.fan?.07*Math.abs(s.temp-s.outside):0)+.06*(s.seatHeat+s.rightHeat)+.2*s.rearHeat
 if(s.hybrid!==2)s.holdCharge=s.charge
 const generator=s.ice&&s.hybrid===2&&!s.damage.hv?clamp((s.holdCharge-s.charge)*30+draw+aux,0,28):0
 const net=s.damage.hv?0:generator+recovered-draw-aux,litres=s.ice?((demand*(1-s.electricShare)+generator)/.37+13+.008*Math.max(0,s.rpm-800))/8.9/3600*d:0
 s.charge=clamp(s.charge+net*d/669.6,0,100);s.fuel=Math.max(0,s.fuel-litres)
 // Average over the last kilometres, for the range display
 const km=u*d/1000,k=s.ice?'fuel':'electric',spent=s.ice?litres:-net*d/3600
 s.use[k]=clamp(s.use[k]+(100*spent-s.use[k]*km)/6,s.ice?5:12,s.ice?60:70)
 const leak=s.damage.leak
 s.heat=clamp(s.heat+d*((90-s.heat)*.025*(1-leak)+draw*.008+recovered*.003+(s.launch===1?1:0)+(s.ice?leak*(.25+demand*.004):0)),20,122)
}
