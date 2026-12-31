// Writes the pictures of the app icon from icon.svg: node Source/icon.mjs
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync,writeFileSync} from 'node:fs'
const at=name=>new URL(name,import.meta.url),svg=await loadImage(readFileSync(at('icon.svg'))),c=createCanvas(256,256)
c.getContext('2d').drawImage(svg,0,0,256,256);writeFileSync(at('icon.png'),c.toBuffer('image/png'))
