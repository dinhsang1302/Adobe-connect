'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {probe,bridge,setupLightroom,node,ps,lrDir,digest,file,dnglab}=require('./runtime.cjs')
const photo=path.join(__dirname,'Photoshop'),cli=path.join(lrDir,'lightroom.cjs')
const raw=/\.(arw|cr2|cr3|nef|raf|rw2|orf|dng)$/i
function readArgs(argv){
 const result={sources:[]}
 for(let i=0;i<argv.length;i++){
   let arg=argv[i]
   if(arg==='--parallel'){
     result.parallel=true
   }else if(arg==='--out'||arg==='--xmp'){
     const val=argv[++i]
     assert(val&&!val.startsWith('--'),'Missing option value')
     result[arg.slice(2)]=path.resolve(val)
   }else{
     assert(!arg.startsWith('--'),'Unknown option '+arg)
     result.sources.push(path.resolve(arg))
   }
 }
 return result
}
async function fixture(dest){
 const sharp=require('sharp')
 const w=900,h=600,a=Buffer.alloc(w*h*3)
 for(let y=0;y<h;y++)for(let x=0,k=y*w*3;x<w;x++,k+=3){
  let v=Math.floor(23+192*x/w)
  a[k]=v;a[k+1]=Math.round((v*3+190*y/h)/4);a[k+2]=Math.round((v*3+170*(1-y/h))/4)
 }
 await sharp(a,{raw:{width:w,height:h,channels:3}}).withIccProfile('srgb').png().toFile(dest)
}
function readback(folder,stem,packet){
 const source=fs.readFileSync(packet,'utf8')
 const text=fs.readFileSync(path.join(folder,stem+'.readback.xml'),'utf8')
 const fields=['Exposure2012','Highlights2012','Shadows2012','Whites2012','Blacks2012','Contrast2012','Temperature','Tint','Vibrance','Saturation']
 const checked={}
 for(const field of fields){
  const re=new RegExp('crs:'+field+'(?:="|>)([+0-9.-]+)')
  const from=source.match(re)
  if(!from)continue
  const to=text.match(re)
  if(!to||Math.abs(Number(from[1])-Number(to[1]))>0.011)throw Error('ACR did not confirm '+field+' for '+stem+'. Inspect the readback XML. Do not deliver unverified output.')
  checked[field]=Number(to[1])
 }
 return checked
}
async function photoJob(action,args){
 const report=probe(),{sources,out,xmp,parallel}=readArgs(args)
 const concurrent=!!(parallel||report.running>0)
 if(!concurrent){
   assert(report.selected&&report.comRegistered,report.probeError||'No matching Photoshop executable or COM registration. See probe.')
   if(report.comPath&&report.selected.toLowerCase()!==report.comPath.toLowerCase())throw Error('Selected Photoshop and registered COM server differ.')
 }else if(action!=='audit'){
   assert(report.sharp&&report.afterEffectsConsole,report.probeError||'Parallel export needs After Effects and sharp. Personal Photoshop left untouched.')
   assert(report.afterEffectsRunning===0,'After Effects is in use. Existing sessions left untouched.')
 }
 assert(action==='test'?sources.length<=1:sources.length>0,'Test accepts one image or the built-in chart. Other modes need source files.')
 if(xmp)assert(file(xmp)&&action!=='audit'&&sources.length&&sources.every(f=>raw.test(f)&&!f.toLowerCase().endsWith('.dng')),'XMP option needs an existing recipe and supported non-DNG RAW files.')
 const originals=new Map(),stems=new Set()
 for(const f of sources){
  assert(file(f)&&fs.statSync(f).size>0,'Missing input file '+f)
  assert(action==='audit'?/\.psd$/i.test(f):raw.test(f)||/\.(jpg|jpeg|png|tif|tiff)$/i.test(f),'Unsupported input type '+f)
  const stem=path.parse(f).name.toLowerCase()
  assert(!stems.has(stem),'Duplicate file stems in this job. Split into separate jobs.')
  stems.add(stem);originals.set(f,digest(f))
 }
 const job=out||path.resolve('adobe-'+action+'-'+Date.now())
 const relative=path.relative(path.dirname(__dirname),job)
 assert(relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative),'Choose a work folder outside the installed skill.')
 fs.mkdirSync(job)
 const input=path.join(job,action==='audit'?'audit':'input')
 fs.mkdirSync(input)
 const env={CODEX_ADOBE_JOB:job}
 if(!concurrent)env.CODEX_PS_EXE=report.selected
 const packets=[]
 console.log('Job '+job)
 if(!sources.length)await fixture(path.join(input,'chart.png'))
 for(const f of sources){
   const stem=path.parse(f).name,packet=xmp||(action==='test'&&raw.test(f)&&!f.toLowerCase().endsWith('.dng')?path.join(photo,'test.xmp'):null)
   if(action!=='audit'&&dnglab&&/\.arw$/i.test(f)){
     const work=fs.mkdtempSync(path.join(job,'source-')),copy=path.join(work,path.basename(f))
     fs.copyFileSync(f,copy,fs.constants.COPYFILE_EXCL)
     console.log(node(path.join(photo,'prepare-raw.cjs'),[dnglab,copy,...(packet?[packet]:[])],env))
   }else{
     fs.copyFileSync(f,path.join(input,path.basename(f)),fs.constants.COPYFILE_EXCL)
     if(packet)fs.copyFileSync(packet,path.join(input,stem+'.xmp'),fs.constants.COPYFILE_EXCL)
   }
   if(packet)packets.push([stem,packet])
 }
 const mode=action.charAt(0).toUpperCase()+action.slice(1)
 if(concurrent){
  try{
   return await require('./Photoshop/parallel.cjs')({action,mode,report,job,input,env,packets})
  }finally{
   for(const [f,h] of originals)assert.equal(digest(f),h,'Source changed during processing')
  }
 }
 const log=ps(path.join(photo,'job.ps1'),['-Mode',mode],env)
 console.log(log)
 assert(log.includes('Dedicated Photoshop instance closed normally.'),'Check isolated Photoshop close log')
 for(let [f,h] of originals)assert.equal(digest(f),h,'Source changed during processing')
 if(action==='audit')return
 const dirs=fs.readdirSync(job).filter(d=>d.startsWith(mode+'-'))
 assert.equal(dirs.length,1,'Unexpected number of result folders')
 const dest=path.join(job,dirs[0])
 const jpg=fs.readdirSync(dest).filter(n=>/\.jpg$/i.test(n))
 assert.equal(jpg.length,action==='test'?2:sources.length,'Incomplete JPEG export')
 for(const [stem,packet] of packets)console.log('XMP readback '+stem+' '+JSON.stringify(readback(dest,stem,packet)))
 if(action==='test'){
  assert(log.includes('PSD reopened with '),'Layer check missing')
  if(report.sharp)console.log(node(path.join(photo,'verify.cjs'),[dest]))
  else console.log('No sharp. Inspect brightness independently.')
 }
 console.log('Verified output '+dest)
}
async function main([action='probe',...args]){
 if(action==='route')return console.log(JSON.stringify(require('./route.cjs')(args),null,2))
 if(action==='probe')return console.log(JSON.stringify(probe(),null,2))
 if(['test','render','audit'].includes(action))return photoJob(action,args)
 if(action==='compose')return require('./Mask/compose.cjs')(...args)
 if(action==='crop')return require('./Mask/crop.cjs')(...args)
 if(action==='setup-lightroom')return console.log(setupLightroom())
 if(action==='lr'){
  if(!args.length||args[0]==='--help')return console.log(node(cli,['--help']))
  assert(!args.includes('prepare'),'Use setup-lightroom for first install.')
  const state=bridge()
  assert.equal(state.status,'linked','No verified Lightroom plugin link. See probe.')
  const env={CODEX_LRC_QUEUE:state.dir}
  const check=args[0]==='check'
  console.log(node(check?path.join(lrDir,'checks','connection.cjs'):cli,check?[]:args,env))
  return
 }
 throw Error('Choose route, probe, test, render, audit, crop, compose, setup-lightroom or lr.')
}
main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
