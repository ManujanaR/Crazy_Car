// Clicks through the real game in Chrome with a real mouse: get in, close the door, belt, start, Drive; and no button covers another.
// node Source/test-panels.mjs [folder for pictures]
import assert from 'node:assert/strict'
import {browse,wait} from './chrome.mjs'
await browse(new URL('../Drive.html',import.meta.url).href,process.argv[2],async({call,ev,until,click,press,says,shot})=>{
 // Every visible button is on the screen, and its middle and corners belong to itself.
 const covered=()=>ev(`(()=>{const bad=[];for(const b of document.querySelectorAll('header button,footer button,#meter,#steer button,#feet button')){const r=b.getBoundingClientRect();if(!r.width)continue;const e=8;for(const [x,y] of [[r.x+r.width/2,r.y+r.height/2],[r.x+e,r.y+r.height/2],[r.right-e,r.y+r.height/2],[r.x+r.width/2,r.y+e],[r.x+r.width/2,r.bottom-e]]){const o=document.elementFromPoint(x,y);if(!o||!b.contains(o)&&o!==b)bad.push([b.id||b.dataset.hold,o&&(o.id||o.tagName),Math.round(x),Math.round(y)])}}return JSON.stringify(bad)})()`)
 const sizes=async(name,list=[[1600,813],[1000,640],[820,500],[390,800]])=>{for(const [w,h] of list){await call('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await wait(700);assert.equal(await covered(),'[]',name+' '+w+'×'+h);await shot(name+'-'+w)}await call('Emulation.clearDeviceMetricsOverride');await wait(500)}
 await until(`!!document.getElementById('free').onclick`,'start screen');assert.ok(await ev(`document.getElementById('story').disabled&&!document.getElementById('needs').hidden`),'a file has no house');await press('#free');await until(`document.getElementById('status').hidden`,'loading')
 await says('Open driver');assert.ok(await ev(`document.getElementById('timer').hidden&&!document.getElementById('meter').offsetWidth`),'outside there is no speed and no trip yet');await sizes('outside')
 await press('#step');await says('Close the door');await wait(1500);await shot('panel-door')
 // It stays open until the driver closes it: here with a tap on the door itself.
 await wait(1500);await says('Close the door')
 // A slow computer may still be turning the view, so the tap is repeated until the door closes.
 for(let i=0;i<6&&await ev(`document.getElementById('guide').textContent.startsWith('Close')`);i++){await click(60,480);await wait(1500)}
 await says('Fasten seat belt');await sizes('seated')
 await ev(`document.getElementById('touch').checked=true`);await wait(300);await sizes('pedals');await ev(`document.getElementById('touch').checked=false`)
 await press('#guide');await says('Hold brake');await press('#guide');await says('Start');await press('#guide');await says('Select Drive')
 await shot('panel-ready');await press('#guide');await until(`document.querySelector('#gears .on').dataset.gear==='D'`,'Drive');await says('Release parking brake');await shot('panel-drive')
 console.log('Panels: getting in, door, belt, start and Drive by mouse; nothing covered at four sizes')
})
