'use strict'
// No Photoshop COM calls in this module. A separate Adobe host develops the job copies.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {node,ps,digest}=require('../runtime.cjs')
function inspectPSD(file){
 const fd=fs.openSync(file,'r'),size=fs.fstatSync(fd).size
 const read=(pos,len)=>{
   assert(pos>=0&&pos+len<=size,'Unexpected PSD bounds')
   const buf=Buffer.alloc(len)
   assert.equal(fs.readSync(fd,buf,0,len,pos),len)
   return buf
 }
 try{
   const b=read(0,26)
   assert.equal(b.toString('ascii',0,4),'8BPS')
   assert.equal(b.readUInt16BE(4),1,'Expected a PSD, not a PSB')
   const height=b.readUInt32BE(14),width=b.readUInt32BE(18)
   const planes=b.readUInt16BE(12),depth=b.readUInt16BE(22)
   assert(width>0&&height>0&&width<=30000&&height<=30000&&planes>=1&&planes<=56&&[1,8,16,32].includes(depth),'Invalid PSD dimensions, channels or depth')
   function checkPixels(start,length,w,rows){
     assert(length>=2&&start+length<=size,'Truncated channel or composite')
     const compression=read(start,2).readUInt16BE(0)
     assert(compression<=3,'Unknown image compression')
     if(w===undefined)return
     assert(w>=0&&rows>=0&&rows<=3000000,'Invalid layer bounds')
     if(compression===0){
       assert.equal(length,2+Math.ceil(w*depth/8)*rows,'Unexpected uncompressed pixel count')
     }else if(compression===1){
       assert(2+2*rows<=length,'Missing RLE row headers')
       const table=read(start+2,2*rows)
       let total=2+table.length
       for(let k=0;k<rows;k++)total+=table.readUInt16BE(2*k)
       assert.equal(total,length,'Inconsistent compressed row sizes')
     }else if(w&&rows)assert(length>2,'Missing compressed pixel data')
   }
   let pos=26
   for(let i=0;i<2;i++)pos+=4+read(pos,4).readUInt32BE(0)
   const info=read(pos,10),maskSize=info.readUInt32BE(0),dataSize=info.readUInt32BE(4)
   assert(maskSize>=dataSize+4&&pos+4+maskSize+2<=size&&dataSize>2,'Invalid PSD layer info')
   const layers=Math.abs(info.readInt16BE(8))
   assert(layers>=2,'Expected a layered PSD')
   const end=pos+8+dataSize
   const flat=pos+4+maskSize
   checkPixels(flat,size-flat,width,height*planes)
   pos+=10
   const channels=[]
   for(let i=0;i<layers;i++){
     const rect=read(pos,18),n=rect.readUInt16BE(16)
     const w=rect.readInt32BE(12)-rect.readInt32BE(4),h=rect.readInt32BE(8)-rect.readInt32BE(0)
     assert(n>0&&n<=56,'Invalid channel count')
     pos+=18
     const record=read(pos,6*n+16)
     for(let c=0;c<n;c++){
       const id=record.readInt16BE(6*c),length=record.readUInt32BE(6*c+2)
       assert(length>=2,'Missing layer channel')
       channels.push({length,w:id<-1?undefined:w,h})
     }
     assert.equal(record.toString('ascii',6*n,6*n+4),'8BIM')
     pos+=record.length+record.readUInt32BE(6*n+12)
     assert(pos<=end,'Truncated layer record')
   }
   for(const {length,w,h} of channels){
     assert(pos+length<=end,'Truncated PSD channel data')
     checkPixels(pos,length,w,h)
     pos+=length
   }
   assert(end-pos<=3,'Unexpected layer pixel block length')
   return {file:path.basename(file),width,height,layers,check:'PSD structure only, no Photoshop reopen'}
 }finally{fs.closeSync(fd)}
}
function confirmInput(input,files,packets){
 return packets.map(([stem,packet])=>{
   const name=files.find(f=>path.parse(f).name===stem)
   assert(name,'Missing input for XMP')
   const xml=fs.readFileSync(packet)
   if(/\.dng$/i.test(name)){
     const b=fs.readFileSync(path.join(input,name))
     assert.equal(b.readUInt32LE(0),0x002a4949)
     const offset=b.readUInt32LE(4),count=b.readUInt16LE(offset)
     let match=false
     for(let k=0;k<count;k++){
       const entry=offset+2+12*k
       if(b.readUInt16LE(entry)!==700)continue
       const start=b.readUInt32LE(entry+8),len=b.readUInt32LE(entry+4)
       match=len===xml.length&&b.subarray(start,start+len).equals(xml)
     }
     assert(match,'Missing or incorrect embedded packet')
   }else assert(xml.equals(fs.readFileSync(path.join(input,stem+'.xmp'))),'XMP copy mismatch')
   return {name,xmp:digest(packet),verified:'input packet only, no Photoshop readback'}
 })
}
async function writeFrame(png,dest,stem,test){
 const sharp=require('sharp')
 const meta=await sharp(png,{failOn:'error'}).metadata()
 const w=meta.width,h=meta.height
 assert(meta.format==='png'&&w>0&&h>0&&meta.depth==='uchar'&&meta.space==='srgb','Unexpected After Effects frame')
 const data=await sharp(png,{failOn:'error'}).removeAlpha().raw().toBuffer()
 assert.equal(data.length,w*h*3)
 const out=s=>path.join(dest,stem+s)
 const jpeg=async(buf,s)=>{
   const f=out(s)
   const result=await sharp(buf,{raw:{width:w,height:h,channels:3}}).withMetadata({density:300}).withIccProfile('srgb').jpeg({quality:98,chromaSubsampling:'4:4:4'}).toBuffer()
   fs.writeFileSync(f,result,{flag:'wx'})
   const image=sharp(f,{failOn:'error'}),md=await image.metadata()
   assert(md.format==='jpeg'&&md.width===w&&md.height===h&&md.hasProfile&&md.space==='srgb')
   await image.resize({width:150,withoutEnlargement:true}).raw().toBuffer()
   return md.icc
 }
 const icc=await jpeg(data,test?'-before.jpg':'.jpg')
 const info={stem,width:w,height:h,srgb:true}
 if(test){
   const changed=Buffer.from(data)
   for(let i=0;i<changed.length;i++)changed[i]=Math.min(255,changed[i]+8)
   const rgba=await sharp(changed,{raw:{width:w,height:h,channels:3}}).ensureAlpha().raw().toBuffer()
   const psd=out('-test.psd')
   await require('../Mask/write.cjs').writePSD(psd,w,h,data,[{name:'Test +8 RGB',left:0,top:0,width:w,height:h,data:rgba}],changed,icc)
   await jpeg(changed,'-after.jpg')
   info.psd=inspectPSD(psd)
   assert.equal(info.psd.layers,2)
   console.log(node(path.join(__dirname,'verify.cjs'),[dest,'--parallel']))
 }
 return info
}
async function run({action,mode,report,job,input,env,packets}){
 const files=fs.readdirSync(input).filter(f=>!f.toLowerCase().endsWith('.xmp')).sort()
 assert(files.length,'No job copies')
 if(action==='audit'){
   const items=files.map(f=>inspectPSD(path.join(input,f)))
   fs.writeFileSync(path.join(job,'structure.json'),JSON.stringify(items,null,2),{flag:'wx'})
   console.log(JSON.stringify(items))
   return
 }
 const dest=path.join(job,mode+'-'+Date.now())
 fs.mkdirSync(dest)
 const result={engine:'After Effects '+report.afterEffects,acrInstalled:report.cameraRaw,photoshopUsed:false,packets:confirmInput(input,files,packets),images:[]}
 console.log('Parallel processing with After Effects. Photoshop will not be used.')
 for(let i=0;i<files.length;i+=3){
   const slice=files.slice(i,i+3)
   const frames=fs.mkdtempSync(path.join(job,'frames-'))
   const paths=slice.map(n=>path.join(input,n).split(path.sep).join('/'))
   const options={...env,CODEX_AE_CONSOLE:report.afterEffectsConsole,CODEX_FRAME_DIR:frames,CODEX_FRAME_INPUTS:paths.join('|')}
   const log=ps(path.join(__dirname,'parallel.ps1'),[],options)
   assert(log.includes('Private After Effects session completed'),'Check the private After Effects session')
   assert.equal(fs.readdirSync(frames).filter(n=>/\.png$/i.test(n)).length,slice.length,'Incomplete frame batch')
   for(let n=0;n<slice.length;n++){
     const item=await writeFrame(path.join(frames,n+'.png'),dest,path.parse(slice[n]).name,action==='test')
     result.images.push(item)
     console.log(item.stem+' '+item.width+' x '+item.height+' verified sRGB JPEG')
   }
 }
 assert.equal(result.images.length,files.length)
 result.output=dest
 fs.writeFileSync(path.join(job,'parallel.json'),JSON.stringify(result,null,2),{flag:'wx'})
 console.log('Verified parallel output '+dest)
}
module.exports=run
module.exports.inspectPSD=inspectPSD
