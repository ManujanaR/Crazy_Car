import {build} from 'esbuild'
import {gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const drive=process.argv.includes('--drive'), app=drive?'drive':'review'
if(!process.argv.includes('--html-only'))await import('./assemble.mjs')
const bundle=await build({entryPoints:[fileURLToPath(new URL(app+'.js',import.meta.url))],bundle:true,minify:true,write:false})
const data=gzipSync(readFileSync('G90-'+app+'.glb'),{level:4}).toString('base64')
const audio=drive&&process.argv.includes('--recordings')?(await import('./recordings.mjs')).recordings():{}
const scenery=drive?Object.fromEntries(['road','normal','rough','paving','turf','day','dusk'].map(name=>[name,readFileSync('Source/scenery/'+name+'.jpg').toString('base64')])):{}
const html=readFileSync('Source/'+app+'.html','utf8')
writeFileSync(drive?'Drive.html':'G90.html',html.replace('SCENERY_DATA',JSON.stringify(scenery)).replace('RECORDED_AUDIO',JSON.stringify(audio)).replace('ASSET_DATA',data).replace('APP_CODE',()=>bundle.outputFiles[0].text))
