(function(){
 var root=new Folder("__WORK__/audit"), previous=app.displayDialogs, d=null, result=[];
 try {
   if(app.documents.length!==0||!root.exists)throw Error("Use a dedicated empty session with audit/ containing copies of layered PSD files.");
   app.displayDialogs=DialogModes.NO;
   var files=root.getFiles();
   for(var j=0;j<files.length;j++){
     if(!(files[j] instanceof File)||!(/\.psd$/i.test(files[j].name)))continue;
     d=app.open(files[j]);
     if(d.layers.length<2)throw Error("Expected multiple layers in "+files[j].name);
     var t=d.layers[0],visible=t.visible;t.visible=!visible;t.visible=visible;
     result.push(files[j].name+" | "+d.width.as("px")+" x "+d.height.as("px")+" | "+d.colorProfileName+" | "+d.layers.length+" layers | "+t.name);
     d.close(SaveOptions.DONOTSAVECHANGES);d=null;$.gc();
   }
   if(!result.length)throw Error("No PSD files in audit/");
   return result.join("\n");
 }catch(e){return "ERROR "+e+" line "+e.line;}
 finally{try{if(d)d.close(SaveOptions.DONOTSAVECHANGES);}finally{app.displayDialogs=previous;}}
}());
