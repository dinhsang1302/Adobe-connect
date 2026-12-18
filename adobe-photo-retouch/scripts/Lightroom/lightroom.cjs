'use strict';
// No dependencies or network listeners. Run with Node 18+.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { setTimeout: wait } = require('node:timers/promises');
const box = process.env.CODEX_LRC_QUEUE || path.join(__dirname, '.runtime');
const actions = ['status','selected','presets','inspect','import','adjust','preset','export'];
function prepare() {
  for (const folder of ['inbox','outbox','archive']) fs.mkdirSync(path.join(box,folder),{recursive:true});
  if (box.includes(']==]')) throw new Error('Unsupported runtime directory');
  fs.writeFileSync(path.join(__dirname,'CodexLightroom.lrplugin','Link.lua'),'return [==['+box+']==]\n','utf8');
}
function clean(value) {
  if (typeof value!=='string'||!value.length||/[\x00-\x1f]/.test(value)) throw new Error('Empty or invalid argument');
  return value;
}
function local(file) {
  const p=path.resolve(clean(file));
  if (!/^[a-zA-Z]:\\/.test(p)||/[<>:"|?*]/.test(p.slice(2))) throw Error('Use a local Windows file path');
  return p;
}
function parse(args) {
  const [command,...rest]=args;
  if (!actions.includes(command)) throw Error('Unknown command. Try --help');
  const o={command,paths:[],ids:[],sets:[]};
  const flags={'--catalog':'catalog','--out':'out','--preset':'preset','--find':'find','--format':'format','--quality':'quality'};
  while(rest.length) {
    const k=rest.shift();
    if(k==='--selected'){o.selection=true;continue}
    const v=clean(rest.shift());
    if(k==='--file')o.paths.push(local(v));
    else if(k==='--uuid')o.ids.push(v);
    else if(k==='--set'){
      if(!/^[A-Z][a-zA-Z0-9]*=-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v))throw Error('Use --set Exposure2012=0.25');
      o.sets.push(v);
    }else if(Object.hasOwn(flags,k))o[flags[k]]=v;
    else throw Error('Unknown option '+k);
  }
  if(o.catalog)o.catalog=local(o.catalog);
  if(o.selection&&(o.paths.length||o.ids.length))throw Error('Choose --selected or individual targets');
  if(o.selection&&command==='import')throw Error('Import requires --file');
  if(command==='import'&&(!o.paths.length||o.ids.length))throw Error('Import requires --file');
  if(['inspect','adjust','preset','export'].includes(command)&&!o.paths.length&&!o.ids.length&&!o.selection)throw Error('Supply --file, --uuid or --selected');
  if(command==='adjust'&&!o.sets.length)throw Error('Missing --set');
  if(command==='preset'&&!o.preset)throw Error('Missing --preset UUID');
  if(o.find&&command!=='presets')throw Error('--find only works with presets');
  if((o.out||o.format||o.quality)&&command!=='export')throw Error('Export options require export');
  if(o.sets.length&&command!=='adjust')throw Error('--set requires adjust');
  if(o.preset&&command!=='preset')throw Error('--preset requires preset');
  if(o.format&&!['JPEG','TIFF','PSD'].includes(o.format.toUpperCase()))throw Error('Choose JPEG, TIFF or PSD');
  if(o.quality&&(!Number.isInteger(+o.quality)||+o.quality<1||+o.quality>100))throw Error('JPEG quality must be 1..100');
  if(o.out)o.out=local(o.out);
  return o;
}
async function send(command,fields=[],timeout=25000) {
  const id=randomBytes(16).toString('hex');
  const base=path.join(box,'inbox',id);
  const answer=path.join(box,'outbox',id+'.json');
  const claimed=path.join(box,'archive',id+'.claimed');
  const expires=Math.floor(Date.now()/1000)+Math.min(Math.floor(timeout/1000),100);
  const text=['command='+command,'expires='+expires,...fields].map(clean).join('\n')+'\n';
  if(Buffer.byteLength(text)>524288)throw Error('Request too large');
  fs.writeFileSync(base+'.tmp',text,{flag:'wx'});
  fs.renameSync(base+'.tmp',base+'.job');
  const deadline=Date.now()+timeout;
  while(Date.now()<deadline) {
    if(fs.existsSync(answer)) {
      const msg=JSON.parse(fs.readFileSync(answer,'utf8'));
      if(msg.id!==id)throw Error('Mismatched response');
      if(!msg.ok)throw Error(msg.message);
      return msg.result;
    }
    await wait(125);
  }
  if(fs.existsSync(base+'.job')){
    try{fs.renameSync(base+'.job',path.join(box,'archive',id+'.expired'))}catch(e){if(e.code!=='ENOENT')throw e}
  }
  if(fs.existsSync(claimed))throw Error('Lightroom accepted '+id+'. Check its result in .runtime/outbox before retrying.');
  throw Error('No reply from Lightroom Classic. Check Plug-in Manager and the open catalog.');
}
async function run(o) {
  const s=await send('status',[],12000);
  if(o.catalog&&path.normalize(s.catalog).toLowerCase()!==o.catalog.toLowerCase())throw Error('Active catalog does not match --catalog');
  if(o.command==='status'){const {session,...publicState}=s;return publicState}
  if(s.paused)throw Error('Bridge paused in Lightroom.');
  const bind=['session='+s.session,'catalog='+s.catalog];
  const fields=[...bind];
  if(o.selection){
    const target=await send('selected',bind);
    if(!target.count)throw Error('No photos are selected');
    o.ids=target.photos.map(p=>p.uuid);
  }
  for(const file of o.paths)fields.push('path='+file);
  for(const uuid of o.ids)fields.push('uuid='+uuid);
  fields.push(...o.sets);
  if(o.preset)fields.push('preset='+o.preset);
  if(o.command==='export'){
    const dir=o.out||path.resolve('Lightroom-Export-'+new Date().toISOString().replace(/[.:]/g,'-'));
    if(fs.existsSync(dir))throw Error('The destination exists. Choose a new subfolder.');
    fields.push('output='+dir,'quality='+(o.quality||'96'),'format='+(o.format||'JPEG').toUpperCase());
  }
  const result=await send(o.command,fields,o.command==='export'?Math.max(180000,30000*(o.paths.length+o.ids.length)):90000);
  if(o.find){
    const filter=o.find.toLowerCase();
    result.presets=result.presets.filter(p=>(p.folder+' '+p.name).toLowerCase().includes(filter));
    result.count=result.presets.length;
  }
  return result;
}
const help='node lightroom.cjs status | selected | presets [--find TEXT]\n'+
  'node lightroom.cjs import --file PATH [--file PATH ...]\n'+
  'node lightroom.cjs inspect TARGETS\n'+
  'node lightroom.cjs adjust TARGETS --set Exposure2012=0.25 [--set Shadows2012=15]\n'+
  'node lightroom.cjs preset TARGETS --preset UUID\n'+
  'node lightroom.cjs export TARGETS [--out NEW_FOLDER] [--format JPEG|TIFF|PSD] [--quality 96]\n'+
  'TARGETS = --selected or --file PATH or --uuid ID. Repeat file or uuid for batches. Optional --catalog PATH.';
if(require.main===module)(async()=>{
  const args=process.argv.slice(2);
  if(!args.length||args[0]==='--help')return console.log(help);
  if(args.length===1&&args[0]==='prepare'){prepare();return}
  const result=await run(parse(args));
  console.log(JSON.stringify(result,null,2));
  if(result.complete===false)process.exitCode=2;
})().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={run,parse};

