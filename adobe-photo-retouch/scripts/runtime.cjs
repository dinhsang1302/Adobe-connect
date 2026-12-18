'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto')
const deps=path.join(os.homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies')
const digest=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
function file(p){try{return !!p&&fs.statSync(p).isFile()}catch{return false}}
function find(name,list=[]){
 const onPath=(process.env.PATH||'').split(path.delimiter).filter(p=>p&&path.isAbsolute(p)).map(d=>path.join(d,name))
 return [...list,...onPath].find(f=>f&&path.isAbsolute(f)&&file(f))||null
}
const pwsh=find('pwsh.exe',[process.env.CODEX_PWSH,path.join(deps,'native','powershell','pwsh.exe'),path.join(process.env.ProgramFiles||'','PowerShell','7','pwsh.exe')])
const privateDng=path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'tools','adobe-photo-retouch','dnglab-0.8.0','dnglab.exe')
const bundledDng=file(privateDng)&&digest(privateDng)==='5a0205060b54490e122fa43b4f88f126db81970065035c64e3b86d9e425ebf46'?privateDng:null
const dnglab=find('dnglab.exe',[process.env.CODEX_DNGLAB,bundledDng,path.join(os.homedir(),'.local','bin','dnglab.exe')])
const mod=path.join(deps,'node','node_modules')
if(fs.existsSync(path.join(mod,'sharp','package.json'))){
 process.env.NODE_PATH=[process.env.NODE_PATH,mod].filter(Boolean).join(path.delimiter)
 require('node:module').Module._initPaths()
}
function call(exe,args,env={}){
 if(!exe)throw Error('Required program unavailable. Check probe.')
 const r=cp.spawnSync(exe,args,{encoding:'utf8',windowsHide:true,env:{...process.env,...env},maxBuffer:24*1024*1024})
 if(r.error)throw r.error
 if(r.status!==0)throw Error([r.stdout,r.stderr].filter(Boolean).join('\n').trim()||'Program failed with status '+r.status)
 return r.stdout.trim()
}
function ps(script,args=[],env={}){return call(pwsh,['-NoLogo','-NoProfile','-NonInteractive','-File',script,...args],env)}
const node=(script,args,env)=>call(process.execPath,[script,...args],env)
const pluginFiles=['Info.lua','Startup.lua','Shutdown.lua','Pause.lua','Status.lua','Actions.lua']
const lrDir=path.join(__dirname,'Lightroom'),lrName='CodexLightroom.lrplugin'
const modules=path.join(process.env.APPDATA||'','Adobe','Lightroom','Modules')
function bridge(){
 const root=path.join(modules,lrName)
 if(!process.env.APPDATA||!fs.existsSync(root))return {status:'absent'}
 try{
   for(let f of pluginFiles)if(digest(path.join(root,f))!==digest(path.join(lrDir,lrName,f)))return {status:'different-version'}
   const link=fs.readFileSync(path.join(root,'Link.lua'),'utf8').trim().match(/^return \[==\[(.+)\]==\]$/)
   if(!link||!/^[a-z]:\\/i.test(link[1])||path.basename(link[1])!=='.runtime')return {status:'invalid-link'}
   const dir=link[1]
   if(!['inbox','outbox','archive'].every(n=>fs.statSync(path.join(dir,n)).isDirectory()))return {status:'no-queue'}
   return {status:'linked',dir}
 }catch{return {status:'unavailable'}}
}
function probe(){
 let sharp=null,details={}
 try{sharp=require('sharp').versions.sharp}catch{}
 if(process.platform==='win32'&&pwsh)try{details=JSON.parse(ps(path.join(__dirname,'detect.ps1')))}catch(e){details.probeError=e.message}
 return {platform:process.platform,node:process.version,sharp,pwsh,dnglab,...details,lightroomPlugin:bridge().status,imageGen:'Check the active Codex tools separately'}
}
function setupLightroom(){
 if(!process.env.LOCALAPPDATA||!process.env.APPDATA||!pwsh)throw Error('Lightroom plugin setup requires Windows and PowerShell 7.')
 const existing=bridge()
 if(existing.status==='linked')return 'Existing plugin and local queue match. No files changed.'
 if(existing.status!=='absent')throw Error('Another plugin or previous setup exists. Inspect it before any update.')
 if(!fs.existsSync(modules)){
   if(!probe().lightroom)throw Error('Lightroom Classic not detected. Open it once or check the installation path.')
   fs.mkdirSync(modules,{recursive:true})
 }
 if(!fs.statSync(modules).isDirectory()||fs.lstatSync(modules).isSymbolicLink())throw Error('Check the Lightroom Classic Modules directory.')
 const dir=path.join(process.env.LOCALAPPDATA,'CodexAdobePhoto','Lightroom')
 if(fs.existsSync(dir))throw Error('Existing Lightroom setup files. Inspect before retrying.')
 fs.mkdirSync(path.join(dir,lrName),{recursive:true})
 for(const f of [...pluginFiles.map(n=>path.join(lrName,n)),'lightroom.cjs','install.ps1']){
  fs.copyFileSync(path.join(lrDir,f),path.join(dir,f),fs.constants.COPYFILE_EXCL)
 }
 node(path.join(dir,'lightroom.cjs'),['prepare'],{CODEX_LRC_QUEUE:''})
 const installed=ps(path.join(dir,'install.ps1'))
 if(bridge().status!=='linked')throw Error('Installation could not be verified')
 return installed+'\nLocal queue linked. Check status after Lightroom Classic loads the plugin.'
}
module.exports={probe,bridge,setupLightroom,ps,node,lrDir,digest,file,dnglab}
