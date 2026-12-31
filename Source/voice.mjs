import {clock} from './weather.mjs'
import {doors} from './physics.mjs'
const panels={hood:'Hood',bonnet:'Hood',trunk:'Trunk',boot:'Trunk'}
const digits={sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,'twenty one':21,'twenty two':22,'twenty three':23,'twenty four':24,'twenty five':25,'twenty six':26,'twenty seven':27,'twenty eight':28,'twenty nine':29,thirty:30}
const flip=(on,want,k)=>on===want?[]:[k]
// Every word the offline recogniser listens for. A short list makes it far more accurate.
export const vocabulary=`hey b m w bmw please the a my me i am it to in on off up down of and all for is are can you do what how which much fast
 open close shut start stop turn set make switch enable disable activate deactivate raise lower move adjust reset normal more less little bit way fully increase decrease reduce
 glovebox glove box compartment sunroof roof blind blinds shade sunshade trunk boot hood bonnet door doors window windows driver driver's drivers passenger passenger's passengers front rear back left right
 seat seats backrest lumbar support side bolster bolsters thigh cushion tilt recline upright forward forwards backward backwards higher tighter looser belt fasten unfasten fold unfold
 heat heating heated ventilation ventilate cool cooler warmer warm cold hot steering wheel temperature degrees climate defrost windshield fan
 sixteen seventeen eighteen nineteen twenty thirty one two three four five six seven eight nine
 park parking automatic car reverse reversing assist assistant charge charging cable plug unplug flap lock unlock electric hybrid drive mode sport comfort road track
 high beam fog light lights headlights ambient colour color wiper wipers hazard hazards driving cruise control play pause music louder quieter volume home main menu map navigation phone
 reading interior colder too tired air conditioning fresh show displays remaining still ok who
 rain rainy snow snowy storm thunder wind windy cloudy sunny clear sky weather morning afternoon evening night sunset real local make it back to repair fix refuel fill tank
 battery fuel range speed time tire tyre pressure pressures say help hello thanks thank`.split(/\s+/)
// Whole sentences teach the recogniser the usual word order. Other combinations of the words still work.
export const phrases=[...['hey bmw','hey b m w'],'make it rain','make it snow','sunny weather','clear the sky','windy weather','cloudy weather','start a storm','automatic weather','make it night','make it morning','make it afternoon','make it evening','back to real time','repair the car','refuel the car',...['the glovebox','the trunk','the hood','my window','the windows','the rear windows','the passenger window','the sunroof blind','the driver door'].flatMap(k=>['open '+k,'close '+k]),
 ...['my seat','the passenger seat'].flatMap(k=>['move '+k+' forward','move '+k+' back','raise '+k,'lower '+k,'recline '+k,'heat '+k,'cool '+k]),
 ...Object.keys(digits).map(k=>'set the temperature to '+k+' degrees'),...['the lights','the wipers','the fog light','the high beam','seat heating','cruise control','the music'].flatMap(k=>['turn on '+k,'turn off '+k]),
 'more lumbar support','less lumbar support','tighter side support','reset my seat','fold the rear seats','fasten my seat belt','defrost the windshield','i am cold','i am hot','sport mode','comfort mode','track mode','electric mode','hybrid mode',
 'turn on the reading lights','turn off the interior lights','make it colder','make it warmer','i am too warm','i am tired','turn off the air conditioning','activate fresh air','show me the map','show me the sport displays','is my tire pressure still ok','what is my tire pressure','what is my remaining range','who are you','start seat ventilation','make it louder',
 'park the car','lock the car','unlock the car','a little bit','how much battery is left','what is my range','how fast am i driving','what can i say']
const seated=t=>/passenger|right/.test(t)?'Passenger':'Driver'
// Which doors or windows a sentence means. Without a side it means all four.
function places(t){
 const rear=/\b(rear|back)\b/.test(t),right=/passenger|\bright\b/.test(t),left=/\bleft\b|\bmy\b|driver/.test(t)
 if(!rear&&!right&&!left)return doors.slice(0,4)
 return doors.slice(0,4).filter(k=>k.startsWith(rear?'Rear':'Front')&&(right?k.endsWith('Right'):left?k.endsWith('Left'):true))
}
function seat(t,s){
 const has=r=>r.test(t)
 if(has(/reset|normal/))return ['SeatReset']
 if(has(/fold/))return flip(s.fold,!has(/unfold|\bup\b/),'Fold')
 const less=has(/\b(less|decrease|reduce|looser|off)\b/)?'-':'+',down=has(/\b(down|lower)\b/)
 const [part,way]=has(/lumbar/)?['Lumbar',less]:has(/bolster|side support|tighter|looser/)?['Width',less]:has(/thigh/)?['Thigh',less]
  :has(/tilt/)?['Tilt',down?'-':'+']:has(/upright/)?['Back','-']:has(/recline/)?['Back','+']
  :has(/backrest/)?['Back',has(/forward/)?'-':'+']:has(/\b(up|raise|higher)\b/)?['Height','+']:down?['Height','-']
  :has(/forward/)?['Reach','+']:has(/\bback/)?['Reach','-']:[]
 if(!part)return null
 const id=seated(t)
 if(has(/upright/))return Array(Math.max(0,Math.round(s.seats[id].Back*5))).fill(id+'Back-')
 return Array(has(/little|bit/)?1:has(/all the way|fully/)?10:2).fill(id+part+way)
}
// Questions get a spoken answer. Returns null when the sentence is not a question the car knows.
export function answer(text,s){
 const t=text.toLowerCase(),has=r=>r.test(t)
 if(has(/^(hello|hi)\b/))return 'Hello. What can I do for you?'
 if(has(/^thank/))return 'You are welcome.'
 if(has(/\bhelp\b|what can (i|you)/))return 'You can say: open the glovebox, move my seat back, close the windows, set twenty two degrees, or park the car.'
 if(has(/who are you/))return 'I am your BMW Intelligent Personal Assistant, in this simulator.'
 if(!has(/^(what|how|is|are)\b/))return null
 if(has(/tire|tyre/)){const n=s.damage.wheels.filter(w=>w.flat).length;return n?n+(n>1?' tires have':' tire has')+' no pressure.':'All four tires are at 2.3 bar.'}
 if(has(/battery|charge/))return 'The battery is at '+Math.round(s.charge)+' percent.'
 if(has(/fuel|range/))return 'There are '+Math.round(s.fuel)+' litres in the tank, and the battery is at '+Math.round(s.charge)+' percent.'
 if(has(/fast|speed/))return 'You are driving '+Math.round(Math.hypot(s.v,s.lateral)*3.6)+' kilometres per hour.'
 if(has(/temperature|warm|cold/))return 'The temperature is set to '+s.temp+' degrees.'
 if(has(/time/))return 'It is '+clock(s)+'.'
 return null
}
// Turn a spoken sentence into the same actions the buttons use. Returns null when nothing matches.
export function understand(text,s){
 const t=text.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(),has=r=>r.test(t)
 const on=!has(/\b(off|close|stop|disable|deactivate|raise|shut)\b/)
 if(has(/park (the car|for me|automatically|itself|in)|auto(matic)? ?park|parking assist/))return ['AutoPark']
 if(has(/repair|fix the car/))return ['Repair']
 if(has(/refuel|fill (it|the tank|her) ?(up)?/))return ['Refuel']
 for(const [k,r] of [['RealTime',/real time|local time/],['AutoWeather',/automatic weather|auto weather/],['Storm',/\bstorm|thunder/],['Snow',/\bsnow/],['Rain',/make it rain|let it rain|start (the )?rain|rainy/],['Windy',/\bwindy\b/],['Cloudy',/\bcloudy\b/],['Clear',/clear (the )?(weather|sky)|sunny|stop (the )?rain/],
  ['Morning',/\bmorning\b/],['Afternoon',/\bafternoon\b/],['Evening',/\bevening\b|sunset/],['Night',/make it night|night ?time/]])if(has(r))return k==='AutoWeather'&&s.autoWeather?[]:[k]
 if(has(/back (on |to )+(the )?road/))return ['Road']
 if(has(/back (me |it )?(up|out)|revers(e|ing) assist/))return ['Backup']
 if(has(/charg|cable|plug/))return has(/cable|plug/)?flip(s.plug,on&&!has(/unplug/),'Plug'):flip(s.flap,on,'Flap')
 if(has(/unlock/))return flip(s.locked,false,'Lock')
 if(has(/\block\b/))return flip(s.locked,true,'Lock')
 if(has(/(reading|interior|cabin|map) (light|lamp)/)){
  const side=has(/\b(left|driver)/)?0:has(/\b(right|passenger)/)?1:-1
  return side<0?flip(s.reading.some(Boolean),on,'Reading'):flip(s.reading[side],on,side?'ReadingRight':'ReadingLeft')
 }
 if(has(/glove/))return flip(s.glove,on,'Glove')
 if(has(/blind|sunroof|shade/))return flip(s.blind,!on,'Blind')
 if(has(/belt/))return flip(s.belt,on&&!has(/unfasten/),'Belt')
 if(has(/defrost/))return has(/\b(rear|back)\b/)?flip(s.rearHeat,on,'RearHeat'):flip(s.defrost,on,'Max')
 if(has(/\bseats?\b|backrest|lumbar|bolster|thigh|recline|side support/)&&!has(/heat|vent|cool/))return seat(t,s)
 if(has(/window/))return places(t).flatMap(k=>flip(!!s.windows[doors.indexOf(k)],has(/\blower\b/)||on&&!has(/\bup\b/),'Window'+k))
 if(has(/\bdoors?\b/))return places(t).flatMap(k=>flip(!!s.panels[k],on,k))
 if(has(/\bfan\b/))return [has(/\b(down|less|lower|off|decrease|reduce)\b/)?'FanDown':'FanUp']
 if(has(/\bfog\b/))return flip(s.fog,on,'Fog')
 if(has(/\bmap\b|navigation/))return ['OpenMap']
 if(has(/\bphone\b/))return ['OpenPhone']
 for(const [word,k] of Object.entries(panels))if(t.includes(word))return flip(!!s.panels[k],on,k)
 if(has(/tired/))return ['Cool','Cool','FanUp']
 if(has(/air conditioning|fresh air/))return on?s.fan?[]:['FanUp','FanUp']:Array(s.fan).fill('FanDown')
 if(has(/displays?\b/))return ['OpenTelemetry']
 const cold=has(/\b(i m|im|i am) cold|warmer/),hot=has(/\b(i m|im|i am) hot|too warm|cooler|colder/)
 if(cold||hot)return [cold?'Warm':'Cool',cold?'Warm':'Cool']
 if(has(/steering wheel/)&&has(/heat/))return flip(s.wheelHeat,on,'WheelHeat')
 if(has(/seat/)&&has(/heat|vent|cool/)){
  const k=has(/passenger|right/)?'right':'seat',part=has(/heat/)?'Heat':'Vent'
  return !!s[k+part]===on?[]:on?[k==='seat'?'Seat'+part:'Right'+part]:Array(4-s[k+part]).fill((k==='seat'?'Seat':'Right')+part)
 }
 if(has(/temperature|degrees|climate/)){
  const words=Object.keys(digits).sort((a,b)=>b.length-a.length).find(w=>t.includes(w))
  const value=+(t.match(/\d+/)?.[0]??digits[words]??NaN)
  if(!(value>=16&&value<=30))return null
  return Array(Math.abs(value-s.temp)).fill(value>s.temp?'Warm':'Cool')
 }
 if(has(/electric (mode|drive|driv)|drive electric/))return Array((6-s.hybrid)%5).fill('Hybrid')
 if(has(/hybrid mode/))return Array((5-s.hybrid)%5).fill('Hybrid')
 if(has(/track mode/))return s.mode===2?[]:['Track']
 if(has(/sport mode/))return s.mode===1?[]:s.mode===2?['Mode','Mode']:['Mode']
 if(has(/road mode|comfort mode/))return s.mode?['Mode']:[]
 if(has(/high beam/))return flip(s.high,on,'High')
 if(has(/hazard/))return flip(s.signal===3,on,'Hazard')
 if(has(/ambient|light colou?r/))return ['Color']
 if(has(/light/))return s.lights===(on?2:0)?[]:Array(((on?2:0)-s.lights+3)%3).fill('Lights')
 if(has(/wiper/)){const to=!on?0:has(/auto|sensor/)?4:has(/fast|high/)?3:s.wiper||4;return Array((to-s.wiper+5)%5).fill('Wiper')}
 if(has(/driving assist|drive for me/))return flip(s.pilot,on,'Pilot')
 if(has(/cruise/))return flip(s.cruise,on,'Cruise')
 if(has(/play|pause|music/))return ['Play']
 if(has(/louder|volume up/))return ['Louder']
 if(has(/quieter|volume down/))return ['Quieter']
 if(has(/^(go )?home|main menu/))return ['Home']
 return null
}
// Offline recogniser (Vosk) from the local launcher. The sound never leaves this computer and it works in every browser.
let engine
const load=()=>engine??=(async()=>{
 await new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='voice/vosk.js';script.onload=resolve
  script.onerror=()=>reject(Error('Start the game with Start.sh for offline voice'));document.head.append(script)
 })
 return globalThis.Vosk.createModel('voice/model.tar.gz')
})().catch(error=>{engine=null;throw error})
export async function microphone(heard,partly,ignore){
 const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
 const ac=new AudioContext(),close=()=>{stream.getTracks().forEach(t=>t.stop());ac.close()}
 try{
  const recognizer=new (await load()).KaldiRecognizer(ac.sampleRate,JSON.stringify([...phrases,...vocabulary,'[unk]']))
  const clean=text=>text.replace(/\[unk\]/g,'').replace(/\s+/g,' ').trim()
  recognizer.on('result',m=>heard(clean(m.result.text)))
  recognizer.on('partialresult',m=>{const text=clean(m.result.partial);if(text)partly(text)})
  // shortcut: ScriptProcessor runs on the main thread, move to an AudioWorklet if browsers drop it.
  const node=ac.createScriptProcessor(4096,1,1)
  node.onaudioprocess=e=>{if(!ignore())recognizer.acceptWaveform(e.inputBuffer)}
  ac.createMediaStreamSource(stream).connect(node).connect(ac.destination)
  return ()=>{node.onaudioprocess=null;recognizer.remove();close()}
 }catch(error){close();throw error}
}
// Speech stays on this computer when the browser can do that. Otherwise ask before using its online service.
export async function listen(consent){
 const Recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition
 if(!Recognition)throw Error('Voice commands need Chrome or Edge')
 const talk=new Recognition(),wanted={langs:['en-US'],processLocally:true}
 const local=await Recognition.available?.(wanted).catch(()=>'')==='available'
 if(local)talk.processLocally=true
 else if(!consent())throw Error('Voice commands stay off')
 talk.lang='en-US'
 return new Promise((resolve,reject)=>{
  talk.onresult=e=>resolve(e.results[0][0].transcript)
  talk.onerror=e=>reject(Error(e.error==='not-allowed'?'Allow the microphone to use voice commands':'I did not hear a command'))
  talk.onend=()=>reject(Error('I did not hear a command'))
  talk.start()
 })
}
