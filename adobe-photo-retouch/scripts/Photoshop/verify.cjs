'use strict'
require('../runtime.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),sharp=require('sharp')
;(async()=>{
 const dir=process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,fs.readdirSync(__dirname).filter(x=>/^Test-\d+$/.test(x)).sort().pop()||'')
 const all=fs.readdirSync(dir),pick=s=>{const files=all.filter(x=>x.endsWith(s));assert.equal(files.length,1,'Expected one '+s+' in the test folder');return path.join(dir,files[0])}
 const a=pick('-before.jpg'),b=pick('-after.jpg'),p=pick('-test.psd')
 const fd=fs.openSync(p,'r'),head=Buffer.alloc(26)
 try{assert.equal(fs.readSync(fd,head,0,26,0),26)}finally{fs.closeSync(fd)}
 assert.equal(head.toString('ascii',0,4),'8BPS')
 const W=head.readUInt32BE(18),H=head.readUInt32BE(14)
 const means=[]
 for(let f of [a,b]){
  const img=sharp(f,{failOn:'error'}),m=await img.metadata()
  assert(m.width===W&&m.height===H&&m.space==='srgb'&&m.hasProfile,'Check sRGB and size')
  const t=await img.resize(640,640,{fit:'inside',withoutEnlargement:true}).greyscale().raw().toBuffer()
  means.push(t.reduce((s,v)=>s+v,0)/t.length)
 }
 assert(means[1]>means[0]+0.05,'No measurable brightness increase. Check the image or use a midtone test photo.')
 const acr={}
 if(process.argv.includes('--test-xmp')){
  const s=fs.readFileSync(pick('.readback.xml'),'utf8')
  for(const [key,target] of Object.entries({Exposure2012:0.20,Highlights2012:-18,Shadows2012:12})){
   const match=s.match(new RegExp('crs:'+key+'(?:="|>)([+0-9.-]+)'))
   assert(match&&Number(match[1])===target,'Unexpected Camera Raw setting '+key)
   acr[key]=Number(match[1])
  }
 }
 const check=process.argv.includes('--parallel')?'Local PSD structure check only. No Photoshop reopen.':'Compare this result to the Photoshop layer reopen log.'
 console.log(JSON.stringify({width:W,height:H,meanGrayBeforeAfter:means,acr,check},null,2))
})().catch(e=>{console.error(e.message);process.exitCode=1})
