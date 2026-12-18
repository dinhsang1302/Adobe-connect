'use strict';
// Live diagnostics are read-only. Never launch Lightroom or change the selection.
const {run,parse}=require('../lightroom.cjs');
(async()=>{
  const state=await run(parse(['status']));
  const report={lightroom:state.lightroom,bridge:state.version,paused:state.paused,selected:state.selected};
  if(!state.paused){
    const request=(cmd,...args)=>run(parse([cmd,'--catalog',state.catalog,...args]));
    const selected=await request('selected');
    report.selectionRead=selected.count;
    if(selected.count){
      const uuid=selected.photos[0].uuid;
      const one=await request('inspect','--uuid',uuid);
      if(one.count!==1 || one.photos[0].uuid!==uuid)throw Error('Unexpected photo from inspect');
      report.developSettingsRead=Object.keys(one.photos[0].settings).length;
    }
    report.presetsRead=(await request('presets')).count;
  }
  console.log(JSON.stringify(report,null,2));
})().catch(err=>{console.error(err.message);process.exitCode=1});

