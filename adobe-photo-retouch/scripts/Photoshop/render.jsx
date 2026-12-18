// Processing is restricted to local test copies placed under input/.
(function(){
 var mode="__MODE__", root="__WORK__", src=new Folder(root+"/input"), old=app.displayDialogs;
 var result=[], d=null, preview=null, report=[], seen={}, files=[];
 function saveJPG(doc,path) {
  var f=new File(path), o=new JPEGSaveOptions();
  if(f.exists)throw Error("Output exists");
  o.quality=12; o.embedColorProfile=true; o.formatOptions=FormatOptions.STANDARDBASELINE;
  doc.saveAs(f,o,true,Extension.LOWERCASE);
  if(!f.exists||f.length<32)throw Error("JPEG missing");
 }
 function closeJob(){if(d){d.close(SaveOptions.DONOTSAVECHANGES);d=null;} }
 try {
  if(app.documents.length!==0)throw Error("Expected an empty dedicated session");
  if(mode!=="Render"&&mode!=="Test")throw Error("Expected Test or Render");
  if(!src.exists)throw Error("Create input and place test copies there");
  var all=src.getFiles();
  for(var i=0;i<all.length;i++)if(all[i] instanceof File&&/\.(jpg|jpeg|png|tif|tiff|dng|arw|nef|cr2|cr3|raf|orf|rw2)$/i.test(all[i].name)){
    var name=all[i].name.replace(/\.[^.]+$/,""), key="_"+name.toLowerCase();
    if(seen[key])throw Error("Duplicated stem "+name);
    seen[key]=true;files.push(all[i]);
  }
  if(files.length===0 || (mode==="Test"&&files.length!==1))throw Error("Test needs one copy. Render needs at least one copy.");
  var folder=new Folder(root+"/"+mode+"-"+new Date().getTime());
  if(folder.exists||!folder.create())throw Error("Cannot create fresh destination");
  result.push("Output "+folder.fsName);
  app.displayDialogs=DialogModes.NO;
  for(var j=0;j<files.length;j++){
    var f=files[j], stem=folder.fsName+"/"+decodeURI(f.name).replace(/\.[^.]+$/,"");
    d=app.open(f);
    if(!d)throw Error("Open failed for "+f.name);
    var w=d.width.as("px"),h=d.height.as("px"),profile=d.colorProfileName,depth=d.bitsPerChannel;
    if(!w||!h||d.mode!==DocumentMode.RGB)throw Error("Check dimensions and RGB mode");
    if(/\.(dng|arw|nef|cr2|cr3|raf|orf|rw2)$/i.test(f.name)){
      var meta=new File(stem+".readback.xml");
      meta.encoding="UTF8";
      if(meta.exists||!meta.open("w"))throw Error("Cannot write XMP readback");
      try{meta.write(d.xmpMetadata.rawData);}finally{meta.close();}
    }
    if(d.colorProfileName!=="sRGB IEC61966-2.1")d.convertProfile("sRGB IEC61966-2.1",Intent.RELATIVECOLORIMETRIC,true,true);
    if(d.bitsPerChannel!==BitsPerChannelType.EIGHT)d.bitsPerChannel=BitsPerChannelType.EIGHT;
    if(mode==="Test"){
     saveJPG(d,stem+"-before.jpg");
     var l=d.activeLayer.duplicate();
     d.activeLayer=l;l.name="TEST +8 brightness";l.adjustBrightnessContrast(8,0);
     var psd=new File(stem+"-test.psd"), ps=new PhotoshopSaveOptions();
     ps.layers=true; ps.embedColorProfile=true;
     if(psd.exists)throw Error("PSD exists");
     d.saveAs(psd,ps,true,Extension.LOWERCASE);
     closeJob();d=app.open(psd);
     if(d.layers.length<2||d.width.as("px")!==w||d.height.as("px")!==h||d.layers[0].name!=="TEST +8 brightness")throw Error("PSD layer check failed");
     d.layers[0].visible=false;d.layers[0].visible=true;
     result.push("PSD reopened with "+d.layers.length+" layers");
    }
    saveJPG(d,stem+(mode==="Test"?"-after.jpg":".jpg"));
    closeJob();
    d=app.open(new File(stem+(mode==="Test"?"-after.jpg":".jpg")));
    if(d.width.as("px")!==w||d.height.as("px")!==h||!(/sRGB/i.test(d.colorProfileName)))throw Error("JPEG dimensions/profile mismatch");
    closeJob();
    result.push(f.name+" | "+w+" x "+h+" | input "+depth+" "+profile+" | output sRGB 8-bit");
    $.gc();
  }
  return result.join("\n");
 }catch(e){return "ERROR "+e+" line "+e.line+" "+result.join(" ");}
 finally{try{closeJob();}finally{app.displayDialogs=old;}}
}());
