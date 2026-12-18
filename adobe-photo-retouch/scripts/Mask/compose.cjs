'use strict'
// Composite aligned local patches only. Inputs must be oriented, 8-bit sRGB.
// Each patch uses a same-size grayscale matte or its built-in transparency.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const sharp=require('sharp'),{writePSD}=require('./write.cjs')
async function main(recipe,output){
 assert(recipe&&output,'node compose.cjs job.json NEW_DIR')
 const spec=JSON.parse(fs.readFileSync(recipe,'utf8').replace(/^\uFEFF/,''))
 const loc=f=>path.resolve(path.dirname(recipe),f)
 assert(Array.isArray(spec.layers)&&spec.layers.length)
 const md=await sharp(loc(spec.base)).metadata()
 assert(!md.orientation||md.orientation===1,'Auto-orient a working copy first')
 assert(md.space==='srgb'&&md.depth==='uchar'&&!md.hasAlpha,'Expected RGB 8-bit sRGB, no transparency')
 const {width:W,height:H}=md
 const base=await sharp(loc(spec.base)).withIccProfile('srgb').removeAlpha().raw().toBuffer()
 const merged=Buffer.from(base),layers=[]
 for(const p of spec.layers){
   const {left,top,name}=p
   const part=sharp(loc(p.patch)),meta=await part.metadata()
   assert(!meta.orientation||meta.orientation===1)
   const {width:w,height:h}=meta
   assert(Number.isInteger(left)&&Number.isInteger(top)&&left>=0&&top>=0&&left+w<=W&&top+h<=H&&typeof name==='string'&&name.length)
   assert(meta.hasAlpha||p.mask,'Supply a matte or an RGBA patch')
   const data=await part.withIccProfile('srgb').ensureAlpha().raw().toBuffer()
   assert.equal(data.length,w*h*4)
   let matte
   if(p.mask){
     const mask=sharp(loc(p.mask)),mm=await mask.metadata()
     assert(mm.width===w&&mm.height===h&&!mm.hasAlpha,'Mask must be opaque grayscale at patch size')
     matte=await mask.removeAlpha().greyscale().raw().toBuffer()
   }
   let covered=0
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=y*w+x,j=4*i,k=3*((top+y)*W+left+x)
     if(matte)data[j+3]=Math.round(data[j+3]*matte[i]/255)
     let a=data[j+3]/255
     if(!a)continue
     for(let c=0;c<3;c++)merged[k+c]=Math.round(merged[k+c]+(data[j+c]-merged[k+c])*a)
     covered+=a
   }
   assert(covered>0&&covered<w*h,'Mask is all clear or all opaque. Check the edges.')
   layers.push({name,left,top,width:w,height:h,data})
 }
 assert(!merged.equals(base),'No visible change')
 const im=()=>sharp(merged,{raw:{width:W,height:H,channels:3}}).withIccProfile('srgb')
 const normal=await im().withMetadata({density:md.density||300}).jpeg({quality:97,chromaSubsampling:'4:4:4'}).toBuffer()
 let jpg=normal,encoding='sRGB 4:4:4'
 if(md.format==='jpeg'&&!md.icc&&!md.isProgressive&&md.chromaSubsampling==='4:2:0'&&W%16===0&&H%16===0){
  try{
   const active=new Uint8Array(W*H/256)
   for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=3){
    if(base[k]!==merged[k]||base[k+1]!==merged[k+1]||base[k+2]!==merged[k+2])active[(y>>4)*(W/16)+(x>>4)]=1
   }
   const candidate=await sharp(merged,{raw:{width:W,height:H,channels:3}}).jpeg({quality:95,optimiseCoding:false,progressive:false,chromaSubsampling:'4:2:0'}).toBuffer()
   const local=require('./jpeg.cjs')(fs.readFileSync(loc(spec.base)),candidate,active)
   const decoded=await sharp(local,{failOn:'error'}).raw().toBuffer()
   assert.equal(decoded.length,base.length)
   for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=3){
    if(base[k]===decoded[k]&&base[k+1]===decoded[k+1]&&base[k+2]===decoded[k+2])continue
    let near=false
    for(let j=Math.max(0,y-1)>>4;j<=Math.min(H-1,y+1)>>4;j++)
     for(let i=Math.max(0,x-1)>>4;i<=Math.min(W-1,x+1)>>4;i++)if(active[j*(W/16)+i])near=true
    assert(near,'Pixels changed outside the selected JPEG blocks')
   }
   jpg=local;encoding='original JPEG tables and unchanged blocks, source has no ICC'
  }catch(e){if(spec.requireLocalJpeg)throw e}
 }
 if(spec.requireLocalJpeg&&jpg===normal)throw Error('Cannot preserve source JPEG blocks for this image.')
 const target=path.resolve(output),m=await sharp(normal).metadata()
 assert(m.icc&&m.width===W&&m.height===H)
 fs.mkdirSync(target)
 const file=s=>path.join(target,s)
 await writePSD(file('retouch.psd'),W,H,base,layers,merged,m.icc)
 fs.writeFileSync(file('retouch.jpg'),jpg,{flag:'wx'})
 await im().png().toFile(file('check.png'))
 const proof=Buffer.alloc(26),fd=fs.openSync(file('retouch.psd'),'r')
 try{assert.equal(fs.readSync(fd,proof,0,26,0),26)}finally{fs.closeSync(fd)}
 assert(proof.toString('ascii',0,4)==='8BPS'&&proof.readUInt32BE(18)===W&&proof.readUInt32BE(14)===H)
 console.log(JSON.stringify({output:target,width:W,height:H,layers:layers.length+1,encoding,format:'PSD 8bit RGB, transparency baked into separate layers; JPEG; PNG preview'}))
}
if(require.main===module)main(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
module.exports=main
