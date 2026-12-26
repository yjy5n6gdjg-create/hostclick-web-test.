"use strict";
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(console.error);
function webWarning(){
 return '<section class="card"><strong>'+guestT("Collaudo privato","Private test")+'</strong><p>'+privacyText()+'</p></section>'
}
window.HCReady=(async()=>{
 const path=new URL(".",location.href).pathname;
 // Keep the original IndexedDB archive and its history untouched.
 function legacy(){
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open("hostclick-web-archive-v1:"+path);
   open.onupgradeneeded=()=>{open.transaction.abort();resolve(null)};
   open.onerror=open.onblocked=()=>reject(Error("IndexedDB"));
   open.onsuccess=()=>{
    const db=open.result;
    try{
     const read=db.transaction("data").objectStore("data").get("archive");
     read.onerror=()=>reject(read.error);
     read.onsuccess=()=>resolve(read.result);
    }catch(error){reject(error)}finally{db.close()}
   };
  });
 }
 const scope=path==="/"?"":path+":";
 const key=scope+"hostclick.local.v12",prefs=scope+"hostclick.options";
 if(localStorage.getItem(key)===null){
  const old=await legacy();
  if(old?.state!=null && localStorage.getItem(key)===null){
   const data=JSON.parse(old.state);
   if(!Array.isArray(data.bookings)||!Array.isArray(data.properties))throw Error("Archivio non valido");
   const {language,tutorialSeen,fiscalNoticeVersion,lastExport}=old;
   localStorage.setItem(prefs,JSON.stringify({language,tutorialSeen,fiscalNoticeVersion}));
   if(lastExport)localStorage.setItem(scope+"hostclick.lastBackup",String(lastExport));
   localStorage.setItem(key,old.state);
  }
 }
 let opts={},initial={web:true,state:null};
 try{
  opts=JSON.parse(localStorage.getItem(prefs)||"{}");
  initial.state=localStorage.getItem(key);
  initial.safety31=!!localStorage.getItem(key+".beforeImport");
  initial.manual29=Number(localStorage.getItem(scope+"hostclick.lastBackup"));
  Object.assign(initial,opts)
 }catch{initial.storageError=true}
 const bytes=data=>Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 async function output(file,share=false){
  if(share&&navigator.canShare?.({files:[file]}))return navigator.share({files:[file]});
  if(window.showSaveFilePicker){
   const handle=await showSaveFilePicker({suggestedName:file.name});
   const stream=await handle.createWritable();
   await stream.write(file);await stream.close();
   if((await handle.getFile()).size!==file.size)throw Error(guestT("File incompleto","Incomplete file"));
   if(file.type==="application/json"){
    if(await (await handle.getFile()).text()!==await file.text())throw Error(guestT("Backup non verificato","Backup not verified"));
    initial.manual29=Date.now();localStorage.setItem(scope+"hostclick.lastBackup",String(initial.manual29))
   }
   return true
  }
  const link=document.createElement("a");
  link.download=file.name;link.href=URL.createObjectURL(file);link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  notify(guestT("Controlla il file nei download. Salvataggio non verificabile.","Check Downloads. Saving cannot be verified."));
  return false
 }
 async function call(action,a={}){
  switch(action){
   case "saveState":
    LM.checkState(JSON.parse(a.state));
    if(localStorage.getItem(key)!==initial.state)throw Error(guestT("Archivio cambiato in un’altra scheda. Ricarica.","Archive changed in another tab. Reload."));
    if(["restore","import"].includes(a.operation)&&initial.state!==null){
     localStorage.setItem(key+".beforeImport",initial.state);
     initial.safety31=true;
    }
    localStorage.setItem(key,a.state);initial.state=a.state;return true;
   case "setLanguage":opts.language=a.language;break;
   case "acceptFiscalNotice":opts.fiscalNoticeVersion=a.version;opts.acceptedAt=Date.now();break;
   case "tutorialSeen":opts.tutorialSeen=true;break;
   case "folderOpen":{
    const data=bytes(JSON.parse(a.data).hostclickAES28);
    const secret=await crypto.subtle.importKey("raw",bytes(a.key),"AES-GCM",false,["decrypt"]);
    return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:data.slice(0,12)},secret,data.slice(12)))
   }
   case "safety31":{
    const previous=localStorage.getItem(key+".beforeImport");
    if(!previous)throw Error("No safety copy");
    return output(new File([previous],"HostClick_pre_import.json",{type:"application/json"}));
   }
   case "plainBackup":return output(new File([a.state],"HostClick_"+Date.now()+".json",{type:"application/json"}));
   case "csv":return output(new File([a.text],a.filename,{type:"text/csv"}));
   case "pdf":return output(new File([bytes(a.base64)],a.filename,{type:"application/pdf"}),a.share);
   case "copyText":
    try{return await navigator.clipboard.writeText(a.text)}catch{
     const box=document.createElement("textarea");box.value=a.text;(document.querySelector("dialog[open]")||document.body).append(box);box.select();
     try{if(!document.execCommand("copy"))throw Error(guestT("Copia non consentita","Copy denied"))}finally{box.remove()}
     return true
    }
   case "pickContact":{
    if(!navigator.contacts)throw Error(guestT("Rubrica non disponibile in questo browser","Contact picker unavailable"));
    const [c]=await navigator.contacts.select(["name","tel","email"],{multiple:false});
    return c&&{name:c.name[0],phone:c.tel[0],email:c.email[0]}
   }
   case "printHTML":document.querySelector("#printArea").innerHTML=a.html;window.print();return;
   default:throw Error(guestT("Funzione non disponibile nel browser","Unavailable in this browser"))
  }
  localStorage.setItem(prefs,JSON.stringify(opts));
  if(action==="setLanguage")location.reload();
  return true
 }
 return {initial,call}
})();
