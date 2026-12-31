// node Source/test-power.mjs
import assert from 'node:assert/strict'
import {due,judge,saver,smart} from './power.mjs'
assert.deepEqual([5,30,50].map(ms=>judge(ms)),['high','medium','light']);assert.equal(judge(5,4),'light')
// Pictures per second on screens with 60, 75, 120 and 144
const rate=(hz,limit)=>{let last=0,n=0;for(let i=1;i<=hz*4;i++){const t=i*1000/hz;if(due(t-last,limit)){n++;last=t}}return Math.round(n/4)}
assert.deepEqual([[60,60],[75,60],[120,60],[144,60],[60,30],[144,30],[144,0]].map(q=>rate(...q)),[60,75,60,72,30,36,144])
// A slow computer that never shows more than 20 a second is not held back by the limit.
assert.ok(due(50,60)&&due(50,30))
const s=saver();for(let i=0;i<9;i++)s.look(20,60);assert.equal(s.level,4,'all four steps')
for(let i=0;i<40;i++)s.look(60,60);assert.equal(s.level,0,'all given back')
for(let i=0;i<9;i++)s.look(30,30);assert.equal(s.level,0,'a limit of 30 is not slowness')
s.set(0,0);s.look(5,60);assert.equal(s.level,0,'High never saves');s.set(4,4);assert.equal(s.level,4)
s.set(0,4,2);assert.equal(s.level,2,'Automatic begins at Medium');for(let i=0;i<40;i++)s.look(60,60);assert.equal(s.level,0,'and gets better')
// Fast only while saving: the changes become rare instead of going on for ever.
const w=saver();let changes=0;for(let i=0,l=0;i<900;i++){const n=w.look(w.level?58:30,60);if(n!==l)changes++;l=n}
assert.ok(changes<44,`${changes} changes in half an hour`)
assert.equal(smart(1,20,60),.9);assert.equal(smart(.5,20,60),.5);assert.equal(smart(.8,30,30),.8500000000000001);assert.equal(smart(1,60,60),1)
console.log('Power: limits, steps of saving and the choice for the computer')
