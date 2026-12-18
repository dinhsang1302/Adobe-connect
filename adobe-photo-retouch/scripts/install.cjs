'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process')
const name='adobe-photo-retouch'
const src=path.resolve(__dirname,'..')
const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')
const target=path.join(home,'skills',name)
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const previousReleases=new Map([
 ['831594ddc0eb568f24cc5040b1f939907720f6b2ea831f81de1810a164053850','1.0.0'],
 ['a89184815973ef47c5232413a33e1097ced8a06bf23ebedda03f20aa517a1a40','1.1.0'],
 ['e3a0afa97213bf40300f150112a6d8c7fce98d179ec75a953e5da8f5df1d25fa','1.2.0'],
 ['16f0bd4849ed3d8aa8ff24191b1990a370f43339151cea65158fd396c27b218d','1.3.0']
])
function members(dir){
 const info=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'))
 if(info.name!==name||!info.files['SKILL.md']||!info.files['scripts/adobe.cjs']||!info.files['agents/openai.yaml'])throw Error('Unexpected manifest')
 for(const [rel,code] of Object.entries(info.files)){
   if(!rel.split('/').every(p=>/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(p))||!(/^(SKILL\.md|agents\/|references\/|scripts\/)/.test(rel)))throw Error('Bad path in manifest')
   let f=dir
   for(const step of rel.split('/')){
    f=path.join(f,step)
    if(fs.lstatSync(f).isSymbolicLink())throw Error('Unexpected link '+f)
   }
   if(!fs.statSync(f).isFile()||hash(f)!==code)throw Error('Verification failed for '+rel)
 }
 return [...Object.keys(info.files),'manifest.json']
}
function copyVerified(dir,names){
 for(const rel of names){
   const out=path.join(dir,rel)
   fs.mkdirSync(path.dirname(out),{recursive:true})
   fs.copyFileSync(path.join(src,rel),out,fs.constants.COPYFILE_EXCL)
 }
 members(dir)
}
function checkDirectory(dir,parent){
 const stat=fs.lstatSync(dir)
 if(!stat.isDirectory()||stat.isSymbolicLink()||path.dirname(fs.realpathSync.native(dir))!==fs.realpathSync.native(parent)){
   throw Error('Unexpected install location '+dir)
 }
}
function upgrade(names,previousRelease){
 // Update only unmodified, known releases. Keep backups outside skill discovery.
 const version=previousReleases.get(previousRelease)
 const old=members(target)
 function scan(dir){
   for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
     const f=path.join(dir,entry.name),rel=path.relative(target,f).split(path.sep).join('/')
     if(entry.isDirectory()&&!entry.isSymbolicLink()&&old.some(x=>x.startsWith(rel+'/')))scan(f)
     else if(!entry.isFile()||!old.includes(rel))throw Error('Preserved local customization '+rel)
   }
 }
 scan(target)
 const pending=fs.mkdtempSync(path.join(home,'adobe-pending-'))
 copyVerified(pending,names)
 const backupDir=fs.mkdtempSync(path.join(home,'adobe-backup-'+version+'-'))
 const saved=path.join(backupDir,name)
 checkDirectory(backupDir,home)
 checkDirectory(pending,home)
 checkDirectory(path.dirname(target),home)
 checkDirectory(target,path.dirname(target))
 if(hash(path.join(target,'manifest.json'))!==previousRelease)throw Error('Installation changed during upgrade')
 members(target)
 scan(target)
 fs.renameSync(target,saved)
 try{fs.renameSync(pending,target)}catch(err){
   if(!fs.existsSync(target))fs.renameSync(saved,target)
   throw err
 }
 console.log('Upgraded verified '+version+'. Backup: '+saved)
}
function install(){
 if(process.platform!=='win32'||Number(process.versions.node.split('.')[0])<18)throw Error('Requires Windows and Node 18+')
 if(!path.isAbsolute(home))throw Error('Use an absolute CODEX_HOME')
 const args=process.argv.slice(2)
 const skipRules=args.includes('--skip-chat-rules')
 if(skipRules)args.splice(args.indexOf('--skip-chat-rules'),1)
 const mode=args[0]||''
 if(args.length>1||!['','--with-lightroom','--offline','--auto'].includes(mode))throw Error('Expected --auto, --offline or --with-lightroom, optionally --skip-chat-rules')
 const unattended=mode==='--auto'||mode==='--offline'
 const names=members(src)
 const manifest=path.join(target,'manifest.json')
 fs.mkdirSync(path.dirname(target),{recursive:true})
 checkDirectory(path.dirname(target),home)
 if(fs.existsSync(target)){
   checkDirectory(target,path.dirname(target))
   if(!fs.existsSync(manifest)||fs.lstatSync(manifest).isSymbolicLink())throw Error('Unknown skill installation. No files were replaced. '+target)
   if(hash(manifest)!==hash(path.join(src,'manifest.json'))){
     const current=hash(manifest)
     if(unattended&&previousReleases.has(current))upgrade(names,current)
     else throw Error('Existing skill differs. No files were replaced. '+target)
   }
   members(target)
   console.log('Verified current installation.')
 }else{
   const staged=fs.mkdtempSync(path.join(home,'adobe-pending-'))
   copyVerified(staged,names)
   checkDirectory(staged,home)
   checkDirectory(path.dirname(target),home)
   if(fs.existsSync(target))throw Error('Another installation was detected.')
   fs.renameSync(staged,target)
   members(target)
   console.log('Installed and verified '+names.length+' skill files.')
 }
 console.log(target)
 if(skipRules)console.log('Chat rules skipped by request.')
 else try{
   const rules=require('./chat-rules.cjs')(home)
   console.log('Adobe connect chat rules: '+JSON.stringify(rules))
 }catch(e){
   console.error('Skill installed. Could not verify Codex chat rules. '+e.message)
   process.exitCode=1
 }
 if(unattended){
   const p=cp.spawnSync(process.execPath,[path.join(target,'scripts','onboard.cjs'),mode],{windowsHide:true,stdio:'inherit'})
   if(p.error)throw p.error
   if(p.status!==0)throw Error('Skill installed. Check the diagnostics above.')
   return
 }
 const run=(action)=>{const p=cp.spawnSync(process.execPath,[path.join(target,'scripts','adobe.cjs'),action],{windowsHide:true,stdio:'inherit'});if(p.error||p.status!==0)throw Error(action+' failed. The skill files are installed.')}
 if(mode==='--with-lightroom')run('setup-lightroom')
 run('probe')
 console.log('Open a new Codex session to edit photos. If the skill is missing, restart Codex.')
}
try{install()}catch(e){console.error(e.message);process.exitCode=1}
