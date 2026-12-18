'use strict'
const sharp=require('sharp'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
module.exports=async function crop(base,directory,x,y,w,h){
 assert(base&&directory&&h!==undefined,'crop BASE NEW_DIR LEFT TOP WIDTH HEIGHT')
 const input=path.resolve(base),dest=path.resolve(directory)
 const image=sharp(input,{failOn:'error'}),meta=await image.metadata()
 const [left,top,width,height]=[x,y,w,h].map(Number)
 assert(!meta.orientation||meta.orientation===1,'Auto-orient a working copy first')
 assert(meta.space==='srgb'&&meta.depth==='uchar'&&!meta.hasAlpha,'Expected RGB 8-bit sRGB')
 assert([left,top,width,height].every(Number.isSafeInteger)&&left>=0&&top>=0&&width>0&&height>0&&left+width<=meta.width&&top+height<=meta.height,'Crop is outside the original')
 fs.mkdirSync(dest)
 await image.extract({left,top,width,height}).withIccProfile('srgb').png().toFile(path.join(dest,'original.png'))
 const info={base:path.relative(dest,input),layers:[{name:'Retouch',patch:'aligned.png',mask:'mask.png',left,top}]}
 fs.writeFileSync(path.join(dest,'job.json'),JSON.stringify(info,null,2),{flag:'wx'})
 console.log(JSON.stringify({dest,width,height,left,top,sourceWidth:meta.width,sourceHeight:meta.height}))
}
