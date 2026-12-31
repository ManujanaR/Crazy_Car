import {build} from 'esbuild'
import {gzipSync} from 'node:zlib'
import {existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const drive=process.argv.includes('--drive'), app=drive?'drive':'review'
const htmlOnly=process.argv.includes('--html-only'),missing=[...(htmlOnly?['G90-'+app+'.glb']:['G90-original.glb','textures']),'Source/'+app+'.html'].filter(p=>!existsSync(p))
if(missing.length){
 console.error('Missing required path(s): '+missing.join(', ')+'. Run this from the project folder (see README.md).')
 process.exit(1)
}
if(!htmlOnly)await import('./assemble.mjs')
const bundle=await build({entryPoints:[fileURLToPath(new URL(app+'.js',import.meta.url))],bundle:true,minify:true,write:false,define:{LEFT_OUT:JSON.stringify(['supermarket'].filter(n=>!existsSync('Ready/'+n+'.glb')))}})
const data=gzipSync(readFileSync('G90-'+app+'.glb'),{level:4}).toString('base64')
const audio=drive&&process.argv.includes('--recordings')?(await import('./recordings.mjs')).recordings():{}
const scenery=drive?{...Object.fromEntries(readdirSync('Source/scenery').filter(f=>/\.(jpg|webp)$/.test(f)).map(f=>[f.replace(/\.\w+$/,''),readFileSync('Source/scenery/'+f).toString('base64')])),nature:readFileSync('Source/scenery/nature.bin').toString('base64'),index:readFileSync('Source/scenery/nature.json','utf8')}:{}
const html=readFileSync('Source/'+app+'.html','utf8')
writeFileSync(drive?'Drive.html':'G90.html',html.replace('APP_ICON','data:image/png;base64,'+readFileSync('Source/icon.png').toString('base64')).replace('START_PICTURE',`url(data:image/jpeg;base64,${readFileSync('Source/start.jpg').toString('base64')})`).replace('SCENERY_DATA',JSON.stringify(scenery)).replace('RECORDED_AUDIO',JSON.stringify(audio)).replace('ASSET_DATA',data).replace('APP_CODE',()=>bundle.outputFiles[0].text))
