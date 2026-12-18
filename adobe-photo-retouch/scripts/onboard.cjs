'use strict'
// Local checks use synthetic pixels only. No model, personal images, or catalog edits.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const assert=require('node:assert/strict')
const {probe,bridge,setupLightroom,node}=require('./runtime.cjs')
const cli=path.join(__dirname,'adobe.cjs')
async function sample(dir){
  const sharp=require('sharp')
  const base=path.join(dir,'base.png'),patch=path.join(dir,'patch.png')
  await sharp({create:{width:128,height:96,channels:3,background:'#224466'}}).withIccProfile('srgb').png().toFile(base)
  const pixels=Buffer.alloc(64*48*4)
  for(let y=0;y<48;y++)for(let x=0;x<64;x++){
    const k=(y*64+x)*4
    pixels[k]=211; pixels[k+1]=186; pixels[k+2]=77
    pixels[k+3]=(x>=8&&x<56&&y>=8&&y<40)?255:0
  }
  await sharp(pixels,{raw:{width:64,height:48,channels:4}}).png().toFile(patch)
  const job=path.join(dir,'job.json')
  fs.writeFileSync(job,JSON.stringify({base,layers:[{name:'Mask test',patch,left:32,top:24}]}),{flag:'wx'})
  const dest=path.join(dir,'export')
  const log=JSON.parse(node(cli,['compose',job,dest]))
  assert.equal(log.layers,2)
  const jpg=await sharp(path.join(dest,'retouch.jpg'),{failOn:'error'}).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.equal(jpg.info.width,128); assert.equal(jpg.info.height,96); assert.equal(jpg.info.channels,3)
  const psd=fs.readFileSync(path.join(dest,'retouch.psd'))
  assert.equal(psd.toString('ascii',0,4),'8BPS')
  assert.equal(psd.readUInt32BE(18),128); assert.equal(psd.readUInt32BE(14),96)
  let offset=26
  for(let i=0;i<2;i++)offset+=4+psd.readUInt32BE(offset)
  assert.equal(psd.readInt16BE(offset+8),2)
  const composite=offset+4+psd.readUInt32BE(offset)
  assert.equal(psd.readUInt16BE(composite),0)
  assert.equal(psd.length,composite+2+128*96*3)
  for(const [x,y,rgb] of [[2,2,[34,68,102]],[34,26,[34,68,102]],[64,48,[211,186,77]]]){
    const i=y*128+x
    for(let c=0;c<3;c++){
      assert(Math.abs(jpg.data[3*i+c]-rgb[c])<=5,'JPEG test pixel failed')
      assert(Math.abs(psd[composite+2+c*128*96+i]-rgb[c])<=1,'PSD test pixel failed')
    }
  }
  return 'verified JPG and two-layer PSD, inside and outside mask'
}
async function run(){
  const mode=process.argv[2]
  assert(['--auto','--offline'].includes(mode))
  const live=mode==='--auto'
  const state=probe()
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'adobe-connect-'))
  const report={
    version:require('../manifest.json').version,mode,folder:dir,
    node:state.node,sharp:state.sharp,powershell:state.powershell||null,
    photoshop:state.photoshop||null,com:!!state.comRegistered,photoshopProcesses:state.running,
    cameraRaw:state.cameraRaw||null,rawTest:'not run, requires an authorized RAW sample',
    afterEffects:state.afterEffects||null,afterEffectsProcesses:state.afterEffectsRunning,
    parallelTest:'not run',dnglab:!!state.dnglab,
    lightroom:state.lightroom||null,plugin:state.lightroomPlugin,
    imageGen:'Check the active Codex tool list. No generation requested.',errors:[]
  }
  function issue(name,e){report.errors.push(name+' - '+e.message)}
  try{
    const routing=JSON.parse(node(cli,['route','review','retouch','--models','gpt-6.1-terra,gpt-6.2-sol']))
    assert.equal(routing.coordinator,'current')
    assert.deepEqual(routing.plan.map(step=>step.model),['gpt-6.1-terra','gpt-6.2-sol'])
    report.routing='local rules verified with sample models, no agents started'
  }catch(e){report.routing='failed';issue('route',e)}
  if(state.probeError)issue('probe',new Error(state.probeError))
  if(state.sharp){
    try{report.composite=await sample(dir)}
    catch(e){report.composite='failed';issue('composite',e)}
  }else{
    report.composite='sharp unavailable'
    issue('composite',new Error('Use a Node runtime with sharp. Check the bundled Codex runtime first.'))
  }
  if(!live)report.photoshopTest='offline mode'
  else if(state.running>0){
    report.photoshopTest='existing session preserved'
    if(state.afterEffectsConsole&&state.afterEffectsRunning===0&&state.sharp){
      try{
        const log=node(cli,['test','--parallel','--out',path.join(dir,'Parallel')])
        fs.writeFileSync(path.join(dir,'parallel.log'),log,{flag:'wx'})
        assert(log.includes('Verified parallel output '),'Missing parallel output')
        report.parallelTest='verified After Effects chart, JPEG and local PSD structure'
      }catch(e){report.parallelTest='failed';issue('After Effects',e)}
    }else report.parallelTest='After Effects unavailable, busy or sharp missing'
  }
  else if(!state.sharp||!state.comRegistered||!state.selected||state.running!==0)report.photoshopTest='prerequisites missing'
  else try{
    const log=node(cli,['test','--out',path.join(dir,'Photoshop')])
    fs.writeFileSync(path.join(dir,'photoshop.log'),log,{flag:'wx'})
    assert(log.includes('PSD reopened with ')&&log.includes('Verified output '),'Incomplete Photoshop check')
    report.photoshopTest='verified background Photoshop, JPEG and PSD reopen'
  }catch(e){report.photoshopTest='failed';issue('Photoshop',e)}
  if(live&&state.lightroom&&state.lightroomPlugin==='absent'){
    if(Number.parseInt(state.lightroom,10)>=12){
      try{setupLightroom();report.plugin=bridge().status}
      catch(e){report.plugin=bridge().status;issue('Lightroom setup',e)}
    }else report.plugin='check Lightroom Classic version (requires 12+)'
  }
  if(!live)report.catalog='offline mode'
  else if(report.plugin!=='linked')report.catalog='plugin not linked'
  else if(!state.lightroomRunning)report.catalog='Lightroom closed, status not tested'
  else try{
    const reply=JSON.parse(node(cli,['lr','status']))
    report.catalog=reply.paused?'status received, plugin paused':'status received'
  }catch(e){report.catalog='no status received';issue('Lightroom status',e)}
  fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(report,null,2),{flag:'wx'})
  console.log(JSON.stringify(report,null,2))
  if(report.errors.length)process.exitCode=2
}
run().catch(err=>{console.error(err.message);process.exitCode=1})
