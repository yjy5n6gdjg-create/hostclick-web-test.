"use strict";
let cloudDirty=false,cloudApplying=false,cloudWorking=false;
const cloudTr=(it,en)=>window.HC_LANG==="en"?en:it;
let cloudState=HC.initial.cloud||{};
for(const event of ["input","change"])document.addEventListener(event,e=>{if(e.target?.closest?.("form")&&!e.target?.closest?.("dialog"))cloudDirty=true;},true);
function cloudDate(v){return Number.isFinite(v)&&v>0?new Date(v).toLocaleString(window.HC_LANG==="en"?"en-GB":"it-IT"):cloudTr("Mai","Never");}
function cloudCardContents(){
 return `<div class="row cloud-actions">${button(cloudTr("Storico locale e ripristino","Local history and restore"),"cloudHistory","small")}</div>
 `;
}
function cloudCard(){return `<div class="backup-part" id="cloudCard">${cloudCardContents()}</div>`;}
window.HCCloudChanged=s=>{if(s&&typeof s==="object")cloudState=s;const card=document.getElementById("cloudCard");if(card)card.innerHTML=cloudCardContents();};
function showCloudHistory(entries){
 const items=entries.map(e=>`<article class="cloud-history-item"><div><b>${esc(cloudDate(e.date))}</b><p class="smalltext muted">${e.safety?cloudTr("Copia prima del ripristino","Safety copy"):cloudTr("Dispositivo","Device")}</p><p class="smalltext">${Number(e.bookings)||0} ${cloudTr("prenotazioni","bookings")} · ${Number(e.receipts)||0} ${cloudTr("ricevute","receipts")} · ${Number(e.expenses)||0} ${cloudTr("spese","expenses")}</p></div>${button(cloudTr("Ripristina","Restore"),"cloudRestore","small",`data-id="${esc(e.id)}"`)}</article>`).join("");
 openModal(cloudTr("Storico backup","Backup history"),items||`<p class="notice">${cloudTr("Nessuna copia precedente disponibile.","No previous copies available.")}</p>`);
}
async function cloudAction(action,target){
 if(cloudWorking||saving)return;
 cloudWorking=true;
 try{
  switch(action){
   case "cloudHistory": showCloudHistory(await HC.call("cloudHistory"));break;
   case "cloudRestore":{
    if(cloudDirty){notify(cloudTr("Salva prima le modifiche aperte.","Save open changes first."));break;}
    if(!confirm(cloudTr("Ripristinare questa copia? L’archivio attuale verrà conservato prima della sostituzione.","Restore this copy? The current archive will be preserved before replacement.")))break;
    const raw=await HC.call("cloudReadSnapshot",{id:target.dataset.id});
    const next=C.migrate(JSON.parse(raw));C.checkState(next);
    if(await persist(next,"restore")){closeModal();render();notify(cloudTr("Backup ripristinato","Backup restored"));}
    break;
   }
  }
 }catch(e){notify(e.message||cloudTr("Operazione non riuscita","Operation failed"));}
 finally{cloudWorking=false;try{window.HCCloudChanged(await HC.call("cloudStatus"));}catch{}}
}
