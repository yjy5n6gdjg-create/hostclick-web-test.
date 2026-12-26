/* Load the original Build 27 scripts after opening the browser archive. */
(async()=>{
 try{
  await window.HCReady;
  const lang=HC.initial.language==="en"?"en":"it";
  window.HC_LANG=lang;document.documentElement.lang=lang;
  const labels=lang==="en"?["Calendar","Bookings","Receipts","Expenses","Statistics","Settings"]:["Calendario","Registro","Ricevute","Costi","Statistiche","Impostazioni"];
  document.querySelectorAll("[data-nav]").forEach((b,i)=>{b.setAttribute("aria-label",labels[i]);const icon=b.firstElementChild;b.textContent="";b.append(icon,document.createTextNode(labels[i]));});
  if(lang==="en"){document.querySelector(".subbrand").textContent="WEB TEST · 1.1.2 · Build 27";document.getElementById("connection").textContent="● Local";}
  const suffix=lang==="en"?"-en":"";
  for(const src of ["subscription"+suffix,"storekit","cloud","transfer","core"+suffix,"stats-pdf"+suffix,"app"+suffix]){
   await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="./"+src+".js";s.onload=resolve;s.onerror=()=>reject(Error(src));document.body.appendChild(s)});
  }
  if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(e=>console.warn("PWA",e));
 }catch(e){console.error(e);document.getElementById("app").textContent="Impossibile avviare HostClick. Ricarica la pagina."}
})();
