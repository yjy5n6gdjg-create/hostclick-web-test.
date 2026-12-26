/* HostClick 1.1.2 Build 27 — browser adapter. No cloud or store connection. */
"use strict";
window.HCReady=(async()=>{
 const DAY=86400000, DB="hostclick-web-archive-v1:"+new URL(".",location.href).pathname, KEY="archive";
 const blank=()=>({state:null,history:[],rev:0,createdAt:Date.now(),lastExport:0,snoozeUntil:0,language:"it",tutorialSeen:false,fiscalNoticeVersion:0});
 let db, record=blank(), fault=false;
 function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("data");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Chiudi le altre schede di HostClick."))})}
 function read(){return new Promise((resolve,reject)=>{const tx=db.transaction("data"),r=tx.objectStore("data").get(KEY);r.onsuccess=()=>resolve(r.result||blank());r.onerror=()=>reject(r.error)})}
 try{db=await openDB();record=await read();}catch(e){fault=true;console.error("HostClick storage",e)}
 const initial={web:true,webTest:true,appleStore:false,state:record.state,storageError:fault,language:record.language,tutorialSeen:record.tutorialSeen,fiscalNoticeVersion:record.fiscalNoticeVersion,lockEnabled:false,archiveCount:1,archiveIndex:0,archiveEpoch:record.rev,lastExport:record.lastExport,remindBackup:Date.now()-(record.lastExport||record.createdAt)>=7*DAY&&Date.now()>record.snoozeUntil,cloud:{savedAt:record.savedAt||0,web:true}};
 const t=(it,en)=>initial.language==="en"?en:it;
 function write(change){return new Promise((resolve,reject)=>{
  if(!db)return reject(Error(t("Archivio del browser non disponibile","Browser storage unavailable")));
  const tx=db.transaction("data","readwrite"),store=tx.objectStore("data"),r=store.get(KEY);let next,err;
  r.onsuccess=()=>{try{const current=r.result||blank();next=change(current);store.put(next,KEY)}catch(e){err=e;tx.abort()}};
  tx.oncomplete=()=>{record=next;resolve(next)};tx.onabort=tx.onerror=()=>reject(err||tx.error||Error(t("Salvataggio non riuscito","Save failed")));
 })}
 const size=s=>new Blob([s]).size;
 function fileName(s,fallback){return String(s||fallback).replace(/[\\/:*?"<>|\x00-\x1F]/g,"_")}
 function download(file){const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 async function exportFile(file,share=false){
  if(share&&navigator.canShare?.({files:[file]})&&navigator.share){
   await navigator.share({files:[file],title:file.name});return;
  }
  download(file);
 }
 async function copy(text){if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return}throw Error(t("Copia non supportata da questo browser","Clipboard unavailable"))}
 function notifyWeb(msg){if(typeof notify==="function")notify(msg)}
 function showPrint(html){const area=document.getElementById("printArea");if(!area)return;const parsed=new DOMParser().parseFromString(html,"text/html");area.replaceChildren(...Array.from(parsed.body.childNodes));window.print();area.replaceChildren()}
 async function call(action,args={}){
  switch(action){
   case "saveState":{
    const next=window.LM.migrate(JSON.parse(args.state));window.LM.checkState(next);
    const raw=JSON.stringify(next),restore=String(args.operation)==="restore",safety=restore||args.operation==="import";
    if(size(raw)>32*1024*1024)throw Error(t("Archivio troppo grande (32 MB)","Archive too large (32 MB)"));
    if(initial.storageError&&!restore)throw Error(t("Ripristina prima un archivio valido","Restore an archive first"));
    await write(current=>{
     if(current.rev!==initial.archiveEpoch)throw Error(t("Archivio modificato in un’altra scheda. Ricarica la pagina prima di salvare.","Archive changed in another tab. Reload before saving."));
     if(current.state===raw)return current;
     let history=current.history||[];
     if(current.state!==null)history=[{id:crypto.randomUUID(),date:Date.now(),raw:current.state,safety},...history].slice(0,10);
     while(history.length&&size(raw)+history.reduce((s,x)=>s+size(x.raw),0)>20*1024*1024){if(safety&&current.state&&history.length===1)throw Error(t("Esporta una copia prima del ripristino","Export a safety copy first"));history.pop()}
     return {...current,state:raw,history,rev:current.rev+1,savedAt:Date.now(),createdAt:current.state?current.createdAt:Date.now()}
    });
    initial.state=record.state;initial.archiveEpoch=record.rev;initial.storageError=false;initial.cloud.savedAt=record.savedAt;
    navigator.storage?.persist?.().catch(()=>{});return true;
   }
   case "tutorialSeen":await write(c=>({...c,tutorialSeen:true}));initial.tutorialSeen=true;return true;
   case "backupReminder":await write(c=>({...c,snoozeUntil:Date.now()+DAY}));initial.remindBackup=false;return true;
   case "acceptFiscalNotice":if(args.version!==6||!args.privacyRead||!args.termsRead)throw Error("Invalid acceptance");await write(c=>({...c,fiscalNoticeVersion:6}));initial.fiscalNoticeVersion=6;return true;
   case "setLanguage":if(!["it","en"].includes(args.language))throw Error("Invalid language");await write(c=>({...c,language:args.language}));location.reload();return true;
   case "cloudStatus":return {web:true,savedAt:record.savedAt||0};
   case "cloudHistory":return (record.history||[]).map(h=>{const s=JSON.parse(h.raw);return {id:h.id,date:h.date,safety:h.safety,properties:s.properties.length,bookings:s.bookings.length,receipts:s.receipts.length,expenses:s.expenses.length}});
   case "cloudReadSnapshot":{const entry=(record.history||[]).find(h=>h.id===args.id);if(!entry)throw Error(t("Copia non trovata","Backup not found"));return entry.raw}
   case "plainBackup":case "encryptedBackup":{
    const name="HostClick_backup_"+new Date().toISOString().replaceAll(":","-").slice(0,19)+".json";
    const file=new File([args.state],name,{type:"application/json"});
    await exportFile(file,true);
    await write(c=>({...c,lastExport:Date.now(),snoozeUntil:0}));initial.lastExport=record.lastExport;initial.remindBackup=false;
    const label=document.getElementById("webBackupDate");if(label)label.textContent=new Date(record.lastExport).toLocaleString(initial.language==="en"?"en-GB":"it-IT");
    notifyWeb(t("Esportazione avviata. Verifica che il file sia stato salvato nel tuo cloud o nei Download.","Export started. Verify the file was saved to your cloud or Downloads."));return true
   }
   case "csv":await exportFile(new File([args.text],fileName(args.filename,"HostClick.csv"),{type:"text/csv;charset=utf-8"}));return true;
   case "pdf":{const bytes=Uint8Array.from(atob(args.base64),c=>c.charCodeAt(0));await exportFile(new File([bytes],fileName(args.filename,"HostClick.pdf"),{type:"application/pdf"}),!!args.share);return true}
   case "printHTML":showPrint(args.html);return true;
   case "copyText":await copy(args.text);return true;
   case "shareText":if(navigator.share){await navigator.share({text:args.text});return true}await copy(args.text);notifyWeb(t("Testo copiato. Incollalo nell’app desiderata.","Text copied. Paste into the desired app."));return true;
   case "whatsapp":window.open("https://wa.me/?text="+encodeURIComponent(args.text),"_blank","noopener,noreferrer");return true;
   case "email":location.href="mailto:?subject="+encodeURIComponent(args.subject||"")+"&body="+encodeURIComponent(args.text||"");return true;
   default:throw Error(t("Funzione nativa non disponibile nella versione web","Native feature unavailable in the web version"));
  }
 }
 window.HC={initial,call};return window.HC;
})();
