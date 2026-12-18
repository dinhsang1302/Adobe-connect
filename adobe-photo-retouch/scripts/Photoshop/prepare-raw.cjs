'use strict'
// For DNGs freshly converted by dnglab 0.8.0, not arbitrary DNG/TIFF files.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process')
function embed(raw,xml){
  assert(raw.readUInt32LE(0)===0x002a4949,'Unexpected DNG byte order or header')
  const offset=raw.readUInt32LE(4),n=raw.readUInt16LE(offset)
  assert(offset>7&&n<65535&&raw.length===offset+2+n*12+4&&raw.readUInt32LE(raw.length-4)===0,'Unsupported IFD layout')
  const fields=Array.from({length:n},(_,i)=>raw.subarray(offset+2+12*i,offset+14+12*i))
  assert(!fields.some(b=>b.readUInt16LE(0)===700),'XMP already present')
  assert(xml.includes('http://ns.adobe.com/camera-raw-settings/1.0/') && xml.includes('crs:') && !/<!DOCTYPE|<!ENTITY/i.test(xml),'Expected a trusted ACR XMP packet')
  const data=Buffer.from(xml,'utf8'),entry=Buffer.alloc(12)
  entry.writeUInt16LE(700,0);entry.writeUInt16LE(1,2);entry.writeUInt32LE(data.length,4);entry.writeUInt32LE(raw.length+12,8)
  fields.push(entry);fields.sort((a,b)=>a.readUInt16LE(0)-b.readUInt16LE(0))
  const count=Buffer.alloc(2);count.writeUInt16LE(fields.length)
  return Buffer.concat([raw.subarray(0,offset),count,...fields,raw.subarray(-4),data,Buffer.alloc(data.length%2)])
}
function main(){
 const [converter,source,recipe]=process.argv.slice(2)
 assert(converter&&source,'node prepare-raw.cjs path-to-dnglab.exe raw-copy.ARW [recipe.xmp]')
 const exe=fs.realpathSync(converter),f=fs.realpathSync(source)
 assert(path.basename(exe).toLowerCase()==='dnglab.exe'&&fs.statSync(exe).isFile())
 assert(/\.arw$/i.test(f)&&fs.statSync(f).isFile(),'Expected an ARW copy')
 const root=fs.realpathSync(process.env.CODEX_ADOBE_JOB),work=fs.mkdtempSync(path.join(root,'raw-')),dir=path.join(root,'input')
 fs.mkdirSync(dir,{recursive:true})
 const temporary=path.join(work,'converted.dng'),out=path.join(dir,path.basename(f,path.extname(f))+'.dng')
 assert(!fs.existsSync(out),'DNG destination exists')
 cp.execFileSync(exe,['convert','--dng-preview','false','--dng-thumbnail','false','--embed-raw','false',f,temporary],{windowsHide:true,stdio:'pipe'})
 if(recipe)fs.writeFileSync(out,embed(fs.readFileSync(temporary),fs.readFileSync(recipe,'utf8')),{flag:'wx'})
 else fs.copyFileSync(temporary,out,fs.constants.COPYFILE_EXCL)
 console.log(out)
}
module.exports={embed}
if(require.main===module)main()
