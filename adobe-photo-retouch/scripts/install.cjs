'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process')
const name='adobe-photo-retouch'
const src=path.resolve(__dirname,'..')
const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')
const target=path.join(home,'skills',name)
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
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
function install(){
 if(process.platform!=='win32'||Number(process.versions.node.split('.')[0])<18)throw Error('Requires Windows and Node 18+')
 if(!path.isAbsolute(home))throw Error('Use an absolute CODEX_HOME')
 if(process.argv.slice(2).some(arg=>arg!=='--with-lightroom'))throw Error('Expected optional --with-lightroom')
 const names=members(src)
 const manifest=path.join(target,'manifest.json')
 if(fs.existsSync(target)){
   if(fs.lstatSync(target).isSymbolicLink()||!fs.existsSync(manifest)||hash(manifest)!==hash(path.join(src,'manifest.json')))throw Error('Existing skill differs. No files were replaced. '+target)
   members(target)
   console.log('Verified current installation.')
 }else{
   fs.mkdirSync(path.dirname(target),{recursive:true})
   fs.mkdirSync(target)
   for(const rel of names){
     const out=path.join(target,rel)
     fs.mkdirSync(path.dirname(out),{recursive:true})
     fs.copyFileSync(path.join(src,rel),out,fs.constants.COPYFILE_EXCL)
   }
   members(target)
   console.log('Installed and verified '+names.length+' skill files.')
 }
 console.log(target)
 const run=(action)=>{const p=cp.spawnSync(process.execPath,[path.join(target,'scripts','adobe.cjs'),action],{windowsHide:true,stdio:'inherit'});if(p.error||p.status!==0)throw Error(action+' failed. The skill files are installed.')}
 if(process.argv.includes('--with-lightroom'))run('setup-lightroom')
 run('probe')
 console.log('Open a new Codex session and use $adobe-photo-retouch. If it is missing, restart Codex.')
}
try{install()}catch(e){console.error(e.message);process.exitCode=1}
