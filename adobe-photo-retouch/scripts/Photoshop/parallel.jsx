(function(){
  if (String($.getenv('CODEX_ACR_PRIVATE'))!='__OWNER__') return;
  if (app.project && (app.project.file || app.project.numItems)) return;
  app.exitAfterLaunchAndEval=true;
  app.beginSuppressDialogs();
  var started=false,phase=1;
  try {
    if (!app.project) app.newProject();
    started=true;
    app.project.workingSpace='sRGB IEC61966-2.1';
    app.project.bitsPerChannel=8;
    if (app.project.workingSpace!='sRGB IEC61966-2.1') throw Error('sRGB unavailable');
    var root=String($.getenv('CODEX_FRAME_DIR')).split(String.fromCharCode(92)).join('/');
    var sources=String($.getenv('CODEX_FRAME_INPUTS')).split('|');
    for (var i=0;i<sources.length;i++) {
      var src=new File(sources[i]),out=new File(root+'/'+i+'.png');
      if (!src.exists || out.exists) throw Error('Check copy and destination');
      var opt=new ImportOptions(src);
      opt.sequence=false;
      opt.importAs=ImportAsType.FOOTAGE;
      phase=2;
      var f=app.project.importFile(opt);
      if (!f || f.footageMissing || !f.width || !f.height) throw Error('Import failed');
      phase=3;
      var c=app.project.items.addComp('Frame'+i,f.width,f.height,1,1,24);
      c.layers.add(f);
      var task=c.saveFrameToPng(0,out);
      if (task && task.wait) task.wait();
      else if (sources.length>1) throw Error('Cannot confirm each queued frame');
      if (task && task.wait) {
        if (!new File(out.fsName).exists) throw Error('Missing output');
        c.remove();
        f.remove();
      }
    }
    phase=0;
  } catch(e){ phase=phase+10; }
  finally {
    if (started && app.project && !app.project.file) app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
    app.endSuppressDialogs(false);
    app.exitCode=phase;
  }
}());
