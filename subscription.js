"use strict";
window.HCPlans={
 catalog:{trialDays:14,month:699,year:4999},
 prices:()=>({month:699,year:4999}),
 count:s=>s.properties.reduce((n,p)=>n+p.units.length,0)
};
const pl=(it,en)=>it;
const offlineWindow=7*24*3600000;
let license={end:HC.initial.end||0,verifiedAt:HC.initial.verifiedAt||0};
function entitled(){
 if(HC.initial.web)return true;
 const now=Date.now();
 return license.end>now&&Number.isFinite(license.verifiedAt)&&license.verifiedAt<=now+300000&&now<license.verifiedAt+offlineWindow
}
let planDetail="",licenseRequest=0;
let products29=[];
function catalogText(p){
 if(!p)return "";
 let d=p.duration,u=p.unit;
 if(u==="week"){d*=7;u="day"}
 const units={day:["giorno","giorni","day","days"],month:["mese","mesi","month","months"],year:["anno","anni","year","years"]};
 const unit=units[u]?.[(window.HC_LANG==="en"?2:0)+(d===1?0:1)];
 return " · "+esc(p.price)+(d>0&&unit?" · "+d+" "+unit+guestT(" gratis"," free"):"")
}
function subscriptionCard(){
 if(HC.initial.web)return webWarning();
 const m=products29.find(p=>p.cycle==="month"),y=products29.find(p=>p.cycle==="year");
 let saving="";
 if(m?.amount>0&&y?.amount>0&&m.currency===y.currency&&y.amount<m.amount*12){
  const money=new Intl.NumberFormat(window.HC_LANG,{style:"currency",currency:y.currency});
  saving=guestT("Risparmi ","Save ")+Math.round(100*(1-y.amount/(12*m.amount)))+"% · "+money.format(y.amount/12)+guestT(" al mese"," per month")
 }
 return `<section class="card"><h2>All Inclusive</h2>
 <p class="plan-state">${entitled()?guestT("Attivo","Active"):guestT("Sola lettura","Read only")}</p>
 <p class="plan-detail">${esc(planDetail)}</p>
 <p>${guestT("Strutture e camere illimitate. Nessuna commissione o supplemento.","Unlimited properties and rooms. No commissions or surcharges.")}</p>
 <p>${guestT("Rinnovo automatico salvo disdetta nello store. Verifica le condizioni prima di confermare.","Renews automatically until cancelled in the store. Review terms before confirming.")}</p>
 ${button(guestT("Mensile","Monthly")+catalogText(m),"monthly","primary",m?"":"disabled")}
 ${button(guestT("Annuale","Annual")+catalogText(y),"annual","primary",y?"":"disabled")}
 <p>${esc(saving)}</p>
 ${button(guestT("Ripristina acquisti","Restore purchases"),"restorePlan")}
 ${button("Privacy","nativePrivacy","small")}${button(guestT("Termini","Terms"),"nativeTerms","small")}
 </section>`
}
async function loadCatalog29(){
 try{
  const rows=await (HC.initial.appleStore?HC.call("storeKitCatalog"):play("catalog"));
  if(!Array.isArray(rows))return;
  products29=rows;
  const card=document.querySelector?.(".plan-state")?.closest("section");
  if(card)card.outerHTML=subscriptionCard()
 }catch(e){planMessage(guestT("Catalogo non disponibile. Riprova online.","Catalog unavailable. Retry online."))}
}
function planBanner(){return ""}
function openPlan(){openModal("All Inclusive",subscriptionCard())}
function checkPlanSave(next,operation){
 if(operation==="restore"||entitled())return true;
 notify(planDetail||"Attiva All Inclusive nelle impostazioni");return false
}
let storeBusy=false,waitingPlay,playSequence=0;
window.playResult=(request,value)=>{
 if(waitingPlay?.request===request)waitingPlay.finish(value)
};
function play(cycle){
 if(waitingPlay)throw Error("Verifica Google Play in corso. Riprova tra poco.");
 return new Promise((resolve,reject)=>{
  const request=++playSequence;
  const finish=value=>{
   if(waitingPlay?.request!==request)return;
   clearTimeout(timer);const done=waitingPlay.done;waitingPlay=null;done();
   if(cycle==="catalog"&&value?.startsWith("catalog:")){
    try{return resolve(JSON.parse(value.slice(8)))}catch(e){return reject(e)}
   }
   const match=/^valid:(\d+):([A-Za-z_]+)$/.exec(value);
   if(!match)return reject(Error(value||"Google Play non raggiungibile."));
   resolve({end:Number(match[1]),trial:["TRIAL","SANDBOX_TRIAL"].includes(match[2]),kind:match[2]})
  };
  let done;const settled=new Promise(resolveDone=>{done=resolveDone});
  waitingPlay={request,finish,cycle,settled,done};
  const timer=setTimeout(()=>finish("Tempo scaduto. Verifica gli acquisti prima di riprovare."),cycle==="status"?30000:180000);
  HC.call("play",{cycle,request}).catch(()=>finish("Servizio Google Play non disponibile."))
 })
}
async function storeAccess(cycle){
 if(!HC.initial.appleStore)return play(cycle);
 const productID="app.hostclick.manager.allinclusive."+(cycle==="monthly"?"month":"year");
 const info=await HC.call(cycle==="status"?"storeKitStatus":cycle==="restore"?"storeKitRestore":"storeKitPurchase",{productID});
 return info?.active?info:{end:0};
}
function planMessage(text){
 planDetail=text;
 document.querySelectorAll(".plan-detail").forEach(el=>el.textContent=text);
}
async function applyAccess(result){
 if(!Number.isFinite(result?.end)||result.end<0)throw Error("Scadenza non valida");
 const now=Date.now();
 license={end:result.end,verifiedAt:now};
 document.querySelectorAll(".plan-state").forEach(el=>el.textContent=entitled()?"Attivo fino al "+new Date(result.end).toLocaleDateString("it-IT"):"Accesso in lettura");
 planMessage(result.kind==="PROMOTIONAL"?"Autorizzazione promozionale RevenueCat":
  result.kind==="unsupported"?"Prodotto o piano non riconosciuto.":
  result.kind?.startsWith("SANDBOX_")?"Acquisto di test Google Play":
  result.trial?"Prova gratuita attiva":HC.initial.web?"Accesso web riservato ai tester autorizzati.":"");
}
async function refreshStoreKit(){
 if(HC.initial.web||waitingPlay||storeBusy)return;
 const request=++licenseRequest;
 try{
  const result=await storeAccess("status");
  if(request===licenseRequest)await applyAccess(result)
 }catch(e){
  if(request===licenseRequest)planMessage("Verifica licenza: "+e.message);
 }
 if(request===licenseRequest)await loadCatalog29();
}
async function planAction(cycle){
 try{
  if(HC.initial.web||!["monthly","annual","restorePlan"].includes(cycle))return;
  if(storeBusy)return notify("Operazione in corso");
  storeBusy=true;
  try{
  if(waitingPlay?.cycle==="status")await waitingPlay.settled;
  if(cycle!=="restorePlan"){
   if(entitled())return notify("All Inclusive già attivo");
  }
  const request=++licenseRequest;
  let result;
  try{result=await storeAccess(cycle==="restorePlan"?"restore":cycle)}
  catch(error){
   if(cycle!=="restorePlan"||!HC.initial.cloud?.android)throw error;
   // Play may be unavailable even when RevenueCat can verify a manual grant.
   result=await storeAccess("status");
   if(!result.end){await applyAccess(result);throw error}
   notify("Ripristino Play non riuscito. Licenza verificata tramite RevenueCat.");
  }
  if(request!==licenseRequest)return;
  await applyAccess(result);
  notify(entitled()?"All Inclusive attivo":"Nessun abbonamento attivo. Se in sospeso, riprova il ripristino.");
  }finally{storeBusy=false}
 }catch(e){notify(e.message)}
}
if(typeof window.setInterval==="function"){
 window.setInterval(()=>{if(!document.hidden)refreshStoreKit()},300000);
 window.addEventListener("online",refreshStoreKit);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshStoreKit()});
}
