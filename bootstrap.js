/* Pick the bundled language before loading any application code. */
(async function(){
 window.HC=await window.HCReady;
 let lang;try{lang=HC.initial.language}catch(e){}
 if(!["it","en"].includes(lang))lang=(navigator.language||"en").toLowerCase().startsWith("it")?"it":"en";
 window.HC_LANG=lang;document.documentElement.lang=lang;
 const labels=lang==="en"?["Calendar","Bookings","Receipts","Expenses","Statistics","Settings"]:["Calendario","Registro","Ricevute","Costi","Statistiche","Impostazioni"];
 document.querySelectorAll("[data-nav]").forEach((b,i)=>{b.setAttribute("aria-label",labels[i]);const icon=b.firstElementChild;b.textContent="";b.append(icon,document.createTextNode(labels[i]));});
 if(lang==="en"){document.querySelector(".subbrand").textContent="PROPERTY MANAGEMENT · 1.1.6 · Build 31";document.getElementById("connection").textContent="● Local";}
 const suffix=lang==="en"?"-en":"";
 for(const file of ["subscription"+suffix,"storekit","cloud","transfer","core"+suffix,"stats-pdf"+suffix,"app"+suffix]){
  await new Promise((resolve,reject)=>{
   const script=document.createElement("script");
   script.onload=resolve;script.onerror=reject;script.src="./"+file+".js";
   document.head.append(script);
  });
 }
})().catch(()=>{
 document.body.textContent="Apertura non riuscita. Chiudi le altre schede, verifica lo spazio e riapri HostClick senza cancellare i dati del browser. / Close other tabs, check storage and reopen HostClick without clearing browser data.";
});
