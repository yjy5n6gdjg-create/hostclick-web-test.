"use strict";
const C=window.LM,$=id=>document.getElementById(id);
const app=$("app"),modal=$("modal"),modalContent=$("modalContent");
const KEY="hostclick_v1_data",LANG_KEY="hostclick_language";
const LANG=window.HC_LANG||"it";
let state=C.empty(),storageFault=false;
try{if(HC.initial.storageError)throw Error("Storage unavailable");const raw=HC.initial.state;if(raw)state=C.migrate(JSON.parse(raw))}catch(e){storageFault=true;console.error(e)}
C.configure(LANG,state.preferences.currency);
let paymentRoom="";
let page="calendar",calendarMode="week",anchor=C.today(),statsMode="month",statsAnchor=C.today(),customStart=C.today(),customEnd=C.today(),bookSearch="",roomFilter="",receiptSearch="",bookProperty="",receiptProperty=state.properties[0]?.id||"",statsProperty=state.properties[0]?.id||"",settingsProperty=state.properties[0]?.id||"";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=(d,opts={day:"2-digit",month:"2-digit",year:"numeric"})=>new Date(d+"T00:00:00Z").toLocaleDateString(C.localeCode(),{timeZone:"UTC",...opts});
const num=n=>n.toLocaleString(C.localeCode()),money=C.money,decimal=n=>(n/100).toFixed(2);
const id=()=>crypto.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2);
const clone=o=>JSON.parse(JSON.stringify(o));
const prop=id=>C.property(state,id)||state.properties[0];
const unit=(pid,rid)=>C.unit(state,pid,rid);
const unitName=b=>unit(b.propertyId,b.room)?.name??b.room;
const propName=b=>prop(b.propertyId).name;
const propertyOptions=()=>state.properties.map(p=>[p.id,p.name]);
const roomOptions=pid=>prop(pid).units.map(u=>[u.id,u.name]);
function propertySwitcher(selected,action){return `<section class="property-switch" aria-label="Seleziona struttura"><div class="property-grid">${state.properties.map(p=>`<button type="button" class="property-choice ${p.id===selected?"active":""}" data-action="${action}" data-property="${esc(p.id)}" aria-pressed="${p.id===selected}"><span>${esc(p.name)}</span><small>${p.units.length} unità</small></button>`).join("")}</div></section>`}
function selectionSafety(){if(!C.property(state,costProperty))costProperty=state.properties[0]?.id||"";if(costFilter&&!state.costCategories.some(c=>c.id===costFilter))costFilter="";if(!C.property(state,receiptProperty))receiptProperty=state.properties[0]?.id||"";if(!C.property(state,statsProperty))statsProperty=state.properties[0]?.id||"";if(!C.property(state,settingsProperty))settingsProperty=state.properties[0]?.id||"";if(bookProperty&&!C.property(state,bookProperty)){bookProperty="";roomFilter=""}if(roomFilter&&!state.properties.some(p=>p.units.some(u=>u.id===roomFilter)))roomFilter=""}
const select=(id,options,value)=>`<select id="${id}" name="${id}">${options.map(o=>{let [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${v===value?"selected":""}>${esc(l)}</option>`}).join("")}</select>`;
function field(label,id,html,wide=false,help=""){return `<div class="formfield ${wide?"wide":""}"><label for="${id}">${label}</label>${html}${help?`<small>${help}</small>`:""}</div>`}
function input(id,value,type="text",attrs=""){return `<input id="${id}" name="${id}" type="${type}" value="${esc(value)}" ${attrs}>`}
const button=(label,action,cl="",data="")=>`<button class="btn ${cl}" type="button" data-action="${action}" ${data}>${label}</button>`;
const heading=(title,sub,action="")=>`<div class="pagehead"><div><h1>${title}</h1><p>${sub}</p></div>${action}</div>`;
const stat=(label,value,highlight=false)=>`<div class="stat ${highlight?"highlight":""}"><div class="label">${label}</div><strong>${value}</strong></div>`;
const emptyBox=(label,sub,action="")=>`<div class="empty"><div class="big">◇</div><h3>${label}</h3><p>${sub}</p>${action}</div>`;
let toastTimer;
function notify(msg){
 if(modal.open&&modalContent.prepend){
  let notice=$("modalFeedback");
  if(!notice){notice=document.createElement("p");notice.id="modalFeedback";notice.className="notice";notice.setAttribute("role","status");modalContent.prepend(notice)}
  notice.textContent=msg;
 }
$("toast").textContent=msg;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3300)}
let saving=false;
async function persist(next,operation=""){if(!checkPlanSave(next,operation))return false;if(saving||cloudApplying){notify(LANG==="it"?"Salvataggio in corso":"Saving…");return false}saving=true;try{if(operation==="restore"&&!storageFault)C.preserveReceipts(state,next);C.migrate(next);await HC.call("saveState",{state:JSON.stringify(next),operation,archiveEpoch:HC.initial.archiveEpoch});state=next;HC.initial.state=JSON.stringify(next);C.configure(LANG,state.preferences.currency);storageFault=false;return true}catch(e){notify("Salvataggio non riuscito: "+e.message);return false}finally{saving=false}}
function updateConnection(){const el=$("connection");el.textContent=storageFault?"⚠ Dati non accessibili":"● Dati locali · Web";el.style.color=storageFault?"#ffbfaa":""}
window.addEventListener("online",updateConnection);window.addEventListener("offline",updateConnection);
function openModal(title,body){modalContent.innerHTML=`<div class="modal-header"><h2>${title}</h2><button class="close" type="button" data-action="close" aria-label="Chiudi">×</button></div><div class="modal-body">${body}</div>`;if(!modal.open)modal.showModal();modal.scrollTop=0}
function closeModal(){if(fiscalNoticePending)return;pendingTransfer=null;if(modal.open)modal.close();modalContent.innerHTML=""}
function navigate(p){page=p;closeModal();render();window.scrollTo(0,0)}
function seg(mode,action,values=[["day","Giorno"],["week","Settimana"],["month","Mese"],["year","Anno"]]){return `<div class="seg" role="group">${values.map(([k,label])=>`<button type="button" data-action="${action}" data-mode="${k}" class="${mode===k?"active":""}" aria-pressed="${mode===k}">${label}</button>`).join("")}</div>`}
function rangeLabel(mode,start,end){if(mode==="day")return fmt(start,{weekday:"short",day:"numeric",month:"long",year:"numeric"});if(mode==="month")return fmt(start,{month:"long",year:"numeric"});if(mode==="year")return start.slice(0,4);return fmt(start,{day:"numeric",month:"short"})+" – "+fmt(C.addDays(end,-1),{day:"numeric",month:"short",year:"numeric"})}
function periodNav(mode,start,end,prefix){return `<div class="period-nav">${button("‹",prefix+"Prev","","aria-label='Periodo precedente'")}<div class="period-label">${rangeLabel(mode,start,end)}</div>${button("›",prefix+"Next","","aria-label='Periodo successivo'")}</div>`}
function portalMark(name){
 const key=String(name).trim().toLowerCase();
 if(key.includes("booking"))return '<span class="ota-mark ota-booking" aria-hidden="true">Booking.com</span>';
 if(key.includes("airbnb"))return '<span class="ota-mark ota-airbnb" aria-hidden="true"><img src="airbnb-mark.svg" alt=""></span>';
 if(key.includes("expedia"))return '<span class="ota-mark ota-expedia" aria-hidden="true">✈</span>';
 if(key.includes("vrbo")||key.includes("homeaway"))return '<span class="ota-mark ota-vrbo" aria-hidden="true">V</span>';
 const initials=String(name).trim().split(/\s+/).slice(0,2).map(s=>s.slice(0,1).toUpperCase()).join("")||"•";
 return '<span class="ota-mark ota-other" aria-hidden="true">'+esc(initials)+'</span>';
}
let statsBasis="stay", statsAll=true;
const collapsedProperties=new Set();
let calendarBuffer=null, calendarRestore=null, calendarObserver=null;
function calendar(){
 const it=LANG==="it",T=(a,b)=>it?a:b;
 const [visibleStart,visibleEnd]=C.dateRange(calendarMode,anchor);
 const buffered=calendarMode!=="year";
 const start=buffered?C.dateRange(calendarMode,C.shift(calendarMode,anchor,-1))[0]:visibleStart;
 const end=buffered?C.dateRange(calendarMode,C.shift(calendarMode,anchor,1))[1]:visibleEnd;
 const n=C.dateNumber(end)-C.dateNumber(start),s=C.dateNumber(start);
 calendarBuffer={start,end,visibleStart,visibleEnd,n,buffered};
 const active=state.bookings.filter(b=>C.dateNumber(b.in)<C.dateNumber(end)&&C.dateNumber(b.out)>s);
 const cols=`grid-template-columns:repeat(${n},minmax(0,1fr));`;
 const days=Array.from({length:n},(_,i)=>C.iso(s+i));
 const roomCount=state.properties.reduce((a,p)=>a+p.units.length,0);
 const tracks=state.properties.map(p=>`<div class="property-band"><button type="button" class="property-toggle" data-action="collapseProperty" data-property="${esc(p.id)}" aria-expanded="${!collapsedProperties.has(p.id)}" title="${esc(p.name)}"><span aria-hidden="true">${collapsedProperties.has(p.id)?"▸":"▾"}</span><span>${esc(p.name)}</span><small>${p.units.length}</small></button></div>`+(collapsedProperties.has(p.id)?"":p.units.map((u,i)=>`<div class="room-label ${i===0?"group-first":""}" title="${esc(p.name)} · ${esc(u.name)}"><strong>${esc(u.name)}</strong></div><div class="room-track ${i===0?"group-first":""}" style="${cols}">
 ${days.map(d=>`<button class="slot ${d===C.today()?"slot-today":""}" data-action="new" data-date="${d}" data-room="${esc(u.id)}" data-property="${esc(p.id)}" aria-label="${T("Nuova prenotazione","New booking")} ${esc(p.name)} · ${esc(u.name)}, ${fmt(d)}">+</button>`).join("")}
 ${active.filter(b=>b.propertyId===p.id&&b.room===u.id).map(b=>{
  const first=Math.max(0,C.dateNumber(b.in)-s),last=Math.min(n,C.dateNumber(b.out)-s),left=first/n*100,width=(last-first)/n*100,portal=C.isPortal(b),label=bookingStatusLabel(b),nights=C.nights(b),expired=C.requestExpired(b);
  return `<button class="event ${C.status(b)} ${portal?"portal-event":"direct-event"}" data-action="edit" data-id="${esc(b.id)}" style="left:calc(${left}% + 1px);width:calc(${width}% - 2px)" aria-label="${esc(b.name)} · ${esc(label)} · ${b.guests} ${T("persone","guests")} · ${nights} ${T("notti","nights")}" title="${esc(b.name)} · ${esc(label)} · ${b.guests} ${T("pers.","guests")} · ${nights} n.">
    <span class="event-main"><strong>${esc(b.name)}</strong></span>
    <span class="event-meta">${b.guests}p · ${nights}n</span>
    <span class="event-detail">${expired?T("⚠ Scaduta","⚠ Expired"):portal?portalMark(label)+(label.toLowerCase().includes("booking")?"":esc(label)):esc(label)}</span>
  </button>`;
 }).join("")}</div>`).join(""))).join("");
 const today=C.today(),arrivals=state.bookings.filter(b=>b.in===today).length,departures=state.bookings.filter(b=>b.out===today).length;
 const occupied=state.bookings.filter(b=>b.in<=today&&b.out>today).length,rooms=state.properties.reduce((a,p)=>a+p.units.length,0);
 const legendPortals=[...new Set(state.properties.flatMap(p=>p.portals.filter(x=>!x.archived).map(x=>x.name)))];
 const minimum=calendarMode==="day"?n*220:n*(calendarMode==="year"?64:80);
 return `<section class="calendar-screen">
 <div class="calendar-tools"><div class="row spread"><h1>${T("Calendario","Calendar")}</h1><div class="row calendar-actions">${button(T("Oggi","Today"),"calToday","small")}${button(T("+ Nuova","+ New"),"new","primary small")}</div></div>
 ${seg(calendarMode,"calMode")}${periodNav(calendarMode,visibleStart,visibleEnd,"cal")}</div>
 <div class="calendar-wrap compact-calendar-wrap" id="calendarScroll" tabindex="0" aria-label="${T("Scorri il calendario","Scroll calendar")}"><div class="calendar compact-calendar" style="--track-height:${roomCount>10?54:roomCount>5?58:66}px;min-width:calc(var(--room-width) + ${minimum}px)"><div class="corner">${T("Camere","Rooms")}</div><div class="dates" style="${cols}">${days.map(d=>`<div class="datecell ${calendarMode==="year"?"yearcell":""} ${d===today?"today":""}"><span>${fmt(d,{weekday:"short"})}</span><b>${d.slice(8,10)}</b>${calendarMode!=="day"?`<span>${fmt(d,{month:"short"})}</span>`:""}</div>`).join("")}</div>${tracks}</div></div>
 <section class="calendar-daily grid3">${stat(T("Arrivi oggi","Arrivals today"),num(arrivals))}${stat(T("Partenze oggi","Departures today"),num(departures))}${stat(T("Camere occupate","Occupied rooms"),occupied+" / "+rooms)}</section>
 <section class="calendar-legend card"><h2>${T("Provenienza OTA","Booking portals")}</h2><div class="ota-legend">${legendPortals.map(l=>`<span class="ota-chip">${portalMark(l)}${esc(l)}</span>`).join("")}</div>
 <div class="legend">${[["booking",T("Portali","Portals")],["paid",T("Saldato","Paid")],["deposit",T("Acconto","Deposit")],["unpaid",T("Non pagato","Unpaid")]].map(([k,l])=>`<span><i class="dot ${k}"></i>${esc(state.preferences.labels?.[k]||l)}</span>`).join("")}</div></section>
 <section class="card"><h2>${T("Prossimi arrivi","Upcoming arrivals")}</h2>${upcoming()}</section></section>`;
}
function bindCalendarScroll(){
 if(calendarObserver){calendarObserver.disconnect();calendarObserver=null;}
 const wrap=document.querySelector("#calendarScroll"), grid=wrap?.querySelector?.(".compact-calendar"), dates=grid?.querySelector?.(".dates");
 if(!wrap||!dates||!calendarBuffer?.buffered||!dates.getBoundingClientRect)return;
 const info=calendarBuffer, first=C.dateNumber(info.start), cell=()=>dates.getBoundingClientRect().width/info.n;
 const offset=calendarRestore??0;calendarRestore=null;
 let ready=false,pending=0;
 const setPosition=()=>{
   const room=grid.querySelector(".corner")?.getBoundingClientRect().width||100;
   const periodDays=C.dateNumber(info.visibleEnd)-C.dateNumber(info.visibleStart);
   const minCell=calendarMode==="day"?220:80;
   const width=Math.max(minCell,(wrap.clientWidth-room)/periodDays);
   grid.style.width=(room+info.n*width)+"px";
   grid.style.minWidth=grid.style.width;
   const w=cell();if(w>0)wrap.scrollLeft=(C.dateNumber(info.visibleStart)-first)*w+offset;ready=true;
 };
 const label=document.querySelector(".calendar-tools .period-label");
 const showRange=()=>{const w=cell();if(!w)return;const d=C.iso(first+Math.floor((wrap.scrollLeft+1)/w));const [a,b]=C.dateRange(calendarMode,d);if(label)label.textContent=rangeLabel(calendarMode,a,b);};
 setPosition();
 if(typeof ResizeObserver!=="undefined"){const observer=new ResizeObserver(()=>{if(!wrap.isConnected){observer.disconnect();return}const left=wrap.scrollLeft;setPosition();wrap.scrollLeft=left});observer.observe(wrap);calendarObserver=observer}
 wrap.addEventListener("scroll",()=>{if(!ready)return;showRange();clearTimeout(pending);pending=setTimeout(()=>{
 if(!wrap.isConnected||calendarBuffer!==info)return;
 const w=cell();if(!w)return;
 const pos=wrap.scrollLeft/w;
 const d=C.iso(first+Math.floor(pos)), [a]=C.dateRange(calendarMode,d);
 if(a!==info.visibleStart){anchor=a;calendarRestore=(pos-(C.dateNumber(a)-first))*w;render();}
 },180)},{passive:true});
}
function upcoming(){const b=state.bookings.filter(b=>b.in>=C.today()).sort((a,b)=>a.in.localeCompare(b.in)).slice(0,5);if(!b.length)return emptyBox("Nessun arrivo programmato","Aggiungi una prenotazione per iniziare.",button("+ Inserisci prenotazione","new","primary small"));return b.map(x=>`<div class="row spread" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b style="font-size:14px">${esc(x.name)}</b><p class="smalltext muted">${esc(propName(x))} · ${esc(unitName(x))} · ${fmt(x.in)} · ${C.nights(x)} notti</p></div>${button("Apri","edit","small",`data-id="${esc(x.id)}"`)}</div>`).join("")}
function bookingReceipts(b){
 return state.receipts.filter(r=>!r.cancelled&&r.propertyId===b.propertyId&&(r.bookingId===b.id||r.originId===b.id||(!r.originId&&r.snapshot?.id===b.id)))
}
function outstandingDocuments(b,issued=bookingReceipts(b)){
 if(issued.some(r=>!r.kind))return [];
 const options=C.isPortal(b)?[["Saldo",C.calculate(b).gross]]:[["Acconto",b.deposit],["Saldo",b.balance]];
 return options.filter(([kind,v])=>v>0&&!issued.some(r=>r.kind===kind))
}
function receiptActions(b){
 const rows=bookingReceipts(b),due=outstandingDocuments(b,rows);
 const links=rows.map(r=>button(esc("Ricevuta"+(r.kind?" "+r.kind.toLowerCase():"")+" "+String(r.serial).padStart(3,"0")+"/"+r.date.slice(0,4)),"viewReceipt","small",`data-id="${esc(r.id)}"`)).join("");
 const label=rows.length?"Emetti "+due[0]?.[0].toLowerCase():"Emetti ricevuta";
 return links+button("Crea ricevuta","issue","small",`data-id="${esc(b.id)}"`)
}
function bookingCards(){
 let results=state.bookings.filter(b=>(!bookProperty||b.propertyId===bookProperty)&&(!roomFilter||b.room===roomFilter)&&[b.name,b.contact,propName(b),unitName(b),portalName(b),b.in,b.out,b.notes].join(" ").toLowerCase().includes(bookSearch.toLowerCase())).sort((a,b)=>a.in.localeCompare(b.in)||a.id.localeCompare(b.id));
 if(!results.length)return emptyBox("Nessuna prenotazione",state.bookings.length?"Prova a cambiare la ricerca.":"Il registro è vuoto.",button("+ Nuova prenotazione","new","primary small"));
 return results.map((b,index)=>{const c=C.calculate(b);return `<article class="card booking-card"><div class="stripe ${C.status(b)}"></div><div class="booking-info"><div class="row spread"><h3>${index+1}. ${esc(b.name)}</h3><span class="amount">${money(c.gross)}</span></div><p>${esc(propName(b))} · ${esc(unitName(b))} · ${fmt(b.in)} → ${fmt(b.out)} · ${c.n} notti · ${b.guests} ospiti</p><p>${C.isPortal(b)?esc(portalName(b))+" · Netto "+money(c.net):(b.deposit>0?"Acconto "+money(b.deposit)+" · "+esc(C.paymentMethod(b,"deposit"))+" · ":"")+(b.balance>0?"Saldo "+money(b.balance)+" · "+esc(C.paymentMethod(b,"balance"))+" · ":"")+"Saldo soggiorno da ricevere "+money(c.due)} · Tassa ${money(c.tax)}</p><div class="row" style="margin-top:7px"><span class="chip ${C.status(b)}">${esc(bookingStatusLabel(b))}</span>${C.requestExpired(b)?'<span class="chip unpaid">Richiesta scaduta</span>':""}</div><div class="booking-actions">${button("Modifica","edit","small",`data-id="${esc(b.id)}"`)}${b.source==="Diretta"?button("Invia prenotazione","bookingSummary","small",`data-id="${esc(b.id)}"`):""}${receiptActions(b)}${button("Elimina","delete","danger small",`data-id="${esc(b.id)}"`)}</div></div></article>`}).join("")
}
function register(){return button(LANG==="it"?"Rubrica ospiti":"Guest directory","guestDirectory","small")+heading("Registro",state.bookings.length+" prenotazioni salvate",button("+ Nuova","new","primary"))+`<input class="search" id="bookSearch" type="search" value="${esc(bookSearch)}" placeholder="Cerca ospite, camera o data…" aria-label="Cerca prenotazioni"><div class="formgrid">${field("Struttura","bookProperty",select("bookProperty",[["","Tutte le strutture"],...propertyOptions()],bookProperty))}${field("Camera / unità","roomFilter",select("roomFilter",[["","Tutte le unità"],...(bookProperty?roomOptions(bookProperty):state.properties.flatMap(p=>p.units.map(u=>[u.id,p.name+" · "+u.name])))],roomFilter))}</div><div id="bookingList">${bookingCards()}</div>`}
const guestT=(it,en)=>LANG==="it"?it:en;
function guestRows(){const map=new Map();for(const c of state.contacts||[])map.set(C.contactKey(c),{...c,history:[]});for(const b of state.bookings){const k=C.contactKey(b);if(!map.has(k))map.set(k,{name:b.name,contact:b.contact||"",history:[]});map.get(k).history.push(b)}return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))}
function guestDirectory(){
 if(storageFault){notify(guestT("Archivio non leggibile","Archive unavailable"));return}
 const T=guestT;
 openModal(T("Rubrica ospiti","Guest directory"),`<div class="row" style="flex-wrap:wrap">${button(T("+ Contatto","+ Contact"),"guestNew","primary small")}</div><input id="guestFilter" type="search" placeholder="${T("Cerca ospite","Find guest")}"><div id="guestResults"></div>`);
 const draw=()=>{const q=$("guestFilter").value.toLowerCase();$("guestResults").innerHTML=guestRows().filter(c=>(c.name+" "+c.contact).toLowerCase().includes(q)).map(c=>`<section class="card"><h3>${esc(c.name)}</h3><p>${esc(c.contact)}</p><div class="row" style="flex-wrap:wrap">${button(T("Nuova prenotazione","New booking"),"guestBook","small",`data-key="${esc(C.contactKey(c))}"`)}${button(c.id?T("Modifica","Edit"):T("Salva in rubrica","Save contact"),"guestEdit","small",`data-key="${esc(C.contactKey(c))}"`)}${c.id?button(T("Rimuovi dalla rubrica","Remove contact"),"guestDelete","danger small",`data-id="${esc(c.id)}"`):""}</div>${c.history.map(b=>`<p>${esc(b.in)} – ${esc(b.out)} · ${esc(propName(b))} ${button(T("Apri","Open"),"edit","small",`data-id="${esc(b.id)}"`)}</p>`).join("")}</section>`).join("")||`<p class="muted">${T("Nessun contatto","No contacts")}</p>`};$("guestFilter").addEventListener("input",draw);draw();

}
function guestForm(c={},fromDevice=false){
 const T=guestT;openModal(T("Scheda ospite","Guest contact"),`<form id="guestForm">${field(T("Nome e cognome","Full name"),"guestName",input("guestName",c.name||"","text",'required maxlength="200"'),true)}${field(T("Telefono o email","Phone or email"),"guestContact",input("guestContact",c.contact||"","text",'maxlength="300"'),true)}<p class="smalltext muted">${T("Le prenotazioni e le ricevute storiche non vengono modificate.","Historical bookings and receipts remain unchanged.")}</p><p id="guestError" class="error"></p><div class="modal-footer">${button(T("Annulla","Cancel"),"guestDirectory")}<button class="btn primary" type="submit">${T("Salva contatto","Save contact")}</button></div></form>`);
 $("guestForm").addEventListener("submit",async e=>{e.preventDefault();const record={id:c.id||id(),name:$("guestName").value.trim(),contact:$("guestContact").value.trim()};if(!C.validContact(record)||(state.contacts||[]).some(x=>x.id!==record.id&&C.contactKey(x)===C.contactKey(record))){$("guestError").textContent=T("Contatto non valido o duplicato","Invalid or duplicate contact");return}const next=clone(state);next.contacts=(next.contacts||[]).filter(x=>x.id!==record.id);next.contacts.push(record);if(await persist(next,fromDevice?"import":"")){guestDirectory();notify(T("Contatto salvato","Contact saved"))}});
}


async function guestDelete(i){const T=guestT;if(!(state.contacts||[]).some(c=>c.id===i)||!confirm(T("Rimuovere il contatto dalla rubrica? Prenotazioni, ricevute e backup storici restano invariati.","Remove this contact? Historical bookings, receipts and backups remain unchanged.")))return;const next=clone(state);next.contacts=next.contacts.filter(x=>x.id!==i);if(await persist(next,"import"))guestDirectory()}
function splitPaymentFields(b,k){
 const T=guestT,parts=b[k+"Parts"]||{};
 return `<details ${b[k+"Parts"]?"":"hidden"} class="payment-split" ${b[k+"Parts"]?"open":""}><summary>${T("Pagamento misto","Split payment")}</summary><label><input id="${k}Mixed" type="checkbox" ${b[k+"Parts"]?"checked":""}> ${T("Ripartisci tra metodi","Split between methods")}</label><div class="formgrid">${C.DIRECT_METHODS.map(m=>field(m,k+"Part"+m,input(k+"Part"+m,decimal(parts[m]||0),"number",'min="0" max="10000000" step="0.01" inputmode="decimal"'))).join("")}</div><small>${T("La somma deve corrispondere al totale dell'acconto o saldo indicato sopra; stessa data di incasso.","Parts must equal the installment total above; same payment date.")}</small></details>`;
}
function bookingForm(existing,pre={},receipt=null){
 if(storageFault){notify("Dati locali non accessibili. Ripristina un backup dalle impostazioni.");return}
 if(!state.properties.length){addPropertyForm();return}
 const initial=prop(existing?.propertyId||pre.propertyId||bookProperty);
 const b=existing?clone(existing):{id:id(),name:pre.name||"",contact:pre.contact||"",propertyId:initial.id,room:pre.room||initial.units[0].id,in:pre.date||C.today(),out:C.addDays(pre.date||C.today(),1),guests:2,exempt:0,taxEnabled:true,source:"Diretta",method:"Contanti",depositMethod:"Contanti",balanceMethod:"Contanti",amount:0,manualNet:null,deposit:0,balance:0,notes:"",rules:C.rules(initial.rules)};
 const linked=existing?bookingReceipts(b)[0]:null;
 const moneyAttrs='min="0" max="10000000" step="0.01" inputmode="decimal" required';
 openModal(receipt?"Modifica ricevuta "+C.receiptNumbers(state.receipts)[receipt.id]:existing?"Modifica prenotazione":"Nuova prenotazione",`<form id="bookingForm">

 ${receipt?`<p class="notice">Modifica i dati della ricevuta e della prenotazione collegata. Il numero e la data di emissione sono definitivi.</p><div class="formgrid">${field("Data ricevuta","receiptDate",input("receiptDate",receipt.date,"date","readonly"),true)}${field("Nome struttura in ricevuta","receiptTitle",input("receiptTitle",receipt.structureName,"text",'required maxlength="200"'),true)}${field("Titolare ricevuta","receiptOwner",input("receiptOwner",receipt.owner,"text",'required maxlength="200"'),true)}${field("Indirizzo ricevuta","receiptAddress",input("receiptAddress",receipt.address,"text",'maxlength="300"'),true)}</div>`:""}<div class="formgrid">
 ${field("Nome e cognome","name",input("name",b.name,"text",'required maxlength="200" autocomplete="name"'),true)}
 ${!receipt&&guestRows().length?field(guestT("Seleziona dalla rubrica","Choose from directory"),"guestSelect",select("guestSelect",[["",guestT("Scegli un ospite","Choose a guest")],...guestRows().map(c=>[C.contactKey(c),c.name+" · "+c.contact])],""),true):""}
 ${field("Contatto (facoltativo)","contact",input("contact",b.contact,"text",'maxlength="300"'),true)}
 ${field("Struttura","propertyId",select("propertyId",propertyOptions(),b.propertyId),true,linked?"La struttura non può essere cambiata dopo l’emissione della ricevuta.":"")}
 ${field("Camera / unità","room",select("room",roomOptions(b.propertyId),b.room))}
 ${field("Numero notti","nights",input("nights",C.nights(b),"text",'readonly'))}
 ${field("Ingresso","checkIn",input("checkIn",b.in,"date","required"))}
 ${field("Uscita","checkOut",input("checkOut",b.out,"date","required"))}
 ${field("Ospiti totali","guests",input("guests",b.guests,"number",'min="1" max="100" step="1" required'))}
 ${field("Ospiti esenti","exempt",input("exempt",b.exempt,"number",'min="0" max="100" step="1" required'))}
 ${field("Tassa di soggiorno","taxEnabled",select("taxEnabled",[["true","Applica tassa di soggiorno"],["false","Non applicare tassa di soggiorno"]],String(b.taxEnabled!==false)),true,"Se disattivata, la prenotazione è esclusa dai conteggi della tassa (anche esenti), ma resta nelle statistiche economiche.")}</div>
 <div class="summary" id="taxSummary"></div><div class="subsection"><h3>Importi e pagamento</h3></div><div class="formgrid">
 ${field("Provenienza","source",select("source",portalOptions(b.propertyId,b.source),b.source))}
 ${field("Importo soggiorno lordo ("+C.currencyCode()+")","amount",input("amount",decimal(b.amount),"number",moneyAttrs),true,"Esclusa la tassa di soggiorno.")}
 </div><div id="bookingCalc" class="hidden"><div class="summary" id="commissionSummary"></div>${input("portalPaidDate",b.portalPaidDate||"","hidden")}<div class="formgrid">${field("Netto effettivo portale ("+C.currencyCode()+")","manualNet",input("manualNet",decimal(b.manualNet??C.calculate(b).automaticNet),"number",moneyAttrs.replace('min="0"','min="-10000000"')),true,"Precompilato, modificabile manualmente.")}</div>${button("Usa netto automatico","autoNet","small")}</div>
 <div id="directPayments" class="${C.isPortal(b)?"hidden":""}"><div class="formgrid" style="margin-top:12px"><div>${field("Acconto versato ("+C.currencyCode()+")","deposit",input("deposit",decimal(b.deposit),"number",moneyAttrs))}${field("Metodo acconto","depositMethod",select("depositMethod",C.DIRECT_METHODS.filter(m=>m!=="Altro"||(b.deposit>0&&C.paymentMethod(b,"deposit")===m)),C.paymentMethod(b,"deposit")))}${field("Data incasso acconto","depositDate",input("depositDate",b.depositDate||"","date"))}${splitPaymentFields(b,"deposit")}</div>
 <div>${field("Saldo versato ("+C.currencyCode()+")","balance",input("balance",decimal(b.balance),"number",moneyAttrs))}${field("Metodo saldo","balanceMethod",select("balanceMethod",C.DIRECT_METHODS.filter(m=>m!=="Altro"||(b.balance>0&&C.paymentMethod(b,"balance")===m)),C.paymentMethod(b,"balance")))}${field("Data incasso saldo","balanceDate",input("balanceDate",b.balanceDate||"","date"))}${splitPaymentFields(b,"balance")}</div></div>
 ${button("Segna come saldato","markPaid","small")}<div class="summary" id="paymentSummary"></div><p class="smalltext muted" style="margin-bottom:12px">Acconto e saldo si riferiscono al solo soggiorno, senza tassa di soggiorno. Inserisci le date effettive di incasso; i pagamenti storici senza data restano separati.</p></div>
 ${field("Note interne","notes",`<textarea id="notes" name="notes" maxlength="5000" placeholder="Richieste, informazioni utili…">${esc(b.notes)}</textarea>`,true,"Le note non vengono stampate nella ricevuta.")}
 ${existing?'<p class="notice">La prenotazione conserva le tariffe originali. Se esiste già una ricevuta, i suoi dati del soggiorno rifletteranno le modifiche salvate.</p>':""}
 <div id="formError" class="error" role="alert"></div>${receipt?"":`<button id="saveAndSummary" class="btn secondary ${C.isPortal(b)?"hidden":""}" type="submit" name="saveAction" value="quote">Invia preventivo</button><button id="saveDeposit" class="btn secondary ${C.isPortal(b)?"hidden":""}" type="submit" name="saveAction" value="deposit">Richiedi acconto</button><button class="btn secondary" type="submit" value="receipt">Crea ricevuta</button>`}<div class="modal-footer">${existing&&!receipt?button("Elimina","delete","danger",`data-id="${esc(existing.id)}"`):""}${button("Annulla","close")}<button class="btn primary" type="submit">${receipt?"Salva ricevuta":"Salva"}</button></div></form>`);
 let manual=b.manualNet!==null;
 const value=i=>$(i).value;
 $("propertyId").disabled=!!linked;
 if($("guestSelect"))$("guestSelect").addEventListener("change",()=>{const c=guestRows().find(x=>C.contactKey(x)===$("guestSelect").value);if(c){$("name").value=c.name;$("contact").value=c.contact}});
 function read(){const x={...b,name:value("name").trim(),contact:value("contact").trim(),propertyId:value("propertyId"),room:value("room"),rules:selectedRules(b,existing,value("propertyId"),value("source")),in:value("checkIn"),out:value("checkOut"),guests:Number(value("guests")),exempt:Number(value("exempt")),taxEnabled:value("taxEnabled")==="true",source:value("source"),method:value("source")!=="Diretta"?"Booking":Number(value("deposit"))>0?value("depositMethod"):value("balanceMethod"),depositMethod:value("depositMethod"),balanceMethod:value("balanceMethod"),portalPaidDate:value("source")!=="Diretta"?(value("portalPaidDate")||null):null,depositDate:value("source")==="Diretta"&&C.cents(value("deposit"))>0?(value("depositDate")||null):null,balanceDate:value("source")==="Diretta"&&C.cents(value("balance"))>0?(value("balanceDate")||null):null,amount:C.cents(value("amount")),manualNet:value("source")!=="Diretta"&&manual?C.cents(value("manualNet")):null,deposit:value("source")!=="Diretta"?0:C.cents(value("deposit")),balance:value("source")!=="Diretta"?0:C.cents(value("balance")),notes:value("notes")};for(const k of ["deposit","balance"]){if(x.source==="Diretta"&&$(k+"Mixed")?.checked){x[k+"Parts"]=Object.fromEntries(C.DIRECT_METHODS.map(m=>[m,C.cents(value(k+"Part"+m))]));}else delete x[k+"Parts"];}return x;}
 function refresh(){
  const x=read(),cal=C.calculate(x);$("nights").value=Number.isFinite(C.nights(x))&&C.nights(x)>0?C.nights(x):"—";
  $("taxSummary").innerHTML=x.taxEnabled===false?'<p class="notice">Tassa non applicata · esclusa dalle statistiche della tassa.</p>':`<div class="row"><span>Ospiti paganti</span><b>${Math.max(0,cal.paying)}</b></div><div class="row"><span>Notti tassabili per ospite</span><b>${cal.taxable}</b></div><div class="row"><span>Tariffa per persona</span><b>${money(x.rules.taxRate)}</b></div><div class="row total"><span>Tassa di soggiorno</span><b>${money(Math.max(0,cal.tax))}</b></div>`;
  const isBooking=C.isPortal(x);
  $("bookingCalc").classList.toggle("hidden",!isBooking);
  $("manualNet").required=isBooking;$("manualNet").disabled=!isBooking;
  $("directPayments").classList.toggle("hidden",isBooking);
  $("deposit").disabled=isBooking;$("balance").disabled=isBooking;
  $("depositMethod").disabled=isBooking;$("balanceMethod").disabled=isBooking;$("depositDate").disabled=isBooking;$("balanceDate").disabled=isBooking;
  for(const k of ["saveAndSummary","saveDeposit"]){const sendBtn=$(k);if(sendBtn){sendBtn.classList.toggle("hidden",isBooking);sendBtn.disabled=isBooking}}
  if(!manual)$("manualNet").value=Number.isFinite(cal.automaticNet)?decimal(cal.automaticNet):"";
  $("commissionSummary").innerHTML=`<div class="row"><span>Commissione (${x.rules.bookingRate}%)</span><b>${money(cal.commission)}</b></div><div class="row"><span>IVA sulle commissioni (${x.rules.vatRate}%)</span><b>${money(cal.vat)}</b></div><div class="row"><span>Importo dopo commissione e IVA</span><b>${money(cal.payout)}</b></div><div class="row"><span>Banca (${x.rules.bankRate}%)</span><b>${money(cal.bank)}</b></div><div class="row"><span>${P.fixedAmount}</span><b>${money(cal.fixed)}</b></div><div class="row total"><span>Netto calcolato</span><b>${money(cal.automaticNet)}</b></div>`;
  $("paymentSummary").innerHTML=`<div class="row"><span>Importo soggiorno</span><b>${money(cal.gross)}</b></div><div class="row"><span>Pagamenti ricevuti</span><b>${money(cal.paid)}</b></div><div class="row total"><span>Saldo soggiorno da pagare</span><b>${money(cal.due)}</b></div><div class="row"><span>Stato</span><span class="chip ${C.status(x)}">${esc(state.preferences.labels?.[C.status(x)]||C.statusLabel(x))}</span></div>`;
 }
 $("bookingForm").addEventListener("input",e=>{if(e.target.id==="propertyId"){
  const p=prop(value("propertyId"));$("room").innerHTML=roomOptions(p.id).map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join("");$("room").value=p.units[0].id;$("source").innerHTML=portalOptions(p.id,"Diretta").map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join("");$("source").value="Diretta";manual=false;
 }if(receipt&&e.target.id==="room")$("receiptAddress").value=unit(value("propertyId"),value("room"))?.address??value("receiptAddress");
 if(["deposit","balance"].includes(e.target.id)){const k=e.target.id;if(C.cents(value(k))>0&&!b[k]&&!value(k+"Date"))$(k+"Date").value=C.today();}if(e.target.id==="manualNet")manual=true;if(e.target.id==="checkIn"&&value("checkOut")<=value("checkIn")&&Number.isFinite(C.dateNumber(value("checkIn"))))$("checkOut").value=C.addDays(value("checkIn"),1);if(e.target.id==="source")manual=false;refresh()})
 let pressed="";
 $("bookingForm").addEventListener("click",e=>{
  const submit=e.target.closest('button[type="submit"]');
  if(submit){pressed=submit.value;setTimeout(()=>{pressed=""},0)}
const a=e.target.closest("[data-action]")?.dataset.action;if(a==="autoNet"){manual=false;refresh()}if(a==="markPaid"){const x=read();$("balance").value=decimal(Math.max(0,C.calculate(x).gross-x.deposit));if(!b.balance&&!value("balanceDate")&&C.cents(value("balance"))>0)$("balanceDate").value=C.today();refresh()}})
 $("bookingForm").addEventListener("submit",async e=>{e.preventDefault();const intent=e.submitter?.value??pressed;pressed="";const x=read();if(x.source!=="Diretta"||x.propertyId!==b.propertyId){delete x.paymentRequest;delete x.quote;}let err=C.validate(x,state.bookings,state.properties);
  if(linked&&x.propertyId!==linked.propertyId)err="Non è possibile cambiare struttura dopo l’emissione della ricevuta.";
  const oldPaymentUnchanged=existing&&existing.source==="Diretta"&&x.amount===existing.amount&&x.deposit===existing.deposit&&x.balance===existing.balance;
  if(!err&&x.source==="Diretta"&&C.calculate(x).paid>x.amount&&!oldPaymentUnchanged)err="Acconto e saldo non possono superare il costo del soggiorno, esclusa la tassa.";
  if(receipt&&(!Number.isFinite(C.dateNumber(value("receiptDate")))||!value("receiptOwner").trim()||!value("receiptTitle").trim()))err="Controlla la data e l’intestazione della ricevuta.";
  if(err){$("formError").textContent=err;return}
  const next=clone(state);if(existing)next.bookings=next.bookings.map(k=>k.id===x.id?x:k);else next.bookings.push(x);
  if(receipt)next.receipts=next.receipts.map(r=>r.id===receipt.id?{...r,structureName:value("receiptTitle").trim(),unitLabel:x.room!==b.room?unitName(x):(r.unitLabel??unitName(b)),owner:value("receiptOwner").trim(),address:value("receiptAddress").trim()}:r);
  else if(linked?.bookingId&&x.room!==b.room)next.receipts=next.receipts.map(r=>r.id===linked.id?{...r,unitLabel:unitName(x),address:unit(x.propertyId,x.room).address}:r);
  if(await persist(next)){closeModal();render();if(receipt){showReceipt(state.receipts.find(r=>r.id===receipt.id));notify("Ricevuta modificata")}else {notify("Prenotazione salvata");if(intent==="receipt")issue(x);else if(x.source==="Diretta"){const saved=state.bookings.find(k=>k.id===x.id);if(intent==="quote")quoteForm(saved);if(intent==="deposit")summaryForm(saved,true);if(intent==="summary")openBookingSummary(saved)}}}})
 refresh();
}

function localDeadline(ms){return new Date(ms).toLocaleString("it-IT",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",timeZoneName:"short"})}
function cleanPayment(b){
 const c=C.calculate(b),p=prop(b.propertyId).payment;
 return b.paymentRequest??{kind:c.due===0?"summary":c.paid>0?"balance":"deposit",mode:"fixed",value:0,hours:p.deadlineHours,iban:p.iban,payee:p.payee,conditions:c.due===0&&p.conditions===C.DEFAULT_CLAUSES?C.TAX_CLAUSE:p.conditions};
}
function openBookingSummary(b){
 if(!b||b.source!=="Diretta"||storageFault)return;
 documentMenu(b);
}
const Q=LANG==="en"?{
 menu:"Send booking",intro:"Choose what to send to your guest.",quote:"Quote / estimate",noIban:"Dates, guests, prices and terms. No IBAN required.",payment:"Booking and payment request",withIban:"Request a deposit or remaining balance by bank transfer.",stored:"Saved document",title:"Accommodation quote",heading:"ACCOMMODATION QUOTE",introQuote:"An informational quote is not a payment request or a receipt. Sending does not change the recorded payment or calendar.",defaultTerms:"Quote subject to availability and final confirmation by the property. The local tourist tax is payable in cash on arrival.",terms:"Quote terms",edit:"Edit quote",prepare:"Prepare quote",saved:"Quote prepared",error:"Check the quote terms.",guest:"Guest",room:"Room / unit",arrival:"Arrival",departure:"Departure",nights:"nights",guests:"guests",gross:"Accommodation",tax:"Tourist tax (on site)",total:"Total accommodation + tax",issued:"Quote prepared",footer:"Informational quote — not a receipt or booking confirmation.",whatsapp:"Send via WhatsApp",share:"Share",copy:"Copy text",print:"Print / Save PDF",cancel:"Cancel",back:"Back",copied:"Text copied",copyInstruction:"Select and copy the quote to send.",docTip:"Check the dates, prices and terms before sending."
}:{
 menu:"Invia prenotazione",intro:"Scegli il documento da inviare al cliente.",quote:"Invia preventivo",noIban:"Date, ospiti, prezzi e condizioni. Non serve l’IBAN.",payment:"Invia prenotazione / richiedi pagamento",withIban:"Richiedi un acconto o il saldo residuo tramite bonifico.",stored:"Documento già preparato",title:"Preventivo soggiorno",heading:"PREVENTIVO SOGGIORNO",introQuote:"Il preventivo è informativo: non è una richiesta di pagamento né una ricevuta. L’invio non modifica i pagamenti registrati o il calendario.",defaultTerms:"Preventivo soggetto a disponibilità e conferma della struttura. La tassa di soggiorno è da pagare in loco, in contanti, il giorno di arrivo.",terms:"Condizioni del preventivo",edit:"Modifica preventivo",prepare:"Prepara preventivo",saved:"Preventivo preparato",error:"Controlla le condizioni del preventivo.",guest:"Ospite",room:"Camera / unità",arrival:"Ingresso",departure:"Uscita",nights:"notti",guests:"ospiti",gross:"Importo soggiorno",tax:"Tassa di soggiorno (in loco)",total:"Totale soggiorno + tassa",issued:"Preventivo preparato il",footer:"Preventivo informativo — non è una ricevuta né una conferma di prenotazione.",whatsapp:"Invia su WhatsApp",share:"Condividi",copy:"Copia testo",print:"Stampa / Salva PDF",cancel:"Annulla",back:"Indietro",copied:"Testo copiato",copyInstruction:"Seleziona e copia il preventivo da inviare.",docTip:"Controlla date, prezzi e condizioni prima dell’invio."
};
function documentMenu(b){
 const key=`data-id="${esc(b.id)}"`;
 openModal(Q.menu,`<p class="notice">${esc(propName(b))} · ${esc(unitName(b))} · ${esc(b.name)}</p><p style="margin-bottom:14px">${Q.intro}</p><div class="card" style="margin-bottom:12px">${button(Q.quote,"openQuote","primary",key)}<p class="smalltext muted" style="margin-top:8px">${Q.noIban}${b.quote?" · "+Q.stored:""}</p></div><div class="card">${button(Q.payment,"openPayment","secondary",key)}<p class="smalltext muted" style="margin-top:8px">${Q.withIban}${b.paymentRequest?" · "+Q.stored:""}</p></div>`);
}
function taxTerms(b,text){return b.taxEnabled===false?String(text??"").replaceAll(C.TAX_CLAUSE,"").replaceAll("The local tourist tax is payable in cash on arrival.","").trim():String(text??"")}
function quoteForm(b){
 if(!b||b.source!=="Diretta"||storageFault)return;
 const c=C.calculate(b),key=`data-id="${esc(b.id)}"`;
 openModal(Q.title,`<form id="quoteForm"><p class="notice">${esc(propName(b))} · ${esc(unitName(b))} · ${esc(b.name)}<br>${Q.introQuote}</p><div class="summary"><div class="row"><span>${Q.arrival}</span><b>${fmt(b.in)}</b></div><div class="row"><span>${Q.departure}</span><b>${fmt(b.out)}</b></div><div class="row"><span>${c.n} ${Q.nights} · ${b.guests} ${Q.guests}</span></div><div class="row"><span>${Q.gross}</span><b>${money(c.gross)}</b></div><div class="row"><span>${Q.tax}</span><b>${money(c.tax)}</b></div><div class="row total"><span>${Q.total}</span><b>${money(c.total)}</b></div></div>${field(Q.terms,"quoteTerms",`<textarea id="quoteTerms" rows="5" maxlength="5000">${esc(taxTerms(b,b.quote?.conditions??prop(b.propertyId).quoteConditions??Q.defaultTerms))}</textarea>`,true)}<div id="quoteError" class="error" role="alert"></div><div class="modal-footer">${button(Q.back,"bookingSummary","",key)}<button class="btn primary" type="submit">${Q.prepare}</button></div></form>`);
 $("quoteForm").addEventListener("submit",async e=>{e.preventDefault();const quote={conditions:$("quoteTerms").value.trim(),preparedAt:Date.now()};if(!C.validQuote(quote)){$("quoteError").textContent=Q.error;return}const next=clone(state);next.bookings=next.bookings.map(k=>k.id===b.id?{...k,quote}:k);if(await persist(next)){closeModal();render();showQuote(state.bookings.find(k=>k.id===b.id));notify(Q.saved)}});
}
function quoteHTML(b){
 const c=C.calculate(b),p=prop(b.propertyId),u=unit(b.propertyId,b.room),q=b.quote;
 return `<article class="receipt booking-summary"><div class="receipt-head">${safeLogo(p)}<h2>${esc(p.receiptTitle)}</h2><p>${LANG==="en"?"by":"di"} ${esc(p.owner)}</p><p>${esc(u.address)}</p></div><h3>${Q.title}</h3><p class="smalltext muted">${Q.issued} ${new Date(q.preparedAt).toLocaleDateString(C.localeCode())}</p><div class="receipt-meta"><div><b>${Q.guest}</b><br>${esc(b.name)}</div><div><b>${Q.room}</b><br>${esc(u.name)}</div><div><b>${Q.arrival}</b><br>${fmt(b.in)} · ${esc(p.checkInTime)}</div><div><b>${Q.departure}</b><br>${fmt(b.out)} · ${esc(p.checkOutTime)}</div><div><b>${c.n} ${Q.nights}</b><br>${b.guests} ${Q.guests}</div></div><table class="data-table"><tbody><tr><td>${Q.gross}</td><td>${money(c.gross)}</td></tr><tr><td>${Q.tax}</td><td>${money(c.tax)}</td></tr></tbody></table><div class="row spread receipt-total"><span>${Q.total}</span><span>${money(c.total)}</span></div>${q.conditions?`<h3>${Q.terms}</h3><p class="terms">${esc(taxTerms(b,q.conditions))}</p>`:""}<p class="receipt-footer">${Q.footer}</p></article>`;
}
function quoteText(b){
 const c=C.calculate(b),p=prop(b.propertyId),u=unit(b.propertyId,b.room);
 return [p.receiptTitle+" — "+p.owner,u.address,Q.heading,Q.issued+" "+new Date(b.quote.preparedAt).toLocaleDateString(C.localeCode()),"",Q.guest+": "+b.name,Q.room+": "+u.name,Q.arrival+": "+fmt(b.in)+" · "+p.checkInTime,Q.departure+": "+fmt(b.out)+" · "+p.checkOutTime,c.n+" "+Q.nights+" · "+b.guests+" "+Q.guests,"",Q.gross+": "+money(c.gross),Q.tax+": "+money(c.tax),Q.total+": "+money(c.total),...(b.quote.conditions?["",Q.terms+":",taxTerms(b,b.quote.conditions)]:[]),"",Q.footer].join("\n");
}
function showQuote(b){
 if(!b?.quote||b.source!=="Diretta"||storageFault)return;
 const key=`data-id="${esc(b.id)}"`;
 openModal(Q.title,`${quoteHTML(b)}<div class="summary-actions">${button(Q.edit,"editQuote","small",key)}${fileActions("quote",key)}${button(Q.back,"bookingSummary","small",key)}</div><p class="smalltext muted" style="margin-top:8px"></p>`);
}
async function copyQuote(b){try{await HC.call("copyText",{text:quoteText(b)});notify(LANG==="it"?"Testo copiato":"Text copied")}catch(e){notify(e.message)}}
async function shareQuote(b){try{await HC.call("shareText",{text:quoteText(b)})}catch(e){notify(e.message)}}

function summaryForm(b,forceDeposit=false){
 if(b.source!=="Diretta"||storageFault)return;
 const stored=cleanPayment(b),p=prop(b.propertyId).payment,cal=C.calculate(b),r={...stored,...(forceDeposit?{kind:"deposit",...(stored.kind!=="deposit"?{mode:"fixed",value:0}:{})}:{}),iban:stored.iban||p.iban,payee:stored.payee||p.payee};
 openModal("Riepilogo prenotazione",`<form id="summaryForm"><p class="notice">${esc(propName(b))} · ${esc(unitName(b))} · ${esc(b.name)}<br>Non è una ricevuta. L'invio non registra un pagamento e non cambia i colori del calendario.</p>
 ${field("Tipo di riepilogo","requestKind",select("requestKind",[["deposit","Richiedi acconto"],["balance","Richiedi saldo residuo"],["summary","Solo riepilogo / conferma"]],r.kind),true)}
 <div id="requestDeposit" class="${r.kind==="deposit"?"":"hidden"}"><div class="formgrid">${field("Tipo acconto","requestMode",select("requestMode",[["percent","Percentuale (%)"],["fixed","Importo fisso ("+C.currencyCode()+")"]],r.mode))}${field("Valore acconto","requestValue",input("requestValue",r.mode==="fixed"?decimal(r.value):r.value,"number",'min="0" step="0.01" required'))}</div></div>
 <div id="requestBank" class="${r.kind==="summary"?"hidden":""}">
 ${field("IBAN","requestIban",input("requestIban",r.iban,"text",'maxlength="45" autocomplete="off" autocapitalize="characters" placeholder="Inserisci IBAN"'),true,"Controlla le coordinate prima dell’invio. Puoi salvarle anche nelle Impostazioni della struttura.")}
 ${field("Intestatario conto","requestPayee",input("requestPayee",r.payee,"text",'maxlength="200"'),true)}
 ${field("Scadenza (ore)","requestHours",input("requestHours",r.hours,"number",'min="1" max="720" step="1" required'),true,"La scadenza parte dalla preparazione del nuovo riepilogo, non dal momento dell'invio.")}
 </div>
 <div class="summary" id="requestAmounts"></div>
 ${field("Condizioni personalizzate","requestConditions",`<textarea id="requestConditions" maxlength="5000" rows="6">${esc(taxTerms(b,r.conditions))}</textarea>`,true,"Puoi modificare il testo solo per questo cliente; le condizioni predefinite sono nelle Impostazioni.")}
 <p class="notice">Alla scadenza comparirà un avviso, senza eliminare automaticamente la prenotazione.${b.paymentRequest?" Preparare nuovamente il riepilogo imposta una nuova scadenza.":""}</p>
 <div class="error" id="summaryError" role="alert"></div><div class="modal-footer">${button("Annulla","close")}<button class="btn primary" type="submit">Prepara riepilogo</button></div></form>`);
 const val=i=>$(i).value;
 let previousMode=r.mode,priorKind=r.kind;
 function draft(){
  const kind=val("requestKind"),mode=val("requestMode"),value=mode==="fixed"?C.cents(val("requestValue")):Number(val("requestValue")),hours=kind==="summary"?p.deadlineHours:Number(val("requestHours")),preparedAt=Date.now();
  return {kind,mode,value:kind==="deposit"?value:r.value,hours,iban:kind==="summary"?"":C.normalizeIBAN(val("requestIban")),payee:kind==="summary"?"":val("requestPayee").trim(),conditions:val("requestConditions").trim(),preparedAt,deadlineAt:kind==="summary"?null:preparedAt+hours*3600000};
 }
 function refresh(){
  const kind=val("requestKind"),mode=val("requestMode");
  $("requestDeposit").classList.toggle("hidden",kind!=="deposit");$("requestBank").classList.toggle("hidden",kind==="summary");
  $("requestMode").disabled=kind!=="deposit";$("requestValue").disabled=kind!=="deposit";$("requestValue").max=mode==="percent"?"100":decimal(cal.gross);
  for(const name of ["requestIban","requestPayee","requestHours"])$(name).disabled=kind==="summary";
  const d=draft(),due=C.requestDue(b,d);
  $("requestAmounts").innerHTML=`<div class="row"><span>Soggiorno</span><b>${money(cal.gross)}</b></div><div class="row"><span>Pagamenti effettivamente ricevuti</span><b>${money(cal.paid)}</b></div><div class="row"><span>Tassa da pagare in loco</span><b>${money(cal.tax)}</b></div><div class="row total"><span>${kind==="summary"?"Saldo soggiorno residuo":"Bonifico da richiedere ora"}</span><b>${money(kind==="summary"?cal.due:due)}</b></div>`;
 }
 function updateRequest(e){
  if(e.target.id==="requestMode"&&previousMode!==val("requestMode")){
   const value=Number(val("requestValue"))||0;
   previousMode=val("requestMode");$("requestValue").value=previousMode==="fixed"?decimal(Math.round(cal.gross*value/100)):(cal.gross?String(Math.round(value*1000000/cal.gross)/100):"0");
  }
  if(e.target.id==="requestKind"&&priorKind!==val("requestKind")){
   const text=val("requestConditions");if(text===taxTerms(b,p.conditions)||text===taxTerms(b,C.TAX_CLAUSE)||!text)$("requestConditions").value=taxTerms(b,val("requestKind")==="summary"&&p.conditions===C.DEFAULT_CLAUSES?C.TAX_CLAUSE:p.conditions);
   priorKind=val("requestKind");
  }
  refresh()
 }
 for(const event of ["input","change"])$("summaryForm").addEventListener(event,updateRequest);
 $("summaryForm").addEventListener("submit",async e=>{
  e.preventDefault();const d=draft();
  if(d.kind!=="deposit"){d.mode="fixed";d.value=0}
  let err="";
  if(d.kind==="deposit"&&!(d.value>0))err="Inserisci l’importo o la percentuale dell’acconto richiesto.";
  else if(d.kind!=="summary"&&(!C.validIBAN(d.iban)||!d.payee))err="Inserisci un IBAN formalmente valido e l’intestatario del conto.";
  else if(!C.validRequest(d))err="Controlla importo, scadenza e condizioni.";
  else if(d.kind==="deposit"&&d.mode==="fixed"&&d.value>cal.gross)err="L’acconto non può superare il costo del soggiorno.";
  else if(d.kind!=="summary"&&C.requestDue(b,d)<=0)err="Non restano importi da richiedere per questa scelta. Seleziona Solo riepilogo oppure il saldo residuo.";
  if(err){$("summaryError").textContent=err;return}
  const next=clone(state);next.bookings=next.bookings.map(k=>k.id===b.id?{...k,paymentRequest:d}:k);
  if(await persist(next)){closeModal();render();showBookingSummary(state.bookings.find(k=>k.id===b.id));notify("Riepilogo preparato")}
 });
 refresh();
}
function summaryInfo(b){
 const r=b.paymentRequest,c=C.calculate(b),p=prop(b.propertyId),u=unit(b.propertyId,b.room),due=C.requestDue(b,r),requestLabel=r.kind==="balance"?"Saldo richiesto":"Acconto richiesto",status=c.due===0?"Saldato":r.kind==="deposit"&&due===0?"Acconto ricevuto":r.kind==="deposit"?"In attesa di acconto":r.kind==="balance"?"Saldo da versare":"Conferma prenotazione";
 const target=C.requestTarget(b,r),causale="Prenotazione "+b.name+" – "+fmt(b.in)+" – "+u.name;
 const active=due>0&&r.kind!=="summary";
 // When an original standard payment request is satisfied, show only the arrival tax clause.
 // Keep custom conditions intact, since they might contain other information.
 const terms=!active&&r.kind!=="summary"&&(r.conditions===C.DEFAULT_CLAUSES)?C.TAX_CLAUSE:r.conditions;
 return {r,c,p,u,due,requestLabel,status,target,causale,active,terms:taxTerms(b,terms)};
}
function summaryHTML(b){
 const {r,c,p,u,due,requestLabel,status,target,causale,active,terms}=summaryInfo(b);
 return `<article class="receipt booking-summary"><div class="receipt-head">${safeLogo(p)}<h2>${esc(p.receiptTitle)}</h2><p>di ${esc(p.owner)}</p><p>${esc(u.address)}</p></div><h3>${r.kind==="summary"?"Conferma prenotazione":"Riepilogo prenotazione"}</h3><span class="chip ${C.status(b)}">${status}</span><div class="receipt-meta"><div><b>Ospite</b><br>${esc(b.name)}</div><div><b>Camera / unità</b><br>${esc(u.name)}</div><div><b>Ingresso</b><br>${fmt(b.in)} · ${esc(p.checkInTime)}</div><div><b>Uscita</b><br>${fmt(b.out)} · ${esc(p.checkOutTime)}</div><div><b>${c.n} notti</b><br>${b.guests} ospiti</div></div><table class="data-table"><tbody><tr><td>Importo soggiorno</td><td>${money(c.gross)}</td></tr><tr><td>Tassa di soggiorno (in loco)</td><td>${money(c.tax)}</td></tr><tr><td>Totale soggiorno + tassa</td><td>${money(c.total)}</td></tr><tr><td>Pagamenti soggiorno ricevuti</td><td>${money(c.paid)}</td></tr><tr><td>Saldo soggiorno residuo</td><td>${money(c.due)}</td></tr>${r.kind==="deposit"?`<tr><td>Acconto previsto</td><td>${money(target)}</td></tr>${active?`<tr><td>Saldo dopo l’acconto richiesto</td><td>${money(Math.max(0,c.due-due))}</td></tr>`:""}`:""}</tbody></table>
 ${active?`<div class="row spread receipt-total"><span>${requestLabel} da versare</span><span>${money(due)}</span></div><h3>Coordinate per il bonifico</h3><p class="bank-details"><b>Intestatario:</b> ${esc(r.payee)}<br><b>IBAN:</b> <span class="iban">${esc(r.iban)}</span><br><b>Causale:</b> ${esc(causale)}<br><b>Scadenza:</b> ${localDeadline(r.deadlineAt)} (${r.hours} ore dalla preparazione)</p>`:""}
 <h3>Condizioni della prenotazione</h3><p class="terms">${esc(terms)}</p><p class="receipt-footer">Riepilogo informativo della prenotazione — non è una ricevuta.</p></article>`;
}
function summaryText(b){
 const {r,c,p,u,due,requestLabel,status,target,causale,active,terms}=summaryInfo(b);
 return [p.receiptTitle+" — di "+p.owner,u.address,r.kind==="summary"?"CONFERMA PRENOTAZIONE":"RIEPILOGO PRENOTAZIONE",status,"Ospite: "+b.name,r.fiscal||"",r.description||"",r.payment||"",...(r.stamp?.amount?["Marca da bollo € "+decimal(r.stamp.amount)+" "+r.stamp.identifier]:[]),"Camera/unità: "+u.name,"Ingresso: "+fmt(b.in)+" · "+p.checkInTime,"Uscita: "+fmt(b.out)+" · "+p.checkOutTime,c.n+" notti · "+b.guests+" ospiti","", "Soggiorno: "+money(c.gross),"Tassa di soggiorno (in loco): "+money(c.tax),"Totale soggiorno + tassa: "+money(c.total),"Pagamenti soggiorno ricevuti: "+money(c.paid),"Saldo soggiorno residuo: "+money(c.due),...(r.kind==="deposit"?["Acconto previsto: "+money(target),...(active?["Saldo dopo l’acconto richiesto: "+money(Math.max(0,c.due-due))]:[])]:[]),...(active?["",requestLabel+" da versare: "+money(due),"Intestatario conto: "+r.payee,"IBAN: "+r.iban,"Causale: "+causale,"Scadenza: "+localDeadline(r.deadlineAt)+" ("+r.hours+" ore dalla preparazione)"]:[]),"","Condizioni:",terms,"","Riepilogo informativo — non è una ricevuta."].join("\n");
}
function showBookingSummary(b){
 if(!b||b.source!=="Diretta"||!b.paymentRequest)return;
 const key=`data-id="${esc(b.id)}"`,shareKey=key+(C.requestExpired(b)?" disabled":"");
 openModal("Invia prenotazione",`${C.requestExpired(b)?'<p class="notice">⚠ Richiesta di pagamento scaduta. La prenotazione resta nel calendario: rinnova la scadenza prima di inviarla nuovamente o eliminala manualmente.</p>':""}${summaryHTML(b)}<div class="summary-actions"> ${button(Q.back,"bookingSummary","small",key)}${button("Modifica / nuova scadenza","editSummary","small",key)}${button("Invia su WhatsApp","whatsSummary","primary",shareKey)}${button("Condividi","shareSummary","small",shareKey)}${button("Copia testo","copySummary","small",shareKey)}${fileActions("summary",shareKey)}${button("Stampa","printSummary","small",shareKey)}</div><p class="smalltext muted" style="margin-top:8px">Il riepilogo è distinto dalla ricevuta. Controlla testo e coordinate; l’invio va confermato da te.</p>`);
}
async function copySummary(b){try{await HC.call("copyText",{text:summaryText(b)});notify(LANG==="it"?"Testo copiato":"Text copied")}catch(e){notify(e.message)}}
async function shareSummary(b){try{await HC.call("shareText",{text:summaryText(b)})}catch(e){notify(e.message)}}

async function deleteBooking(b){
 const linked=bookingReceipts(b).length>0;
 if(!confirm("Eliminare la prenotazione di "+b.name+"? La camera tornerà disponibile."+(linked?" La ricevuta emessa rimarrà nell'archivio con lo stesso numero.":"")))return;
 const next=C.removeBooking(state,b.id);
 if(await persist(next)){closeModal();render();notify(linked?"Prenotazione eliminata. Ricevuta conservata.":"Prenotazione eliminata")}
}
const stampTr=(it,en)=>LANG==="it"?it:en;
function issueDay(){
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Rome",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 return ["year","month","day"].map(type=>parts.find(p=>p.type===type).value).join("-")
}
let from24="",to24="",year24="";
const caution="Modificare, annullare o eliminare il documento nel gestionale può non avere valore di rettifica fiscale.";
function choose24(){
 openModal("Nuova ricevuta",button("Compilazione manuale","manual24","primary")+field("Cerca cliente","find24",input("find24","","search"))+'<div id="hits24"></div>');
 $("find24").oninput=()=>{
  $("hits24").innerHTML=state.bookings.filter(b=>b.propertyId===receiptProperty&&b.name.toLowerCase().includes($("find24").value.trim().toLowerCase())).map(b=>
   button(esc([b.name,prop(b.propertyId).name,unitName(b),fmt(b.in),fmt(b.out),money(b.amount),"Acconto "+money(b.deposit),"Saldo "+money(b.balance)].join(" · ")),"issue","small",'data-id="'+esc(b.id)+'"')).join("")
 };$("find24").oninput()
}
function issue(b){
 const p=prop(b?.propertyId||receiptProperty);
 receiptProperty=p.id;navigate("receipts");
 const room=b?.room||p.units[0]?.id;
 if(!room)return notify("Aggiungi prima una camera");
 const snapshot=b?C.receiptSnapshot(b):C.receiptSnapshot({id:id(),propertyId:p.id,room,name:"",in:"",out:"",guests:"",exempt:0,amount:0,rules:p.rules,taxEnabled:false});
 const rows=b?bookingReceipts(b):[],option=b&&outstandingDocuments(b,rows)[0];
 archivedReceiptForm({id:id(),propertyId:p.id,bookingId:null,originId:b?.id,snapshot,structureName:p.receiptTitle,owner:p.owner,address:unit(p.id,room).address,logo:p.logo,date:issueDay(),kind:option?.[0]||"Totale",paidAmount:option?.[1]||b?.amount||0,payment:(option?.[0]==="Acconto"?b?.depositMethod:b?.balanceMethod)||b?.method||""},true,b)
}
async function change24(r,action){
 if(!confirm(caution+" "+(action==="delete"?"Eliminare la ricevuta?":"Annullare la ricevuta?")))return;
 if(action==="delete"&&!confirm("Eliminare definitivamente? Il numero resterà riservato."))return;
 const next=clone(state),d=next.receipts.find(x=>x.id===r.id);
 d.revision++;C.record(next,d,action);
 if(action==="delete")next.receipts=next.receipts.filter(x=>x!==d);
 else d.cancelled=true;
 if(await persist(next)){closeModal();render()}
}
function stampReceiptNote(){return '<div style="break-inside:avoid"><p>Spazio riservato alla marca da bollo, ove dovuta</p><div style="border:1px solid #999;width:48mm;height:40mm"></div><p>Il documento non sostituisce gli obblighi fiscali applicabili.</p></div>'}








































function receiptMoney(r,n){return (n/100).toLocaleString(C.localeCode(),{style:"currency",currency:r.currency||C.currencyCode()})}
function receiptHTML(r){const money=n=>receiptMoney(r,n);const b=C.receiptDetails(state,r),c=C.calculate(b),number=C.receiptNumbers(state.receipts)[r.id];return `<article class="receipt"><strong>${r.cancelled?"ANNULLATA":""}</strong><p>${esc([r.fiscal,r.description,r.payment,r.stamp?.amount?"Bollo € "+decimal(r.stamp.amount)+" "+r.stamp.identifier:""].filter(Boolean).join(" · "))}</p><div class="receipt-head">${safeLogo(r)}<h2>${esc(r.structureName)}</h2><p>di ${esc(r.owner)}</p><p>${esc(r.address)}</p></div><h3>Ricevuta non fiscale</h3><div class="receipt-meta"><div><b>N. ${number}</b><br>Data: ${fmt(r.date)}</div><div><b>Ospite</b><br>${esc(b.name)}</div><div><b>${esc(r.unitLabel??unitName(b))}</b><br>Ingresso: ${fmt(b.in)}<br>Uscita: ${fmt(b.out)}</div><div><b>${c.n} notti</b><br>${b.guests} ospiti${b.taxEnabled!==false?' · '+b.exempt+' esenti':""}</div></div><table class="data-table"><tbody><tr><td>${esc(r.kind||"Importo soggiorno")}</td><td>${money(r.paidAmount??c.gross)}</td></tr>${(!r.kind||r.payment!==undefined)&&b.taxEnabled!==false?`<tr><td>Tassa di soggiorno<br><small>${c.paying} ospiti × ${c.taxable} notti × ${money(b.rules.taxRate)}</small></td><td>${money(c.tax)}</td></tr>`:""}</tbody></table><div class="row spread receipt-total"><span>Totale</span><span>${money(r.paidAmount==null?c.total:r.paidAmount+(r.payment!==undefined?c.tax:0))}</span></div>${stampReceiptNote(r)}<p class="receipt-footer">${esc(r.structureName)} · Ricevuta non fiscale</p></article>`}
function sendReceipt(b){
 const rows=bookingReceipts(b);
 if(!rows.length)return issue(b);
 if(rows.length===1)return showReceipt(rows[0]);
 const numbers=C.receiptNumbers(state.receipts);
 openModal("Invia ricevuta",rows.map(r=>button(esc((r.kind||"Ricevuta")+" "+numbers[r.id])+" · "+money(r.paidAmount??C.calculate(C.receiptDetails(state,r)).total),"viewReceipt","primary",`data-id="${esc(r.id)}"`)).join(" "))
}
function receiptText(r){const money=n=>receiptMoney(r,n);
 const b=C.receiptDetails(state,r),c=C.calculate(b),number=C.receiptNumbers(state.receipts)[r.id];
 return [r.structureName+" — di "+r.owner,r.address,(r.cancelled?"ANNULLATA · ":"")+"Ricevuta non fiscale n. "+number,"Data: "+fmt(r.date),"",
  "Ospite: "+b.name,r.fiscal||"",r.description||"",r.payment||"",...(r.stamp?.amount?["Marca da bollo € "+decimal(r.stamp.amount)+" "+r.stamp.identifier]:[]),"Camera / unità: "+(r.unitLabel??unitName(b)),"Ingresso: "+fmt(b.in)+"   Uscita: "+fmt(b.out),
  c.n+" notti · "+b.guests+" ospiti","",(r.kind||"Importo soggiorno")+": "+money(r.paidAmount??c.gross),
  ...((!r.kind||r.payment!==undefined)&&b.taxEnabled!==false?["Tassa di soggiorno: "+money(c.tax)]:[]),
  "Totale: "+money(r.paidAmount==null?c.total:r.paidAmount+(r.payment!==undefined?c.tax:0)),"","Il documento non sostituisce gli obblighi fiscali applicabili."].join("\n")
}
function fileActions(type,key){
 return button("SALVA PDF","saveDoc","small",key+' data-doc="'+type+'"')+
  button("CONDIVIDI","shareDoc","small",key+' data-doc="'+type+'"')
}
async function documentAction(action,type,b,r){
 try{
  let text,title,html;
  if(type==="receipt"&&r){
   title="Ricevuta_"+C.receiptNumbers(state.receipts)[r.id].replace("/","_");text=receiptText(r);html=receiptHTML(r)
  }else if(type==="quote"&&b?.quote&&b.source==="Diretta"){
   title="Preventivo";text=quoteText(b);html=quoteHTML(b)
  }else if(type==="summary"&&b?.paymentRequest&&b.source==="Diretta"){
   if(C.requestExpired(b))return notify("Rinnova la scadenza prima di inviare la richiesta.");
   title=b.paymentRequest.kind==="summary"?"Conferma":"Richiesta_"+(b.paymentRequest.kind==="deposit"?"acconto":"saldo");
   text=summaryText(b);html=summaryHTML(b)
  }else return notify("Documento non disponibile");
  if(action==="emailDoc")return await HC.call("email",{subject:title.replaceAll("_"," "),text});
  const filename="HostClick_"+title+".pdf";
  const bytes=window.StatsPDF.document(text,type==="receipt");
  if(!bytes){notify("Usa la stampa in PDF per conservare i caratteri speciali.");return nativePrint(html,filename)}
  let raw="";
  for(let i=0;i<bytes.length;i+=16000)raw+=String.fromCharCode(...bytes.slice(i,i+16000));
  await HC.call("pdf",{filename,base64:btoa(raw),share:action==="shareDoc"})
 }catch(e){notify("Documento non inviato. "+e.message)}
}
function showReceipt(r){
 const key=`data-id="${esc(r.id)}"`;
 openModal("Ricevuta "+C.receiptNumbers(state.receipts)[r.id],receiptHTML(r)+
  '<div class="summary-actions">'+fileActions("receipt",key)+(r.cancelled?"":button("Modifica","edit24","small",key)+button("Annulla ricevuta","cancel24","small",key))+button("Elimina","delete24","danger",key)+'</div>')
}
function archivedReceiptForm(r,fresh=false,source){const money=n=>receiptMoney(r,n);
 const b=C.receiptDetails(state,r);
 openModal(fresh?"Nuova ricevuta":"Modifica ricevuta "+C.receiptNumbers(state.receipts)[r.id],`<form id="archiveForm">
 <p class="notice">Questa ricevuta è archiviata indipendentemente dal calendario. Le modifiche non creano una nuova prenotazione.</p>
 <div class="formgrid">
 ${field("Data ricevuta","receiptDate",input("receiptDate",r.date,"date","readonly"),true)}
 ${field("Nome struttura in ricevuta","receiptTitle",input("receiptTitle",r.structureName,"text",'required maxlength="200"'),true)}${field("Titolare ricevuta","receiptOwner",input("receiptOwner",r.owner,"text",'required maxlength="200"'),true)}
 ${field("Indirizzo ricevuta","receiptAddress",input("receiptAddress",r.address,"text",'maxlength="300"'),true)}
 ${field("Nome e cognome","name",input("name",b.name,"text",'required maxlength="200"'),true)}
 ${field("Camera / unità","room",select("room",roomOptions(r.propertyId),b.room))}
 ${field("Numero notti","nights",input("nights",C.nights(b),"text","readonly"))}
 ${field("Ingresso","checkIn",input("checkIn",b.in,"date","required"))}
 ${field("Uscita","checkOut",input("checkOut",b.out,"date","required"))}
 ${field("Ospiti totali","guests",input("guests",b.guests,"number",'min="1" max="100" step="1" required'))}
 ${field("Ospiti esenti","exempt",input("exempt",b.exempt,"number",'min="0" max="100" step="1" required'))}
 ${field("Tassa di soggiorno","taxEnabled",select("taxEnabled",[["true","Applica tassa di soggiorno"],["false","Non applicare tassa di soggiorno"]],String(b.taxEnabled!==false)),true,"Se disattivata, la prenotazione è esclusa dai conteggi della tassa (anche esenti), ma resta nelle statistiche economiche.")}
 ${field("Importo soggiorno ("+(r.currency||C.currencyCode())+")","amount",input("amount",decimal(b.amount),"number",'min="0" max="10000000" step="0.01" required'),true)}
 </div><div class="summary" id="archiveSummary"></div><div class="error" id="formError" role="alert"></div><div class="modal-footer">${button("Annulla","close")}<button class="btn primary" type="submit">${fresh?"Emetti ricevuta":"Salva ricevuta"}</button></div></form>`);
 const val=i=>$(i).value;
 const read=()=>({...b,name:val("name").trim(),room:val("room"),in:val("checkIn"),out:val("checkOut"),guests:Number(val("guests")),exempt:Number(val("exempt")),taxEnabled:val("taxEnabled")==="true",amount:C.cents(val("amount"))});
 function refresh(){const x=read(),cal=C.calculate(x);$("nights").value=Number.isFinite(C.nights(x))&&C.nights(x)>0?C.nights(x):"—";$("archiveSummary").innerHTML=`<div class="row"><span>Tassa di soggiorno</span><b>${money(cal.tax)}</b></div><div class="row total"><span>Totale ricevuta</span><b>${money(C.cents(val("paid24"))+cal.tax)}</b></div>`}
 $("archiveForm").addEventListener("input",e=>{if(e.target.id==="room")$("receiptAddress").value=unit(r.propertyId,val("room"))?.address??val("receiptAddress");refresh()});
 const others=state.receipts.filter(d=>r.originId&&d.originId===r.originId&&!d.cancelled&&d.id!==r.id);
 const form=$("archiveForm");
 form.querySelector(".formgrid").insertAdjacentHTML("beforeend",
 field("Tipo","kind24",select("kind24",["Acconto","Saldo","Totale","Personalizzato"],r.kind||"Totale"))+
 field("Importo documentato esclusa tassa","paid24",input("paid24",decimal(r.paidAmount??b.amount),"number",'min="0.01" step="0.01" required'))+
 field("Metodo di pagamento","method24",input("method24",r.payment||""))+
 field("Dati fiscali cliente","tax24",input("tax24",r.fiscal||""))+
 field("Descrizione","desc24",input("desc24",r.description||""))+
 field("Bollo","stamp24",select("stamp24",[["exempt","Non applicare"],["apply","Applica"],["auto","Se dovuto oltre 77,47 €"]],r.stamp?.mode||"exempt"))+
 field("Valore bollo (€)","rate24",input("rate24",decimal(r.stamp?.amount||C.stampRate(prop(r.propertyId))),"number",'min="0" step="0.01"'))+
 field("Identificativo bollo","mark24",input("mark24",r.stamp?.identifier||"")));
 form.insertAdjacentHTML("afterbegin",'<p class="notice">'+caution+' Emetti da un solo dispositivo per evitare numeri duplicati. La tassa è separata. Il bollo non viene aggiunto al totale.</p>'+others.map(d=>'<p>Già emessa '+d.serial+' · '+esc(d.kind||"Totale")+' · '+money(d.paidAmount??d.snapshot.amount)+'</p>').join(""));
 $("kind24").onchange=()=>{
  const k=val("kind24");
  $("paid24").value=k==="Totale"?val("amount"):decimal((k==="Acconto"?source?.deposit:k==="Saldo"?source?.balance:0)||0);
  if(source)$("method24").value=(k==="Acconto"?source.depositMethod:k==="Saldo"?source.balanceMethod:"")||source.method;
  refresh()
 };
 form.onsubmit=async e=>{
  e.preventDefault();
  const submit=form.querySelector("[type=submit]");
  if(submit.disabled||saving)return;
  submit.disabled=true;
  try{
   const x=read(),error=C.validate(x,[],state.properties);
   if(error)throw Error(error);
   if(fresh&&r.date!==issueDay())throw Error("Riapri la ricevuta");
   const paidAmount=C.cents(val("paid24")),kind=val("kind24");
   if(others.some(d=>kind!=="Personalizzato"&&d.kind===kind)||others.reduce((a,d)=>a+(d.paidAmount??d.snapshot.amount),paidAmount)>x.amount)
    throw Error("Importo già documentato o superiore al soggiorno");
   if(others.length&&!confirm("Verifica che gli importi e la tassa non siano già documentati. Continuare?"))return;
   if(val("stamp24")==="auto"&&(r.currency||C.currencyCode())!=="EUR")throw Error("Soglia in euro. Seleziona manualmente il bollo.");
   const next=clone(state),d={...r,kind,paidAmount,snapshot:x,unitLabel:unitName(x),owner:val("receiptOwner").trim(),address:val("receiptAddress").trim(),structureName:val("receiptTitle").trim(),
    fiscal:val("tax24"),description:val("desc24"),payment:val("method24"),revision:(r.revision||0)+1,
    stamp:{...C.receiptStamp(val("stamp24"),paidAmount,C.cents(val("rate24")),val("mark24")),chargeGuest:r.stamp?.chargeGuest??false}};
   if(fresh){
    d.order=Date.now();
    await issueLocal(next,d,next.counters?.[JSON.stringify([d.propertyId,d.date.slice(0,4)])]||0)
   }else{
    next.receipts=next.receipts.map(row=>row.id===d.id?d:row);C.record(next,d,"edit");
    if(!await persist(next))return
   }
   render();showReceipt(d)
  }catch(err){$("formError").textContent=err.message}finally{submit.disabled=false}
 };
 refresh()
}
function receiptCards(){
 const numbers=C.receiptNumbers(state.receipts),q=receiptSearch.trim().toLocaleLowerCase("it-IT");
 const numeric=q.match(/^(?:n[.°]?\s*)?0*(\d+)(?:\s*\/\s*(\d{4}))?$/i);
 const found=state.receipts.filter(r=>r.propertyId===receiptProperty&&r.date.startsWith(year24)&&(!from24||r.date>=from24)&&(!to24||r.date<=to24))
 .sort((a,b)=>b.date.localeCompare(a.date)||b.serial-a.serial)
 .filter(r=>{
  if(numeric)return (r.serial===Number(numeric[1])&&(!numeric[2]||r.date.startsWith(numeric[2])))||q===r.date.slice(0,4);
  const b=C.receiptDetails(state,r);
  return [b.name,numbers[r.id],r.date,r.unitLabel||unitName(b)].join(" ").toLocaleLowerCase("it-IT").includes(q)
 });
 return found.length?found.map(r=>{let b=C.receiptDetails(state,r);return `<article class="card"><div class="row spread"><div><h3>${r.cancelled?"Annullata":"Emessa"} · Ricevuta n. ${numbers[r.id]}${r.kind?" · "+esc(r.kind):""}</h3><p class="smalltext muted" style="margin-top:4px">${esc(b.name)} · ${esc(r.unitLabel??unitName(b))} · ${fmt(r.date)}</p>${r.bookingId===null&&!r.originId?'<span class="chip">Manuale</span>':""}</div><span class="amount">${receiptMoney(r,r.paidAmount??C.calculate(b).total)}</span></div><div class="booking-actions">${button("Apri","viewReceipt","small",`data-id="${esc(r.id)}"`)}</div></article>`}).join(""):emptyBox("Nessuna ricevuta",state.receipts.some(r=>r.propertyId===receiptProperty)?"Nessun risultato per questa ricerca.":"Emetti le ricevute dal registro delle prenotazioni.",button("Apri registro","goRegister","small primary"))}
function receipts(){return heading("Ricevute",esc(prop(receiptProperty).name)+" · "+state.receipts.filter(r=>r.propertyId===receiptProperty).length+" ricevute emesse")+propertySwitcher(receiptProperty,"receiptsProperty")+button("Nuova ricevuta","new24","primary")+`<div class="formgrid">${field("Anno","year24",select("year24",[["","Tutti"],...new Set(state.receipts.map(r=>r.date.slice(0,4)))],year24))}${field("Dal","from24",input("from24",from24,"date"))}${field("Al","to24",input("to24",to24,"date"))}</div><input class="search" id="receiptSearch" type="search" value="${esc(receiptSearch)}" placeholder="Cerca nome o numero progressivo…" aria-label="Cerca ricevute"><div id="receiptList">${receiptCards()}</div>`}
function bar(label,value,max,extra="",format=money){const percent=max>0?Math.max(0,Math.min(100,value/max*100)):0;if(!extra)extra=" · "+sharePercent(value,max);return `<div class="bar-row"><div class="row spread"><span>${esc(label)}</span><strong>${format(value)}${extra}</strong></div><div class="bar" role="img" aria-label="${esc(label)}: ${format(value)}"><i style="width:${percent}%"></i></div></div>`}
const EX=LANG==="en"?{
 title:"Expenses",new:"+ Expense",manage:"Manage categories",addCategory:"+ Category",category:"Category",categories:"Expense categories",name:"Category name",date:"Expense date",amount:"Amount",notes:"Notes (optional)",noteHint:"Internal notes, not included in the PDF.",property:"Property",total:"Total expenses",entries:"Recorded expenses",noEntries:"No expenses in this period",noEntriesHelp:"Add a cost or select another period.",byCategory:"Expenses by category",result:"Net after expenses",revenue:"Net accommodation",calc:"Estimated result: net accommodation less recorded expenses. Tourist tax is excluded; this is not cash flow or taxable profit.",dateBasis:"Expenses are counted by the recorded expense date.",edit:"Edit",del:"Delete",restore:"Restore",archive:"Archive",archived:"Archived",uncat:"No active expense categories",uncatHelp:"Create or restore a category to record an expense.",add:"Add",save:"Save",cancel:"Cancel",dateFrom:"From",dateTo:"To (inclusive)",day:"Day",week:"Week",month:"Month",year:"Year",dates:"Dates",costNew:"New expense",costEdit:"Edit expense",catNew:"New category",catEdit:"Rename category",invalid:"Check property, category, date and amount.",invalidName:"Enter a unique category name.",saved:"Expense saved",deleted:"Expense deleted",catSaved:"Category saved",catDeleted:"Category deleted",catArchived:"Category archived",catRestored:"Category restored",deleteExpense:"Delete this expense? Statistics will be updated.",deleteCategory:"Delete this unused category?",archiveCategory:"This category is used by existing expenses. Archive it? The expenses and statistics will be retained.",inUse:"Existing expenses are retained when a category is archived.",noBreakdown:"No expenses recorded in the selected period.",cannotRemoveProperty:"This property has recorded expenses. Delete or move those expenses first.",fault:"Restore local data before editing expenses.",allCategories:"All categories",costs:"Costs"
}:{
 title:"Costi",new:"+ Spesa",manage:"Gestisci categorie",addCategory:"+ Categoria",category:"Categoria",categories:"Categorie di costo",name:"Nome categoria",date:"Data spesa",amount:"Importo",notes:"Note (facoltative)",noteHint:"Note interne, non incluse nel PDF.",property:"Struttura",total:"Totale costi",entries:"Spese registrate",noEntries:"Nessun costo nel periodo",noEntriesHelp:"Aggiungi una spesa oppure seleziona un altro periodo.",byCategory:"Costi per categoria",result:"Netto dopo i costi",revenue:"Netto soggiorni",calc:"Risultato stimato: netto dei soggiorni meno i costi registrati. Tassa di soggiorno esclusa; non è il flusso di cassa né l'utile fiscale.",dateBasis:"I costi sono conteggiati in base alla data della spesa registrata.",edit:"Modifica",del:"Elimina",restore:"Riattiva",archive:"Archivia",archived:"Archiviata",uncat:"Nessuna categoria di costo attiva",uncatHelp:"Crea o riattiva una categoria per inserire una spesa.",add:"Aggiungi",save:"Salva",cancel:"Annulla",dateFrom:"Dal",dateTo:"Al (incluso)",day:"Giorno",week:"Settimana",month:"Mese",year:"Anno",dates:"Date",costNew:"Nuova spesa",costEdit:"Modifica spesa",catNew:"Nuova categoria",catEdit:"Rinomina categoria",invalid:"Controlla struttura, categoria, data e importo.",invalidName:"Inserisci un nome categoria non duplicato.",saved:"Spesa salvata",deleted:"Spesa eliminata",catSaved:"Categoria salvata",catDeleted:"Categoria eliminata",catArchived:"Categoria archiviata",catRestored:"Categoria riattivata",deleteExpense:"Eliminare questa spesa? Le statistiche verranno aggiornate.",deleteCategory:"Eliminare questa categoria senza spese associate?",archiveCategory:"Questa categoria contiene spese. Archiviarla? Le spese e le statistiche saranno conservate.",inUse:"Le spese già registrate rimangono quando archivi una categoria.",noBreakdown:"Nessun costo registrato nel periodo selezionato.",cannotRemoveProperty:"Questa struttura contiene costi registrati. Elimina o sposta prima le spese.",fault:"Ripristina i dati locali prima di modificare i costi.",allCategories:"Tutte le categorie",costs:"Costi"
};
let costProperty=state.properties[0]?.id||"",costMode="month",costAnchor=C.today(),costStart=C.today(),costEnd=C.today(),costFilter="";
function costRange(){if(costMode==="custom")return [costStart,C.addDays(costEnd<costStart?costStart:costEnd,1)];return C.dateRange(costMode,costAnchor)}
function costName(id){return state.costCategories.find(c=>c.id===id)?.name||""}
function costCategoriesOptions(current){return state.costCategories.filter(c=>!c.archived||c.id===current).map(c=>[c.id,c.name+(c.archived?" ("+EX.archived+")":"")])}
function costCards(){
 const [start,end]=costRange(),list=state.expenses.filter(e=>e.propertyId===costProperty&&e.date>=start&&e.date<end&&(!costFilter||e.categoryId===costFilter)).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
 if(!list.length)return emptyBox(EX.noEntries,EX.noEntriesHelp);
 return list.map(e=>`<article class="card expense-entry"><div class="row spread"><div><h3>${esc(costName(e.categoryId))}</h3><span class="smalltext muted">${fmt(e.date)}</span></div><strong class="expense-amount">${money(e.amount)}</strong></div>${e.notes?`<p class="smalltext muted expense-note">${esc(e.notes)}</p>`:""}<div class="row expense-actions">${button(EX.edit,"editExpense","small",`data-id="${esc(e.id)}"`)}${button(EX.del,"deleteExpense","danger small",`data-id="${esc(e.id)}"`)}</div></article>`).join("");
}
function costs(){
 const p=prop(costProperty),[start,end]=costRange(),r=C.costStats(state,start,end,p.id);
 return heading(EX.title,esc(p.name),button(EX.new,"newExpense","primary"))+propertySwitcher(costProperty,"costProperty")+`<div class="card"><h2>${EX.title}</h2>${seg(costMode,"costMode",[["day",EX.day],["week",EX.week],["month",EX.month],["year",EX.year],["custom",EX.dates]])}${costMode==="custom"?`<div class="formgrid">${field(EX.dateFrom,"costStart",input("costStart",costStart,"date"))}${field(EX.dateTo,"costEnd",input("costEnd",costEnd,"date"))}</div>`:periodNav(costMode,start,end,"cost")}<div class="grid" style="margin-top:12px">${stat(EX.total,money(r.total),true)}${stat(EX.entries,num(r.count))}</div><p class="smalltext muted" style="margin-top:8px">${EX.dateBasis}</p></div><div class="card"><div class="row spread"><h2 style="margin:0">${EX.categories}</h2>${button(EX.manage,"expenseCategories","small")}</div><div class="expense-chips">${state.costCategories.filter(c=>!c.archived).map(c=>`<span class="chip">${esc(c.name)}</span>`).join("")||`<span class="smalltext muted">${EX.uncat}</span>`}</div></div><div class="row spread"><h2 class="section-title">${EX.entries}</h2></div>${field(EX.category,"costFilter",select("costFilter",[["",EX.allCategories],...state.costCategories.map(c=>[c.id,c.name])],costFilter))}<div id="costList">${costCards()}</div>`;
}
function expenseCategoryList(){
 if(storageFault){notify(EX.fault);return}
 openModal(EX.categories,`<div class="row spread" style="margin-bottom:14px"><p class="smalltext muted" style="flex:1">${EX.inUse}</p>${button(EX.addCategory,"newCostCategory","primary small")}</div>${state.costCategories.map(c=>`<div class="expense-category-row"><div><b>${esc(c.name)}</b>${c.archived?` <span class="chip">${EX.archived}</span>`:""}</div><div class="row">${button(EX.edit,"editCostCategory","small",`data-id="${esc(c.id)}"`)}${button(c.archived?EX.restore:state.expenses.some(e=>e.categoryId===c.id)?EX.archive:EX.del,c.archived?"restoreCostCategory":"deleteCostCategory","small "+(c.archived?"":"danger"),`data-id="${esc(c.id)}"`)}</div></div>`).join("")}<div class="modal-footer">${button(EX.cancel,"close")}</div>`);
}
function expenseCategoryForm(existing){
 if(storageFault){notify(EX.fault);return}
 openModal(existing?EX.catEdit:EX.catNew,`<form id="costCategoryForm">${field(EX.name,"costCategoryName",input("costCategoryName",existing?.name||"","text",'required maxlength="200"'))}<div id="costCategoryError" class="error" role="alert"></div><div class="modal-footer">${button(EX.cancel,"expenseCategories")}<button class="btn primary" type="submit">${EX.save}</button></div></form>`);
 $("costCategoryForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("costCategoryName").value.trim();if(!name||name.length>200||state.costCategories.some(c=>c.id!==existing?.id&&c.name.trim().toLowerCase()===name.toLowerCase())){$("costCategoryError").textContent=EX.invalidName;return}
 const next=clone(state);if(existing)next.costCategories.find(c=>c.id===existing.id).name=name;else next.costCategories.push({id:id(),name,archived:false});if(await persist(next)){render();expenseCategoryList();notify(EX.catSaved)}});
}
async function deleteOrRestoreCostCategory(category,restore=false){
 if(!category||storageFault)return;const used=state.expenses.some(e=>e.categoryId===category.id);
 if(!restore&&!confirm(used?EX.archiveCategory:EX.deleteCategory))return;
 const next=clone(state);
 if(restore||used)next.costCategories.find(c=>c.id===category.id).archived=!restore;
 else {next.costCategories=next.costCategories.filter(c=>c.id!==category.id);if(costFilter===category.id)costFilter=""}
 if(await persist(next)){render();expenseCategoryList();notify(restore?EX.catRestored:used?EX.catArchived:EX.catDeleted)}
}
function expenseForm(existing){
 if(storageFault){notify(EX.fault);return}
 if(!state.properties.length){addPropertyForm();return}
 const opts=costCategoriesOptions(existing?.categoryId);
 if(!opts.length){openModal(EX.uncat,`<p class="notice">${EX.uncatHelp}</p>${button(EX.manage,"expenseCategories","primary")}`);return}
 const ex=existing||{id:id(),propertyId:costProperty,categoryId:costFilter&&opts.some(([k])=>k===costFilter)?costFilter:opts[0][0],date:C.today(),amount:0,notes:""};
 openModal(existing?EX.costEdit:EX.costNew,`<form id="expenseForm">${field(EX.property,"expenseProperty",select("expenseProperty",propertyOptions(),ex.propertyId))}${field(EX.category,"expenseCategory",select("expenseCategory",opts,ex.categoryId))}<div class="formgrid">${field(EX.date,"expenseDate",input("expenseDate",ex.date,"date","required"))}${field(EX.amount+" ("+C.currencyCode()+")","expenseAmount",input("expenseAmount",existing?decimal(ex.amount):"","number",'min="0.01" max="10000000" step="0.01" inputmode="decimal" required'))}</div>${field(EX.notes,"expenseNotes",`<textarea id="expenseNotes" maxlength="2000">${esc(ex.notes)}</textarea>`,true,EX.noteHint)}<div id="expenseError" role="alert" class="error"></div><div class="modal-footer">${button(EX.cancel,"close")}<button class="btn primary" type="submit">${EX.save}</button></div></form>`);
 $("expenseForm").addEventListener("submit",async e=>{e.preventDefault();const item={id:ex.id,propertyId:$("expenseProperty").value,categoryId:$("expenseCategory").value,date:$("expenseDate").value,amount:C.cents($("expenseAmount").value),notes:$("expenseNotes").value.trim()};
 if(!C.validExpense(item,state)){$("expenseError").textContent=EX.invalid;return}
 const next=clone(state);if(existing)next.expenses=next.expenses.map(x=>x.id===item.id?item:x);else next.expenses.push(item);
 if(await persist(next)){costProperty=item.propertyId;costMode="month";costAnchor=item.date;costFilter="";page="costs";closeModal();render();notify(EX.saved)}});
}
async function deleteExpense(e){if(!e||storageFault||!confirm(EX.deleteExpense))return;const next=clone(state);next.expenses=next.expenses.filter(x=>x.id!==e.id);if(await persist(next)){closeModal();render();notify(EX.deleted)}}
function costStatistics(selected,start,end,t){
 const cx=C.costStats(state,start,end,selected.id),result=t.net-cx.total;
 return `<section class="card expense-summary"><h2>${EX.costs}</h2><div class="grid">${stat(EX.total,money(cx.total))}<div class="stat ${result<0?"expense-loss":"highlight"}"><div class="label">${EX.result}</div><strong>${money(result)}</strong></div></div><p class="notice">${EX.calc} ${EX.dateBasis}</p><h3>${EX.byCategory}</h3>${cx.groups.length?cx.groups.map(g=>bar(g.name,g.amount,cx.total," · "+(cx.total?100*g.amount/cx.total:0).toLocaleString(C.localeCode(),{maximumFractionDigits:1})+"%")).join(""):`<p class="smalltext muted" style="margin-top:8px">${EX.noBreakdown}</p>`}</section>`;
}

const P=LANG==="en"?{
 title:"Booking portals",add:"+ Portal",edit:"Edit",archive:"Archive",restore:"Reactivate",remove:"Delete",archived:"Archived",source:"Portal",direct:"Direct",label:"Portal name",commission:"Commission (%)",vat:"VAT on commission (%)",bank:"Payment fee (%)",fixed:"Fixed charge per booking",save:"Save portal",new:"New portal",invalid:"Check the name and fees. Commission plus VAT cannot exceed 100%. The name must be unique.",done:"Portal saved",note:"Each property has its own portals. Fees are saved with each booking; editing a portal only affects new bookings. Payments are treated as collected by the portal.",formula:"The payment percentage is applied after commission and VAT; the fixed charge is then subtracted. Enter 0 for fees that do not apply.",confirm:"Remove this portal? If used in existing bookings, it will be archived instead.",gone:"Portal updated",none:"No portals configured.",detail:"Breakdown by portal",empty:"No portal bookings in this period.",gross:"Gross",net:"Net",bookingCount:"Bookings",comm:"Commission",vatAmount:"VAT",bankAmount:"Payment fees",fixedAmount:"Fixed charges",adjust:"Manual net adjustment",total:"Total portals",payment:"Portal payment"
}:{
 title:"Portali di prenotazione",add:"+ Portale",edit:"Modifica",archive:"Archivia",restore:"Riattiva",remove:"Elimina",archived:"Archiviato",source:"Portale",direct:"Diretta",label:"Nome del portale",commission:"Commissione (%)",vat:"IVA sulla commissione (%)",bank:"Spese di pagamento (%)",fixed:"Costo fisso per prenotazione",save:"Salva portale",new:"Nuovo portale",invalid:"Controlla nome e costi. Commissione e relativa IVA non possono superare il 100%. Il nome deve essere univoco.",done:"Portale salvato",note:"Ogni struttura ha i propri portali. Le tariffe restano salvate nelle singole prenotazioni: le modifiche valgono per le nuove. Si considera che il pagamento sia riscosso dal portale.",formula:"La percentuale per il pagamento si applica al residuo dopo commissione e IVA; poi si sottrae il costo fisso. Inserisci 0 per i costi non previsti.",confirm:"Rimuovere il portale? Se è presente in prenotazioni rimarrà archiviato.",gone:"Portale aggiornato",none:"Nessun portale configurato.",detail:"Dettaglio per portale",empty:"Nessuna prenotazione da portali nel periodo.",gross:"Lordo",net:"Netto",bookingCount:"Prenotazioni",comm:"Commissioni",vatAmount:"IVA",bankAmount:"Spese di pagamento",fixedAmount:"Costi fissi",adjust:"Differenza netto manuale",total:"Totale portali",payment:"Pagamento del portale"
};
const portalName=b=>C.isPortal(b)?C.portalName(prop(b.propertyId),b.source):P.direct;
const bookingStatusLabel=b=>C.isPortal(b)?portalName(b):(state.preferences.labels?.[C.status(b)]||C.statusLabel(b));
function portalOptions(pid,current){const p=prop(pid);return [["Diretta",P.direct],...p.portals.filter(x=>!x.archived||x.id===current).map(x=>[x.id,x.name+(x.archived?" ("+P.archived+")":"")])]}
function selectedRules(b,existing,pid,source){
 if(existing&&b.propertyId===pid&&b.source===source)return b.rules;
 const r=C.bookingRules(prop(pid),source);
 if(existing&&b.propertyId===pid)for(const k of ["taxRate","taxNights","taxSeason","taxStart","taxEnd"])r[k]=b.rules[k];
 return r;
}
function portalSettings(p){return `<section class="card"><div class="row spread"><h2 style="margin:0">${P.title}</h2>${button(P.add,"newPortal","small primary")}</div><p class="smalltext muted" style="margin:12px 0">${P.note}</p>${p.portals.map(x=>`<div class="unit-setting"><div class="row spread"><h3>${esc(x.name)}</h3>${x.archived?`<span class="chip">${P.archived}</span>`:""}</div><p class="smalltext muted">${P.comm}: ${x.bookingRate}% · ${P.vatAmount}: ${x.vatRate}% · ${P.bankAmount}: ${x.bankRate}% · ${P.fixedAmount}: ${money(x.fixedFee)}</p><div class="row" style="flex-wrap:wrap;margin-top:8px">${button(P.edit,"editPortal","small",`data-id="${esc(x.id)}"`)}${button(x.archived?P.restore:state.bookings.some(b=>b.propertyId===p.id&&b.source===x.id)?P.archive:P.remove,x.archived?"restorePortal":"deletePortal","small "+(x.archived?"":"danger"),`data-id="${esc(x.id)}"`)}</div></div>`).join("")||`<p class="smalltext muted">${P.none}</p>`}</section>`}
function portalForm(portal){
 if(storageFault)return;
 const p=prop(settingsProperty),x=portal||{id:id(),name:"",bookingRate:0,vatRate:0,bankRate:0,fixedFee:0,archived:false};
 const attrs='min="0" max="100" step="0.01" required';
 openModal(portal?P.edit+" · "+esc(x.name):P.new,`<form id="portalForm">${field(P.label,"portalName",input("portalName",x.name,"text",'required maxlength="100" placeholder="Airbnb, Expedia, Vrbo…"'))}<div class="formgrid">${field(P.commission,"portalRate",input("portalRate",x.bookingRate,"number",attrs))}${field(P.vat,"portalVat",input("portalVat",x.vatRate,"number",attrs))}${field(P.bank,"portalBank",input("portalBank",x.bankRate,"number",attrs))}${field(P.fixed+" ("+C.currencyCode()+")","portalFixed",input("portalFixed",decimal(x.fixedFee),"number",'min="0" max="10000000" step="0.01" required'))}</div><p class="notice">${P.formula}</p><div id="portalError" class="error" role="alert"></div><div class="modal-footer">${button(LANG==="en"?"Cancel":"Annulla","close")}<button class="btn primary" type="submit">${P.save}</button></div></form>`);
 $("portalForm").addEventListener("submit",async e=>{e.preventDefault();const n={...x,name:$("portalName").value.trim(),bookingRate:Number($("portalRate").value),vatRate:Number($("portalVat").value),bankRate:Number($("portalBank").value),fixedFee:C.cents($("portalFixed").value)};if(!C.validPortal(n)||p.portals.some(q=>q.id!==n.id&&q.name.trim().toLowerCase()===n.name.toLowerCase())){$("portalError").textContent=P.invalid;return}const next=clone(state),q=next.properties.find(k=>k.id===p.id);if(portal)q.portals=q.portals.map(k=>k.id===n.id?n:k);else q.portals.push(n);if(n.id==="Booking")for(const k of ["bookingRate","vatRate","bankRate"])q.rules[k]=n[k];if(await persist(next)){closeModal();render();notify(P.done)}});
}
async function deleteOrRestorePortal(portal,restore){
 if(storageFault||!portal)return;
 const p=prop(settingsProperty),used=state.bookings.some(b=>b.propertyId===p.id&&b.source===portal.id);
 if(!restore&&!confirm(P.confirm))return;
 const next=clone(state),q=next.properties.find(k=>k.id===p.id);
 if(restore||used)q.portals=q.portals.map(x=>x.id===portal.id?{...x,archived:!restore}:x);
 else q.portals=q.portals.filter(x=>x.id!==portal.id);
 if(await persist(next)){render();notify(P.gone)}
}
function portalStatistics(portals,t){
 return `<div class="card"><h2>${P.detail}</h2>${!portals.length?`<p class="smalltext muted">${P.empty}</p>`:portals.map(a=>`<div class="unit-setting"><h3>${esc(a.name)} · ${num(a.count)} ${P.bookingCount.toLowerCase()}</h3>${bar(P.gross,a.gross,t.bookingGross)}${bar(P.net,a.net,t.bookingGross)}<table class="data-table"><tbody>${[[P.comm,a.commission],[P.vatAmount,a.vat],[P.bankAmount,a.bank],[P.fixedAmount,a.fixed],[P.adjust,a.net-(a.gross-a.commission-a.vat-a.bank-a.fixed)]].map(([l,v])=>`<tr><td>${l}</td><td>${money(v)}</td></tr>`).join("")}</tbody></table></div>`).join("")}</div>`;
}

const payL={"method": "Metodo", "deposit": "Acconti", "balance": "Saldi", "total": "Totale", "pct": "% incassi", "all": "Tutte le camere", "room": "Camera / unità", "title": "Incassi effettivi · per data di pagamento", "note": "Solo prenotazioni dirette, per data di incasso. Portali e tassa di soggiorno restano separati.", "undated": "Incassi senza data (tutti i periodi)", "undatednote": "Gli importi storici senza data non sono attribuiti a un periodo. Apri la prenotazione e inserisci la data effettiva.", "stay": "Pagamenti diretti · per periodo di soggiorno", "staynote": "Acconti e saldi ripartiti per notte, come le altre statistiche del soggiorno. Non sono movimenti di cassa.", "csv": "Esporta CSV incassi", "days": "Periodo di soggiorno", "actual": "Data incasso", "missing": "Senza data", "property": "Struttura", "period": "Periodo", "portal": "Portali", "tax": "Tassa di soggiorno", "gross": "Lordo", "net": "Netto"};
function sharePercent(value,total){
 return (total>0&&Number.isFinite(value)?value*100/total:0).toLocaleString("it-IT",{maximumFractionDigits:1})+"%"
}
function paymentTable(report,showPercent=true){
 const rows=C.DIRECT_METHODS.map(m=>{const d=report.depositMethods[m]||0,b=report.balanceMethods[m]||0,total=d+b;return `<tr><td>${esc(m)}</td><td>${money(d)}</td><td>${money(b)}</td><td><b>${money(total)}</b></td>${showPercent?`<td>${report.received?(total/report.received*100).toLocaleString(C.localeCode(),{maximumFractionDigits:1}):"0"}%</td>`:""}</tr>`}).join("");
 return `<div class="table-scroll"><table class="data-table payment-table"><thead><tr><th>${payL.method}</th><th>${payL.deposit}</th><th>${payL.balance}</th><th>${payL.total}</th>${showPercent?`<th>${payL.pct}</th>`:""}</tr></thead><tbody>${rows}<tr><td><b>${payL.total}</b></td><td><b>${money(report.deposit)}</b></td><td><b>${money(report.balance)}</b></td><td><b>${money(report.received)}</b></td>${showPercent?`<td>${report.received?"100":"0"}%</td>`:""}</tr></tbody></table></div>`;
}
function paymentChart(report){
 const max=report.received;
 return `<div class="pay-legend"><span><i class="pay-swatch deposit"></i>${payL.deposit}</span><span><i class="pay-swatch balance"></i>${payL.balance}</span></div>`+C.DIRECT_METHODS.map(m=>{const d=report.depositMethods[m]||0,b=report.balanceMethods[m]||0;return `<div class="bar-row"><div class="row spread"><span>${esc(m)}</span><strong>${money(d+b)} · ${sharePercent(d+b,max)}</strong></div><div class="pay-track" role="img" aria-label="${esc(m)}: ${money(d)} / ${money(b)}"><i class="deposit" style="width:${max?d/max*100:0}%"></i><i class="balance" style="width:${max?b/max*100:0}%"></i></div></div>`}).join("");
}
function directPaymentStatistics(selected,start,end,t,rooms){
 if(paymentRoom&&!selected.units.some(u=>u.id===paymentRoom))paymentRoom="";
 const report=C.paymentStats(state.bookings,start,end,selected,paymentRoom);
 const stay=paymentRoom?rooms[paymentRoom]:t;
 return `<div class="card"><h2>${payL.title}</h2><p class="smalltext muted">${payL.note}</p>
 ${field(payL.room,"paymentRoom",select("paymentRoom",[["",payL.all],...selected.units.map(u=>[u.id,u.name])],paymentRoom))}
 ${paymentTable(report.dated)}${paymentChart(report.dated)}
 <div class="row" style="margin-top:12px">${button(payL.csv,"savePaymentsCSV","small")}</div>
 ${report.undated.received?`<div class="subsection"><h3>${payL.undated}</h3><p class="notice">${payL.undatednote}</p>${paymentTable(report.undated,false)}</div>`:""}
 <div class="subsection"><h3>${payL.stay}</h3><p class="smalltext muted">${payL.staynote}</p>${paymentTable(stay)}</div></div>`;
}
function paymentCSV(){
 const [start,end]=currentStatsRange(),selected=prop(statsProperty);
 if(paymentRoom&&!selected.units.some(u=>u.id===paymentRoom))paymentRoom="";
 const p=C.paymentStats(state.bookings,start,end,selected,paymentRoom);
 const stay=C.stats(state.bookings,start,end,selected),t=paymentRoom?stay.rooms[paymentRoom]:stay.total;
 const number=v=>(v/100).toFixed(2).replace(".",C.localeCode()==="it-IT"?",":".");
 const rows=[[payL.property,selected.name],[payL.room,paymentRoom?selected.units.find(u=>u.id===paymentRoom).name:payL.all],[payL.period,start,C.addDays(end,-1)],["Tipo",payL.method,payL.deposit,payL.balance,payL.total]];
 for(const [label,r] of [[payL.actual,p.dated],[payL.missing,p.undated],[payL.days,t]])for(const m of C.DIRECT_METHODS){const d=r.depositMethods[m]||0,b=r.balanceMethods[m]||0;rows.push([label,m,number(d),number(b),number(d+b)])}
 rows.push([payL.days,payL.portal+" "+payL.gross,"","",number(t.bookingGross)],[payL.days,payL.portal+" "+payL.net,"","",number(t.bookingNet)],[payL.days,payL.tax,"","",number(t.tax)]);
 const quote=v=>{let s=String(v??"");if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 return "\uFEFF"+rows.map(r=>r.map(quote).join(";")).join("\r\n");
}
async function legacyExportStatsCSV(){
 try{const [start,end]=currentStatsRange(),p=prop(statsProperty),r=C.stats(state.bookings,start,end,p),cash=C.paymentStats(state.bookings,start,end,p,paymentRoom);
 const T=guestT,fmt=x=>(x/100).toFixed(2),keys=["gross","net","direct","bookingGross","commission","vat","bank","fixed","bookingNet","deposit","balance","received","due","tax"],counts=["count","n","guests","paying","exempt","payingNights","exemptNights","taxableNights"];
 const rows=[[T("Struttura","Property"),p.name],[T("Periodo","Period"),start,C.addDays(end,-1)],[T("Camera","Room"),...keys,"ADR",...counts]];
 for(const [label,x] of [[T("Totale","Total"),r.total],...p.units.map(u=>[u.name,r.rooms[u.id]])])rows.push([label,...keys.map(k=>fmt(x[k])),fmt(x.n?x.gross/x.n:0),...counts.map(k=>x[k])]);
 rows.push([], [T("Incassi per data","Cash by date"),"Acconto / Deposit","Saldo / Balance","Totale / Total"]);
 for(const m of C.DIRECT_METHODS){const d=cash.dated.depositMethods[m]||0,b=cash.dated.balanceMethods[m]||0;rows.push([m,fmt(d),fmt(b),fmt(d+b)])};
 const quote=v=>{let s=String(v??"");if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 await HC.call("csv",{filename:"HostClick_statistiche_"+start+".csv",text:"\uFEFF"+rows.map(r=>r.map(quote).join(";")).join("\r\n")});
 }catch(e){notify(e.message)}
}
async function exportPaymentsCSV(){try{await HC.call("csv",{filename:"HostClick_incassi_"+currentStatsRange()[0]+".csv",text:paymentCSV()})}catch(e){notify(e.message)}}

function currentStatsRange(){let [start,end]=statsMode==="custom"?[customStart,C.addDays(customEnd,1)]:C.dateRange(statsMode,statsAnchor);if(end<=start)end=C.addDays(start,1);return [start,end]}
function filteredReport(){
 const [start,end]=currentStatsRange(),properties=state.properties.filter(p=>statsAll||p.id===statsProperty),units=properties.flatMap(p=>p.units.filter(u=>!paymentRoom||u.id===paymentRoom));
 const bookings=state.bookings.filter(b=>properties.some(p=>p.id===b.propertyId)&&(!paymentRoom||b.room===paymentRoom));
 const add=(a,b)=>{for(const [k,v] of Object.entries(b)){if(typeof v==="number")a[k]=(a[k]||0)+v;else if(v&&typeof v==="object"&&!Array.isArray(v))add(a[k]||(a[k]={}),v)}return a};
 let t={},rooms={},portals=Object.create(null),cash={},undated={},costs={total:0,count:0,groups:[],items:[]};
 for(const p of properties){const q={...p,units:p.units.filter(u=>!paymentRoom||u.id===paymentRoom)},bs=bookings.filter(b=>b.propertyId===p.id);const x=C.stats(bs,start,end,q);add(t,x.total);Object.assign(rooms,x.rooms);const pay=C.paymentStats(bs,start,end,p,paymentRoom);add(cash,pay.dated);add(undated,pay.undated);
 for(const a of x.portals){const v=portals[a.name]||(portals[a.name]={name:a.name});add(v,a)}

 if(!paymentRoom){const c=C.costStats(state,start,end,p.id);costs.total+=c.total;costs.count+=c.count;costs.groups.push(...c.groups);costs.items.push(...c.items)} }

 const list=Object.values(portals),direct=cash,net=list.reduce((n,p)=>n+p.net,0),gross=list.reduce((n,p)=>n+p.gross,0);
 return {start,end,properties,units,t,rooms,list,direct,net,gross,total:t.direct+net,undated,costs};
}
function statistics(){
 const r=filteredReport(),{start,end,t,direct}=r,T=guestT;
 return heading(T("Statistiche","Statistics"),"")+`<div class="card">${field(T("Struttura","Property"),"statsScope",select("statsScope",[["",T("Tutte le strutture","All properties")],...propertyOptions()],statsAll?"":statsProperty))}${field(payL.room,"paymentRoom",select("paymentRoom",[["",payL.all],...r.properties.flatMap(p=>p.units.map(u=>[u.id,p.name+" · "+u.name]))],paymentRoom))}${seg(statsMode,"statsMode",[["day",T("Giorno","Day")],["week",T("Settimana","Week")],["month",T("Mese","Month")],["year",T("Anno","Year")],["custom",T("Date","Dates")]])}${statsMode==="custom"?`<div class="formgrid">${field(T("Dal","From"),"customStart",input("customStart",customStart,"date"))}${field(T("Al","To"),"customEnd",input("customEnd",customEnd,"date"))}</div>`:periodNav(statsMode,start,end,"stats")}<div class="row">${button("Salva PDF","saveStatsPDF","small")}${button("Condividi PDF","shareStatsPDF","small")}${button("CSV","saveStatsCSV","small")}</div></div>
 <div class="grid statsgrid">${stat(T("Totale generale · diretti + netto OTA","Total · direct + net OTA"),money(r.total),true)}${stat(T("Media notte lordo","Gross ADR"),money(t.n?Math.round(t.gross/t.n):0))}${stat(T("Media notte netto","Net ADR"),money(t.n?Math.round(t.net/t.n):0))}</div><p class="smalltext muted">${T("Prezzi medi e notti per soggiorno, non per data incasso.","ADR and nights are based on stay dates.")}</p>
 <div class="card">${stat("Diretti per soggiorno",money(t.direct))}${stat("Già incassato sui soggiorni",money(t.received))}<h2>${payL.title} · ${money(direct.received)}</h2>${paymentTable(direct)}${paymentChart(direct)}${r.undated.received?`<p class="notice">${payL.undated}: ${money(r.undated.received)}</p>`:""}</div>
 <div class="card"><h2>${T("Portali","Portals")} · ${money(r.net)}</h2><table class="data-table"><thead><tr><th>OTA</th><th>${payL.gross}</th><th>${payL.net}</th></tr></thead><tbody>${r.list.map(p=>`<tr><td>${esc(p.name)}</td><td>${money(p.gross)}</td><td>${money(p.net)}</td></tr>`).join("")}<tr><td>${payL.total}</td><td>${money(r.gross)}</td><td>${money(r.net)}</td></tr></tbody></table>${portalStatistics(r.list,t)}</div>
 <div class="card"><h2>${T("Ripartizione ricavi","Payment sources")}</h2>${bar(T("Diretti","Direct"),t.direct,r.total)}${bar("OTA",r.net,r.total)}</div><div class="card"><h2>${T("Soggiorni","Stays")}</h2>${stat(T("Notti vendute","Nights sold"),num(t.n))}${stat(T("Occupazione","Occupancy"),r.units.length?Math.round(100*t.n/(r.units.length*(C.dateNumber(end)-C.dateNumber(start))))+"%":"0%")}${stat(T("Da incassare diretti","Direct outstanding"),money(t.due))}</div>
 <div class="card"><h2>${T("Spese","Expenses")}</h2>${paymentRoom?T("Spese registrate per struttura, non per camera.","Expenses are property-level, not room-level."):stat(T("Totale spese","Total expenses"),money(r.costs.total))}</div>
 <div class="card"><h2>${payL.tax}</h2>${stat(T("Ospiti tassabili","Taxable guests"),num(t.paying))}${stat(T("Pernottamenti tassabili","Taxable nights"),num(t.taxableNights))}${stat(payL.total,money(t.tax))}${stat("Ospiti esenti",num(t.exempt))}${stat("Pernottamenti esenti",num(t.exemptNights))}${stat("Prezzo medio per notte",money(t.n?Math.round(t.gross/t.n):0))}</div>`;
}
async function exportStatsCSV(){try{const r=filteredReport(),quote=v=>'"'+String(v??"").replace(/^[=+@\-]/,"'$&").replace(/"/g,'""')+'"';await HC.call("csv",{filename:"HostClick_statistiche_"+r.start+".csv",text:"\uFEFF"+reportRows(r).map(row=>row.map(quote).join(";")).join("\r\n")})}catch(e){notify(e.message)}}
function reportRows(r){const T=guestT;return [[T("Periodo","Period"),r.start,C.addDays(r.end,-1)],[T("Criterio","Basis"),statsBasis],[T("Strutture","Properties"),r.properties.map(p=>p.name).join(", ")],[T("Camere","Rooms"),r.units.map(u=>u.name).join(", ")],[T("Totale generale","Total"),money(r.total)],["ADR lordo",money(r.t.n?r.t.gross/r.t.n:0)],["ADR netto",money(r.t.n?r.t.net/r.t.n:0)],[payL.method,payL.deposit,payL.balance,payL.total,payL.pct],...C.DIRECT_METHODS.map(m=>{const d=r.direct.depositMethods[m]||0,b=r.direct.balanceMethods[m]||0;return [m,money(d),money(b),money(d+b),sharePercent(d+b,r.direct.received)]}),["Incassi per data pagamento",money(r.direct.received)],["Senza data (tutti i periodi)",money(r.undated.received)],["Diretti per soggiorno",money(r.t.direct),sharePercent(r.t.direct,r.total)],["OTA netto",money(r.net),sharePercent(r.net,r.total)],["Incassato sui soggiorni",money(r.t.received)],["Da incassare sui soggiorni",money(r.t.due)],["OTA",payL.gross,"Commissioni",payL.net,"% lordo OTA","% netto su lordo OTA"],...r.list.map(p=>[p.name,money(p.gross),money(p.commission),money(p.net),sharePercent(p.gross,r.gross),sharePercent(p.net,r.gross)]),[payL.tax,money(r.t.tax)],["Ospiti tassabili",r.t.paying],["Notti tassabili",r.t.taxableNights],["Ospiti esenti",r.t.exempt],["Pernottamenti esenti",r.t.exemptNights],["Prezzo medio",money(r.t.n?Math.round(r.t.gross/r.t.n):0)],["Notti",r.t.n],["Spese",paymentRoom?"N/A":money(r.costs.total)]]}
function createStatsPDF(){const r=filteredReport();return {bytes:window.StatsPDF.simple(reportRows(r)),filename:"HostClick_statistiche_"+r.start+".pdf"}}
async function exportStatsPDF(share){try{const report=createStatsPDF();let raw="";for(let i=0;i<report.bytes.length;i+=16000)raw+=String.fromCharCode(...report.bytes.slice(i,i+16000));await HC.call("pdf",{filename:report.filename,base64:btoa(raw),share})}catch(e){notify(e.message)}}
async function nativeWhatsApp(text){try{await HC.call("whatsapp",{text})}catch(e){notify(e.message)}}
async function nativePrint(html,filename){
 const css="body{font-family:-apple-system,Arial,sans-serif;font-size:12px;color:#172321;margin:0} .receipt{max-width:100%;margin:0 auto} .receipt-head{text-align:center;border-bottom:1px solid #ccc;padding-bottom:10px} .receipt-logo{max-width:90px;max-height:70px} h2{font-size:20px;margin:6px} h3{font-size:15px;margin-top:16px} p{margin:4px 0} .receipt-meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0} table{width:100%;border-collapse:collapse} td{border-bottom:1px solid #ddd;padding:7px 0} td:last-child{text-align:right} .receipt-total{background:#e8efeb;padding:10px;font-weight:bold;display:flex;justify-content:space-between} .terms{white-space:pre-wrap} .receipt-footer{font-size:10px;color:#555;margin-top:15px}";
 try{await HC.call("printHTML",{filename,html:"<!doctype html><meta charset=utf-8><style>"+css+"</style>"+html})}catch(e){notify(e.message)}
}
function planCard(){return HC.initial.appleStore?storeKitCard():subscriptionCard()}
function globalSettings(){const prefs=state.preferences;return `<section class="card"><h2>Preferenze generali</h2><form id="globalForm">${field("Lingua / Language","language",select("language",[["it","Italiano"],["en","English"]],LANG))}${field("Valuta importi","currency",select("currency",C.CURRENCIES,prefs.currency),true,"Con prenotazioni o costi la valuta resta bloccata. Le ricevute mantengono la valuta originale.")}<h3 style="margin:12px 0">Colori calendario</h3><div class="formgrid">${[["booking","Portali"],["paid","Saldato"],["deposit","Acconto"],["unpaid","Non pagato"]].map(([k,l])=>field(l,"name-"+k,input("name-"+k,prefs.labels?.[k]||"","text",'maxlength="35"'))+field(l,"color-"+k,input("color-"+k,prefs.colors[k],"color"))).join("")}</div>${button("Ripristina nomi e colori","reset24")}<button class="btn primary" type="submit">Salva preferenze</button></form></section>`}
function readPreferences(next){
 if(!state.bookings.length&&!state.expenses.length)next.preferences.currency=$("currency").value;
 next.preferences.language=$("language").value;
 next.preferences.labels=Object.fromEntries(Object.keys(C.settingsDefaults().colors).map(k=>[k,$("name-"+k).value.trim()]));
 for(const k of Object.keys(next.preferences.colors))next.preferences.colors[k]=$("color-"+k).value;
}
async function savePropertySettings(withPreferences){
 if(storageFault){$("settingsError").textContent="Dati locali non accessibili: ripristina esplicitamente un backup prima di salvare.";return}const next=clone(state),s={taxRate:C.cents($("taxRate").value),taxNights:Number($("taxNights").value),bookingRate:prop(settingsProperty).rules.bookingRate,vatRate:prop(settingsProperty).rules.vatRate,bankRate:prop(settingsProperty).rules.bankRate,taxSeason:$("taxSeason").value==="true",taxStart:$("taxStart").value,taxEnd:$("taxEnd").value};const p=next.properties.find(p=>p.id===settingsProperty);const owner=$("owner").value.trim(),name=$("propertyName").value.trim(),title=$("receiptTitle").value.trim();if(!C.validSettings(s)||!owner||!name||!title){$("settingsError").textContent="Controlla i valori delle impostazioni.";return}const mode=p.payment.depositMode,payment={iban:C.normalizeIBAN($("paymentIban").value),payee:$("paymentPayee").value.trim(),depositMode:mode,depositValue:p.payment.depositValue,deadlineHours:Number($("paymentHours").value),conditions:$("paymentConditions").value.trim()};
 if(!C.validPayment(payment)||(payment.iban&&!payment.payee)){$("settingsError").textContent="Controlla IBAN, intestatario, importo acconto e scadenza.";return}

 p.checkInTime=$("propertyCheckIn").value;p.checkOutTime=$("propertyCheckOut").value;
 p.quoteConditions=$("propertyQuoteConditions").value.trim();p.payment=payment;p.rules=C.rules(s);p.owner=owner;p.name=name;p.receiptTitle=title;p.units=p.units.map((u,i)=>({...u,name:$("unitName"+i).value.trim(),address:$("unitAddress"+i).value.trim()}));if(p.units.some(u=>!u.name||!u.address)){$("settingsError").textContent="Inserisci nome e indirizzo per ogni unità.";return}
 if(withPreferences)readPreferences(next);
 if(!await persist(next))return false;
 render();notify("Impostazioni salvate");return true
}
async function saveBeforeLogout(){
 if(saving||storageFault||cloudApplying)return false;
 if(!cloudDirty)return true;
 const forms=[$("globalForm"),$("settingsForm")].filter(Boolean);
 if(!forms.length||!forms.every(f=>f.reportValidity()))return false;
 if($("settingsForm"))return savePropertySettings(true);
 const next=clone(state);readPreferences(next);if(!await persist(next))return false;
 render();return true
}
function bindGlobal(){const f=$("globalForm");if(!f)return;$("currency").disabled=!!(state.bookings.length||state.expenses.length);f.addEventListener("submit",async e=>{e.preventDefault();if(storageFault){notify("Ripristina prima i dati.");return}if($("currency").value!==state.preferences.currency&&state.receipts.length&&!confirm("Le ricevute manterranno la valuta originale. Nessuna conversione. Continuare?"))return;const next=clone(state);readPreferences(next);if(!await persist(next))return;const l=$("language").value;if(l!==LANG){try{await HC.call("setLanguage",{language:l});}catch(e){notify(e.message)}return}render();notify("Preferenze salvate")})}
function welcome(){return heading("Benvenuto","HostClick Manager · configura il tuo gestionale")+ `<section class="card welcome-card"><img class="welcome-mark" src="./icon-192.png" alt=""><h2>La tua prima struttura</h2><p>Inserisci il nome, l’intestazione e almeno una camera. I pulsanti del menu si attiveranno dopo la configurazione.</p><div style="margin-top:18px">${button("+ Crea struttura","addProperty","primary")}</div></section>`+globalSettings()+planCard()+nativeSettings()}
function safeLogo(p){return p?.logo&&C.validLogo(p.logo)?`<img class="receipt-logo" src="${esc(p.logo)}" alt="">`:""}
function settings(){if(!state.properties.length)return welcome();const p=prop(settingsProperty),s=p.rules;return heading("Impostazioni","Gestione strutture")+planCard()+nativeSettings()+propertySwitcher(settingsProperty,"settingsProperty")+`<section class="card"><div class="row spread"><h2 style="margin:0">Strutture e camere</h2>${button("+ Struttura","addProperty","small")}</div><p class="smalltext muted" style="margin-top:8px">Impostazioni separate per ${esc(p.name)}.</p></section><form id="settingsForm"><div class="settings-columns"><section class="card"><h2>Tassa di soggiorno</h2>${field("Tariffa per persona a notte ("+C.currencyCode()+")","taxRate",input("taxRate",decimal(s.taxRate),"number",'min="0" max="10000" step="0.01" required'))}${field("Massimo notti tassabili","taxNights",input("taxNights",s.taxNights,"number",'min="0" max="366" step="1" required'))}${field("Periodo tassa","taxSeason",select("taxSeason",[["false","Tutto l’anno"],["true","Periodo stagionale"]],String(!!s.taxSeason)))}<div class="formgrid">${field("Inizio (MM-GG)","taxStart",input("taxStart",s.taxStart||"05-01","text",'pattern="[0-9]{2}-[0-9]{2}" maxlength="5" required'))}${field("Fine (MM-GG)","taxEnd",input("taxEnd",s.taxEnd||"10-31","text",'pattern="[0-9]{2}-[0-9]{2}" maxlength="5" required'))}</div></section></div><section class="card"><h2>Riepilogo prenotazioni dirette</h2>${field("IBAN per bonifici","paymentIban",input("paymentIban",p.payment.iban,"text",'maxlength="45" autocomplete="off" autocapitalize="characters" placeholder="Inserisci IBAN"'),true,"Lascia vuoto finché non hai verificato le coordinate.")}${field("Intestatario conto","paymentPayee",input("paymentPayee",p.payment.payee,"text",'maxlength="200"'))}${field("Scadenza predefinita (ore)","paymentHours",input("paymentHours",p.payment.deadlineHours,"number",'min="1" max="720" step="1" required'))}${field("Condizioni di conferma","paymentConditions",`<textarea id="paymentConditions" rows="6" maxlength="5000">${esc(p.payment.conditions)}</textarea>`,true,"Modificabili per questa struttura o per il singolo riepilogo.")}${field(guestT("Condizioni predefinite preventivo","Default quote terms"),"propertyQuoteConditions",`<textarea id="propertyQuoteConditions" rows="5" maxlength="5000">${esc(p.quoteConditions??Q.defaultTerms)}</textarea>`,true)}</section><section class="card"><h2>Intestazione ricevute</h2>${field("Nome struttura","propertyName",input("propertyName",p.name,"text",'required maxlength="200"'))}${field("Nome in ricevuta","receiptTitle",input("receiptTitle",p.receiptTitle,"text",'required maxlength="200"'))}${field("Titolare","owner",input("owner",p.owner,"text",'required maxlength="200"'))}<div class="formgrid">${field("Check-in","propertyCheckIn",input("propertyCheckIn",p.checkInTime,"time","required"))}${field("Check-out","propertyCheckOut",input("propertyCheckOut",p.checkOutTime,"time","required"))}</div><h3 style="margin:12px 0">Logo struttura</h3>${safeLogo(p)}<h3 style="margin:16px 0 10px">Camere e indirizzi</h3>${p.units.map((u,i)=>`<div class="unit-setting">${field("Nome camera / unità","unitName"+i,input("unitName"+i,u.name,"text",'required maxlength="200"'))}${field("Indirizzo in ricevuta","unitAddress"+i,input("unitAddress"+i,u.address,"text",'maxlength="300" required'))}${button("Elimina camera","removeUnit","danger small",`data-room="${esc(u.id)}"`)}</div>`).join("")}${button("+ Camera / unità","addUnit","small")+button("Elimina struttura","removeProperty","danger small")}<p class="notice">Salva le modifiche prima di cambiare struttura o aggiungere camere. Le nuove tariffe valgono per le nuove prenotazioni. Le ricevute già emesse conservano l'intestazione originale.</p><div id="settingsError" class="error" role="alert"></div><button class="btn primary" type="submit" style="width:100%">Salva impostazioni</button></section></form>
 `+portalSettings(p)+globalSettings()}
function addPropertyForm(){
 if(storageFault){notify("Ripristina prima i dati.");return}
 openModal(state.properties.length?"Nuova struttura":"Configura la tua struttura",`<form id="propertyForm">${field("Nome struttura","newProperty",input("newProperty","","text",'required maxlength="200"'))}${field("Titolare ricevute","newOwner",input("newOwner","","text",'required maxlength="200"'))}${field("Indirizzo","newAddress",input("newAddress","","text",'required maxlength="300"'))}${field("Nomi camere / appartamenti (uno per riga)","newUnits",'<textarea id="newUnits" rows="4" placeholder="Camera 1&#10;Camera 2" required maxlength="2000"></textarea>',true)}<div class="modal-footer">${button("Annulla","close")}<button class="btn primary" type="submit">Crea struttura</button></div></form>`);
 $("propertyForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("newProperty").value.trim(),owner=$("newOwner").value.trim(),address=$("newAddress").value.trim(),names=$("newUnits").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!name||!owner||!address||!names.length||names.length>100||names.some(n=>n.length>200)){notify("Compila tutti i campi");return}const next=clone(state),pid=id();const p=C.newProperty(pid,name,owner,names.map(n=>({id:id(),name:n,address})));if(LANG==="en")p.payment.conditions="Payment must be made before the stated deadline and proof of transfer sent, otherwise the pending booking will expire. The local tourist tax is payable in cash on arrival.";next.properties.push(p);if(await persist(next)){settingsProperty=pid;receiptProperty=pid;statsProperty=pid;page="calendar";closeModal();render();notify("Struttura aggiunta")}});
}
function addUnitForm(){
 if(storageFault){notify("Ripristina prima i dati.");return}
 const p=prop(settingsProperty);openModal("Aggiungi camera · "+esc(p.name),`<form id="unitForm">${field("Nome camera / unità","newUnit",input("newUnit","","text",'required maxlength="200"'))}${field("Indirizzo","newAddress",input("newAddress",p.units[0].address,"text",'required maxlength="300"'))}<div class="modal-footer">${button("Annulla","close")}<button class="btn primary" type="submit">Aggiungi</button></div></form>`);
 $("unitForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("newUnit").value.trim(),address=$("newAddress").value.trim();if(!name||!address){notify("Compila tutti i campi");return}const next=clone(state);next.properties.find(k=>k.id===p.id).units.push({id:id(),name,address});if(await persist(next)){closeModal();render();notify("Camera aggiunta")}});
}
async function removeUnitOrProperty(room){
 if(!room&&state.expenses.some(e=>e.propertyId===settingsProperty)){notify(EX.cannotRemoveProperty);return}
 const p=prop(settingsProperty);if(!p||storageFault)return;
 const affected=b=>b.propertyId===p.id&&(!room||b.room===room);
 if(state.bookings.some(affected)||state.receipts.some(r=>r.propertyId===p.id&&(!room||C.receiptDetails(state,r)?.room===room))){notify("Impossibile eliminare: sono presenti prenotazioni o ricevute.");return}
 if(room&&p.units.length===1){notify("Mantieni almeno una camera nella struttura.");return}
 if(!confirm(room?"Eliminare questa camera?":"Eliminare questa struttura?"))return;
 const next=clone(state);if(room)C.property(next,p.id).units=C.property(next,p.id).units.filter(u=>u.id!==room);else next.properties=next.properties.filter(x=>x.id!==p.id);
 if(await persist(next,"removeUnit")){render();notify("Eliminazione completata")}
}
const transferTr=(it,en)=>LANG==="it"?it:en;
let pendingTransfer=null;
function transferCard(){
 const T=transferTr;
 return `<section class="card"><h2>${T("Backup e gestione dati","Backup and data management")}</h2><p>${T("Esporta il JSON dopo ogni modifica importante. Conserva una copia su computer, supporto esterno o cloud personale protetto. In caso di perdita, cambio dispositivo o reinstallazione, importa il JSON più recente e verifica i progressivi prima di emettere nuove ricevute.","After major changes export a JSON copy to a computer, external drive or private cloud. After loss, replacement or reinstallation, import your latest JSON and check receipt numbers before issuing.")}</p>${cloudCard()}<p class="smalltext muted">${T("Ultima esportazione JSON avviata:","Last JSON export started:")} <b id="webBackupDate">${HC.initial.lastExport?new Date(HC.initial.lastExport).toLocaleString(LANG==="it"?"it-IT":"en-GB"):T("Mai","Never")}</b></p><p class="smalltext muted">${T("JSON: archivio completo, incluse impostazioni, strutture, ricevute e progressivi. CSV: prenotazioni, ricevute o spese, una categoria alla volta. I file non sono cifrati: conservali in un luogo privato.","JSON: complete archive, including settings and properties. CSV: bookings, receipts or expenses, one category at a time. Files are not encrypted; keep them private.")}</p><div class="row" style="flex-wrap:wrap;margin:12px 0">${button(T("Esporta JSON completo","Export full JSON"),"transferJSON","primary small")}${button(T("Importa JSON","Import JSON"),"import","small")}</div><div class="row" style="flex-wrap:wrap">${select("transferKind",[["bookings",T("Prenotazioni","Bookings")],["receipts",T("Ricevute","Receipts")],["expenses",T("Spese","Expenses")]],"bookings")}${button(T("Esporta CSV","Export CSV"),"transferCSV","small")}${button(T("Importa CSV","Import CSV"),"transferPickCSV","small")}</div><input id="importFile" type="file" accept=".json,application/json" hidden><input id="transferCSVFile" type="file" accept=".csv,text/csv,text/plain" hidden><p class="smalltext muted" style="margin-top:10px">${T("Usa il CSV esportato come modello (importi in centesimi, date AAAA-MM-GG). Le strutture, camere e categorie devono già esistere. I duplicati e le righe non valide vengono esclusi. Prima di ogni importazione viene conservata una copia locale nello storico.","Use exported CSV as the template (amounts in cents, dates YYYY-MM-DD). Properties, rooms and categories must already exist. Duplicates and invalid rows are skipped. A local history copy is retained before each import.")}</p><details><summary>${T("Codici per il modello CSV","IDs for the CSV template")}</summary>${state.properties.map(p=>`<p class="smalltext"><b>${esc(p.name)}</b> · propertyId: ${esc(p.id)}</p>${p.units.map(u=>`<p class="smalltext">↳ ${esc(u.name)} · room: ${esc(u.id)}</p>`).join("")}${p.portals.map(x=>`<p class="smalltext">↳ ${esc(x.name)} · source: ${esc(x.id)}</p>`).join("")}`).join("")}${state.costCategories.map(c=>`<p class="smalltext">${esc(c.name)} · categoryId: ${esc(c.id)}</p>`).join("")}<p class="smalltext">currency: ${esc(state.preferences.currency)}</p></details></section>`;
}
async function transferExport(kind){
 if(kind==="contacts")return;
 if(storageFault){notify(transferTr("Archivio non leggibile","Archive unavailable"));return}
 try{
  if(kind==="json")await HC.call("plainBackup",{state:JSON.stringify({...state,preferences:{...state.preferences,language:LANG}})});
  else await HC.call("csv",{filename:"HostClick_"+kind+"_"+C.today()+".csv",text:HCTransfer.encode(state,kind)});
 }catch(e){notify(e.message)}
}
function transferPreviewJSON(text){
 const next=C.migrate(JSON.parse(text));if(!storageFault)C.preserveReceipts(state,next);C.checkState(next);
 const T=transferTr;
 pendingTransfer={next,operation:"restore",base:JSON.stringify(state)};
 const rows=[["properties",T("Strutture","Properties")],["bookings",T("Prenotazioni","Bookings")],["receipts",T("Ricevute","Receipts")],["expenses",T("Spese","Expenses")]];
 openModal(T("Anteprima ripristino JSON","JSON restore preview"),`<p class="notice">${T("Ripristina l’archivio conservando le ricevute emesse. Una copia locale dei dati precedenti sarà conservata.","Replaces the entire archive. A local copy of the preceding data is retained.")}</p><table class="data-table"><thead><tr><th></th><th>${T("Attuale","Current")}</th><th>${T("Da file","From file")}</th></tr></thead><tbody>${rows.map(([k,l])=>`<tr><td>${l}</td><td>${(state[k]||[]).length}</td><td>${(next[k]||[]).length}</td></tr>`).join("")}</tbody></table><div class="modal-footer">${button(T("Annulla","Cancel"),"close")}${button(T("Conferma ripristino","Confirm restore"),"transferConfirm","danger")}</div>`);
}
function transferPreviewCSV(text){
 if(storageFault)throw Error(transferTr("Ripristina prima un archivio valido.","Restore a valid archive first."));
 const p=HCTransfer.preview(C,state,text,id),T=transferTr;if(p.kind==="contacts")throw Error("CSV rubrica non supportato");
 pendingTransfer={next:p.next,operation:"import",base:JSON.stringify(state)};
 const labels={new:T("Nuova","New"),duplicate:T("Duplicata: ignorata","Duplicate: skipped"),invalid:T("Non valida: ignorata","Invalid: skipped")};
 openModal(T("Anteprima CSV","CSV preview"),`<p><b>${p.added}</b> ${T("nuove","new")} · <b>${p.duplicates}</b> ${T("duplicate","duplicates")} · <b>${p.invalid}</b> ${T("non valide","invalid")}</p><p class="notice">${T("Non saranno sovrascritti record esistenti. Si importano solo le righe valide. Le ricevute possono modificare la numerazione progressiva; controllala prima di confermare.","Existing records will not be overwritten. Only valid rows are imported. Receipts may change sequential numbering; review before confirming. Cloud changes may sync.")}</p><div style="max-height:340px;overflow:auto"><table class="data-table"><thead><tr><th>#</th><th>${T("Record","Record")}</th><th>${T("Esito","Result")}</th></tr></thead><tbody>${p.items.map(r=>`<tr><td>${r.row}</td><td>${esc(r.label)}</td><td><b>${labels[r.status]}</b><p class="smalltext">${esc(r.detail)}</p></td></tr>`).join("")}</tbody></table></div><div class="modal-footer">${button(T("Annulla","Cancel"),"close")}${button(T("Importa "+p.added,"Import "+p.added),"transferConfirm","primary",p.added?"":"disabled")}</div>`);
}
async function transferConfirm(){
 const p=pendingTransfer; if(!p||saving)return;
 if(p.base!==JSON.stringify(state)){pendingTransfer=null;closeModal();notify(transferTr("Archivio modificato: ripeti l’anteprima.","Archive changed: preview again."));return}
 if(cloudDirty){notify(transferTr("Salva prima le modifiche aperte.","Save open edits first."));return}
 if(await persist(p.next,p.operation)){if(p.operation==="restore"&&["it","en"].includes(state.preferences.language)&&state.preferences.language!==LANG)await HC.call("setLanguage",{language:state.preferences.language});pendingTransfer=null;closeModal();render();notify(transferTr("Importazione completata","Import complete"))}
}
function bindImport(){
 for(const [key,preview] of [["importFile",transferPreviewJSON],["transferCSVFile",transferPreviewCSV]]){
  const el=$(key);if(!el)continue;
  el.addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>32*1024*1024)throw Error("File > 32 MB");if(cloudDirty)throw Error(transferTr("Salva prima le impostazioni.","Save settings first."));preview(await file.text())}catch(err){notify(transferTr("Importazione non riuscita: ","Import failed: ")+err.message)}finally{e.target.value=""}});
 }
}

function bindPage(){
 if(page==="receipts")for(const key of ["year24","from24","to24"])$(key).onchange=()=>{
  year24=$("year24").value;from24=$("from24").value;to24=$("to24").value;$("receiptList").innerHTML=receiptCards()
 };
 if(page==="costs"){
  $("costFilter").addEventListener("change",e=>{costFilter=e.target.value;$("costList").innerHTML=costCards()});
  if(costMode==="custom")for(const k of ["costStart","costEnd"])$(k).addEventListener("change",e=>{const v=e.target.value;if(!Number.isFinite(C.dateNumber(v)))return;if(k==="costStart"){costStart=v;if(costEnd<v)costEnd=v}else{costEnd=v;if(costStart>v)costStart=v}render()});
 }

 if(page==="settings")bindGlobal();
 if(page==="calendar"&&(calendarMode==="month"||calendarMode==="year")){const range=C.dateRange(calendarMode,anchor),offset=C.dateNumber(anchor)-C.dateNumber(range[0]),wrap=document.querySelector(".calendar-wrap");if(wrap&&offset>0)wrap.scrollLeft=Math.max(0,(offset-1)*58)}
 if(page==="bookings"){$("bookSearch").addEventListener("input",e=>{bookSearch=e.target.value;$("bookingList").innerHTML=bookingCards()});$("roomFilter").addEventListener("change",e=>{roomFilter=e.target.value;$("bookingList").innerHTML=bookingCards()});$("bookProperty").addEventListener("change",e=>{bookProperty=e.target.value;roomFilter="";render()})}
 if(page==="receipts")$("receiptSearch").addEventListener("input",e=>{receiptSearch=e.target.value;$("receiptList").innerHTML=receiptCards()});
 if(page==="stats"&&statsMode==="custom"){for(const k of ["customStart","customEnd"])$(k).addEventListener("change",e=>{const v=e.target.value;if(!Number.isFinite(C.dateNumber(v)))return;if(k==="customStart"){customStart=v;if(customEnd<v)customEnd=v}else{customEnd=v;if(customStart>v)customStart=v}render()})}
 if(page==="settings"){

 $("settingsForm").addEventListener("submit",e=>{e.preventDefault();savePropertySettings(false)});bindImport();offlineStatus()}
}
function render(){
 const oldCalendar=document.querySelector("#calendarScroll");
 const keep=page==="calendar"&&oldCalendar?.dataset?.view===calendarMode+anchor;
 const savedScroll=keep?[oldCalendar.scrollLeft,oldCalendar.scrollTop,window.scrollY]:null;
 cloudDirty=false;
 for(const [k,v] of Object.entries(state.preferences.colors))document.documentElement?.style.setProperty("--"+k,v);selectionSafety();if(!state.properties.length){document.querySelector(".nav")?.setAttribute("hidden","");app.innerHTML=planBanner()+welcome();bindGlobal();bindImport();if(storageFault)app.insertAdjacentHTML("afterbegin",'<p class="notice">Impossibile leggere i dati precedenti. Non sono stati cancellati. Ripristina un backup dalle impostazioni.</p>');updateConnection();return}document.querySelector(".nav")?.removeAttribute("hidden");app.innerHTML=planBanner()+({calendar,bookings:register,receipts,costs,stats:statistics,settings})[page]();
 if(storageFault)app.insertAdjacentHTML("afterbegin",'<p class="notice">Impossibile leggere i dati precedenti. Non sono stati cancellati. Ripristina un backup dalle impostazioni.</p>');
 document.querySelectorAll("[data-nav]").forEach(b=>{b.classList.toggle("active",b.dataset.nav===page);if(b.dataset.nav===page)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});bindPage();if(page==="calendar"){
 bindCalendarScroll();
 const wrap=document.querySelector("#calendarScroll");
 if(wrap?.dataset){
  wrap.dataset.view=calendarMode+anchor;
  if(savedScroll){wrap.scrollLeft=savedScroll[0];wrap.scrollTop=savedScroll[1];window.scrollTo(0,savedScroll[2])}
 }
 }updateConnection();
}
async function backup(){if(storageFault){notify(LANG==="it"?"Dati non accessibili":"Data unavailable");return}try{await HC.call("encryptedBackup",{state:JSON.stringify(state)})}catch(e){notify(e.message)}}
async function restoreEncrypted(){try{const text=await HC.call("restoreEncrypted");if(typeof text!=="string")return;const data=C.migrate(JSON.parse(text));if(confirm(LANG==="it"?"Ripristinare "+data.bookings.length+" prenotazioni e "+data.receipts.length+" ricevute? L’archivio corrente verrà sostituito.":"Restore "+data.bookings.length+" bookings and "+data.receipts.length+" receipts? The current archive will be replaced.")){if(await persist(data,"restore")){render();notify(LANG==="it"?"Backup ripristinato":"Backup restored")}}}catch(e){notify(e.message)}}
async function setNativeLock(){try{const value=await HC.call("setLock",{enabled:!HC.initial.lockEnabled});HC.initial.lockEnabled=!!value;render();notify(LANG==="it"?"Protezione aggiornata":"Protection updated")}catch(e){notify(e.message)}}
function showTutorial(){
 const it=LANG==="it",t=(a,b)=>it?a:b;
 const topics=[
 [t("Accesso senza registrazione","No registration needed"),privacyText()],
 [t("Sicurezza e privacy","Security and privacy"),lockHelp()],
 [t("Cambio dispositivo","Moving to another device"),backupHelp()],
 [t("Strutture e camere","Properties and rooms"),t("Nelle impostazioni aggiungi strutture e unità; puoi gestirle tutte nel calendario.","Add properties and units in settings; manage them together in the calendar.")],
 [t("Acconto e saldo","Payments"),t("Registra importi, metodi e date di incasso. Le ripartizioni storiche restano disponibili.","Record payment amounts and dates.")],
 [t("Preventivi e acconti","Quotes and deposits"),t("Apri la prenotazione e scegli invia preventivo o richiedi acconto. Controlla importo e coordinate prima di inviare.","Open the booking and choose quote or deposit request. Check amount and bank details before sending.")],
 [t("Tassa di soggiorno","Tourist tax"),t("Configura tariffa, esenzioni e periodo per struttura; la tassa è separata dai ricavi.","Configure rate, exemptions and season per property; tax is separate from revenue.")],
 [t("Statistiche per data","Date-based reports"),t("Per soggiorno attribuisce gli importi alle notti; per incasso usa le date effettive. Gli importi senza data sono esclusi dalla cassa.","Stay basis allocates amounts to nights; cash basis uses actual dates. Undated amounts are excluded from cash.")],
 [t("Calendario","Calendar"),t("Scorri le date nelle viste giorno, settimana, mese e anno. Tocca una cella libera per creare una prenotazione; tocca una prenotazione per modificarla. Espandi o comprimi ciascuna struttura.","Scroll dates in day, week and month views. Tap an empty cell to book, or a booking to edit. Expand or collapse each property.")],
 [t("Prenotazioni e OTA","Bookings and OTAs"),t("Azzurro: OTA; rosso: da pagare; viola: acconto ricevuto; verde: saldato. Registra acconti e saldi con metodo e data effettiva.","Blue: OTA; red: unpaid; purple: deposit received; green: paid. Record deposit and balance with method and actual date.")],
 [t("Ricevute e statistiche","Receipts and statistics"),t("Ricevute separate per struttura. Verifica bollo ed esenzioni prima di emettere. Seleziona periodo, struttura e camera nelle statistiche; esporta PDF e CSV.","Separate receipts by property. Check stamp duty and exemptions before issue. Select period, property and room in statistics; export PDF and CSV.")],
 ];
 openModal(t("Guida a HostClick Manager","HostClick 1.0 guide"),topics.map(([h,p])=>'<section class="card"><h3>'+esc(h)+'</h3><p>'+esc(p)+'</p></section>').join("")+ '<div class="modal-footer">'+button(t("Salta / Chiudi","Skip / Close"),"tutorialDone")+button(t("Ho capito","Got it"),"tutorialDone","primary")+'</div>');
 HC.call("tutorialSeen").catch(()=>{});
}
function maybeTutorial(){
 if(!HC.initial.tutorialSeen)showTutorial();
 else if(HC.initial.remindBackup && state.properties.length){
  openModal(guestT("Promemoria backup","Backup reminder"),"<p>"+esc(backupHelp())+"</p>"+button(guestT("Ricordamelo domani","Remind me tomorrow"),"close"));
  HC.call("backupReminder").catch(()=>{});
 }
}
function privacyText(){return guestT("HostClick Web salva prenotazioni, ospiti, ricevute e impostazioni nel browser di questo dispositivo. Nessun collegamento Firebase o sincronizzazione cloud. Questa è una versione web di collaudo: usa dati fittizi. Il link non è protetto da una password. Per assistenza: hostclick.manager@gmail.com.","HostClick Web stores bookings, guests, receipts and settings in this device’s browser. No Firebase or cloud sync. This is a web test version; use fictional data. The link is not password-protected. Support: hostclick.manager@gmail.com.");}
function lockHelp(){return guestT("La protezione biometrica nativa è disponibile solo nelle app Android/iOS. Nel browser proteggi il dispositivo e il profilo utilizzato; non usare un computer condiviso. I backup non sono cifrati.","Native biometric protection is available only in the Android/iOS apps. Protect your device and browser profile; avoid shared devices. Backups are not encrypted.");}
function backupHelp(){return guestT("In Impostazioni scegli Esporta JSON completo. Salva il file nei Download, su iCloud Drive, Google Drive o altro cloud personale e verifica che sia disponibile. I file non sono cifrati. Per recuperare i dati scegli Importa JSON e conferma l’anteprima. La cancellazione dei dati del browser o la navigazione privata possono comportare la perdita dei dati. Lavora su un solo dispositivo alla volta.","In Settings choose Export full JSON. Save the file in Downloads, iCloud Drive, Google Drive or your private cloud and verify it is available. Files are unencrypted. To recover data choose Import JSON and confirm the preview. Clearing browser data or private browsing may erase data. Work on one device at a time.");}
async function issueLocal(next,receipt,floor){
 receipt.serial=floor+1;
 next.receipts.push(receipt);
 C.checkState(next);
 if(!await persist(next))throw Error(guestT("Ricevuta non salvata","Receipt not saved"));
}
function securityCard(){return `<section class="card"><h2>${guestT("Sicurezza e privacy","Security and privacy")}</h2><p>${lockHelp()}</p></section>`;}
function privacyControls(){
 const t=guestT;let consent=false;try{consent=JSON.parse(localStorage.getItem("hostclick_marketing_v1")||"null")?.consent===true}catch(e){}
 return `<section class="card"><h2>${t("Privacy e diritti sui dati","Privacy and data rights")}</h2><p class="smalltext">${t("Esporta l’archivio, rettifica i contatti e le prenotazioni dalla rubrica e dal registro. Le ricevute restano separate; non cancellare documenti da conservare per legge.","Export your archive, rectify contacts and bookings from the directory and register. Receipts stay separate; do not delete records that must be retained by law.")}</p>
 <label><input id="marketingConsent" type="checkbox" ${consent?"checked":""}>${t(" Acconsento facoltativamente a future comunicazioni commerciali (revocabile, nessun invio attivo)."," Optional consent to future marketing (revocable; no sending enabled).")}</label>
 </section>`;
}
function nativeSettings(){
 const it=LANG==="it";
 return securityCard()+transferCard()+fiscalNoticeCard()+privacyControls()+`<section class="card"><h2>${it?"Guida":"Guide"}</h2>${button(it?"Ripeti tutorial":"Repeat tutorial","tutorial")}</section>`;
}
const FISCAL_NOTICE_VERSION=6;
const fiscalNoticeTitle=LANG==="it"?"Avvertenza fiscale e amministrativa":"Fiscal and administrative notice";
const fiscalNoticeParagraphs=LANG==="it"?["HostClick Manager è uno strumento gestionale destinato all’organizzazione delle prenotazioni, degli incassi, delle spese e delle strutture ricettive.", "L’applicazione non sostituisce gli strumenti fiscali obbligatori, la fatturazione elettronica, la contabilità, gli adempimenti tributari o le dichiarazioni previste dalla normativa vigente.", "Le ricevute non fiscali, le statistiche e i report generati hanno finalità gestionali e informative.", "L’applicazione non assolve automaticamente l’imposta di bollo, la tassa di soggiorno o altri obblighi fiscali e amministrativi. L’utilizzatore è tenuto a verificare la correttezza dei dati e il rispetto della normativa applicabile alla propria attività."]:["HostClick Manager is a management tool for organising bookings, payments, expenses and accommodation properties.", "The application does not replace mandatory fiscal tools, electronic invoicing, accounting, tax obligations or declarations required by applicable law.", "Non-fiscal receipts, statistics and reports are for management and informational purposes.", "The application does not automatically fulfil stamp duty, tourist tax or other fiscal and administrative obligations. Users must verify the accuracy of the data and compliance with the rules applicable to their own activities."];
let fiscalNoticePending=HC.initial.fiscalNoticeVersion!==FISCAL_NOTICE_VERSION,fiscalNoticeSaving=false;
function fiscalNoticeBody(){return '<article>'+fiscalNoticeParagraphs.map(x=>'<p style="margin:12px 0">'+esc(x)+'</p>').join("")+'</article>'}
function fiscalNoticeCard(){return `<section class="card"><h2>${LANG==="it"?"Condizioni d’uso":"Conditions of use"}</h2>${button(fiscalNoticeTitle,"fiscalNotice")}${button(guestT("Informativa privacy","Privacy notice (draft)"),"nativePrivacy","small")}${button(guestT("Termini d’uso (bozza)","Terms (draft)"),"nativeTerms","small")}<p class="smalltext muted">${guestT("Versione documenti","Document version")} 3 · 23/12/2026</p></section>`}
function showFiscalNotice(){
 if(!fiscalNoticePending){openModal(fiscalNoticeTitle,fiscalNoticeBody()+`<div class="modal-footer">${button(LANG==="it"?"Chiudi":"Close","close","primary")}</div>`);return}
 modalContent.innerHTML=`<div class="modal-header"><h2>Benvenuto in HostClick Manager</h2></div><div class="modal-body"><h3>Condizioni generali di utilizzo</h3>${fiscalNoticeBody()}<section class="card"><h3>${guestT("Privacy e termini","Privacy and terms")}</h3><p>${privacyText()}</p><p>${guestT("Versione web per il collaudo: nessun acquisto o abbonamento attivato.","Web test: no purchases or subscriptions enabled.")}</p><label><input id="privacyRead" type="checkbox" style="width:auto"> ${guestT("Ho preso visione dell’informativa privacy","I have read the privacy notice")}</label><br><label><input id="termsRead" type="checkbox" style="width:auto"> ${guestT("Accetto le condizioni di utilizzo e l’avvertenza fiscale","I accept the terms and fiscal notice")}</label></section><p id="fiscalNoticeError" class="error" role="alert"></p><div class="modal-footer">${button(LANG==="it"?"Ho letto e accetto":"I have read and accept","acceptFiscalNotice","primary")}</div></div>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
async function acceptFiscalNotice(){
 if(!fiscalNoticePending||fiscalNoticeSaving)return;
 if(!$("privacyRead")?.checked||!$("termsRead")?.checked){$("fiscalNoticeError").textContent=guestT("Seleziona entrambe le caselle per continuare.","Select both boxes to continue.");return}

 fiscalNoticeSaving=true;
 try{
  if(await HC.call("acceptFiscalNotice",{version:FISCAL_NOTICE_VERSION,privacyRead:true,termsRead:true})!==true)throw Error("Not saved");
  HC.initial.fiscalNoticeVersion=FISCAL_NOTICE_VERSION;
  fiscalNoticePending=false;closeModal();maybeTutorial();
 }catch(e){
  // If the device cannot store the acceptance, allow archive recovery in this session.
  // The notice will appear again when the application is reopened.
  fiscalNoticePending=false;closeModal();
  notify(LANG==="it"?"Accettazione valida per questa sessione: non salvata sul dispositivo.":"Acceptance applies to this session only: not saved on device.");
 }finally{fiscalNoticeSaving=false}
}
modal.addEventListener("cancel",e=>{if(fiscalNoticePending)e.preventDefault();else pendingTransfer=null;});
modal.addEventListener("close",()=>{if(fiscalNoticePending)showFiscalNotice()});

function legalDocument(kind){
 const it=LANG==="it";let title,paragraphs;
 if(kind==="nativePrivacy"){
 title=guestT("Informativa privacy","Privacy notice");
 paragraphs=[privacyText(),backupHelp(),guestT("Puoi rettificare i dati nel registro e nella rubrica. Rimuovi separatamente le copie esportate. Eliminare i dati del browser può cancellare l’archivio locale.","Correct records in bookings and contacts. Delete exported copies separately. Clearing browser data can remove the local archive.")];
 }else if(kind==="nativeTerms"){
 title=it?"Termini di utilizzo":"Terms of use · draft";paragraphs=it?["Versione web per il collaudo, derivata dalla Build 27. Non gestisce acquisti o abbonamenti.","HostClick è uno strumento gestionale locale. Le ricevute non fiscali e le statistiche non sono dichiarazioni fiscali, né sostituiscono gli obblighi amministrativi e i controlli previsti localmente. Controlla sempre dati, importi e condizioni prima dell’invio.","Custodisci e verifica i backup; i file JSON esportati non sono cifrati da HostClick. La scadenza del futuro abbonamento non deve cancellare l’archivio.","Il contratto commerciale, i diritti applicabili, i contatti, la disdetta e le limitazioni ammesse richiedono revisione professionale prima del rilascio."]:["Web test based on Build 27. No purchases or subscriptions are managed.","HostClick is a local management tool. Non-fiscal receipts and reports are not tax declarations or substitutes for applicable legal obligations. Verify data, amounts and terms before sending.","Keep and verify backups; exported JSON files are not encrypted by HostClick. Future subscription expiry must not delete the archive.","Commercial terms, applicable rights, contact details, cancellation and permitted limitations require professional review before release."];
 }else{
 title=it?"Assistenza · beta":"Support · beta";paragraphs=it?["Click Solution – Manuel D’urbano · hostclick.manager@gmail.com","Per ora prova il gestionale con dati fittizi. Non inviare dati degli ospiti o backup non anonimizzati all’assistenza."]:["Support contact details and publisher identity will be configured before publication.","For now, test with fictional data. Do not send guest data or unredacted backups to support."];
 }
 if(kind==="nativeTerms"){paragraphs.splice(1,1,...fiscalNoticeParagraphs)}
 openModal(title,`<article>${paragraphs.map(x=>`<p style="margin:12px 0">${esc(x)}</p>`).join("")}</article><div class="modal-footer">${button(it?"Chiudi":"Close","close","primary")}</div>`);
}

document.addEventListener("click",e=>{
 const target=e.target.closest("button");if(!target)return;
 if(fiscalNoticePending){if(target.dataset.action==="acceptFiscalNotice")return acceptFiscalNotice();return;}
 if(target.dataset.action==="fiscalNotice"){showFiscalNotice();return;}
 if(typeof signingOut!=="undefined"&&signingOut)return;
 if(target.dataset.nav&&app.hidden)return;
 if(target.dataset.nav)return navigate(target.dataset.nav);
 const a=target.dataset.action,mode=target.dataset.mode,i=target.dataset.id,b=state.bookings.find(b=>b.id===i),r=state.receipts.find(r=>r.id===i);
 if(a==="reset24"){for(const [k,v] of Object.entries(C.settingsDefaults().colors)){$("name-"+k).value="";$("color-"+k).value=v}return}
 if(a==="new24")return choose24();
 if(a==="manual24")return issue();
 if(a==="export24")return transferExport("json");
 if(a==="edit24"&&r&&!r.cancelled)return archivedReceiptForm(r);
 if(a==="cancel24"&&r&&!r.cancelled)return change24(r,"cancel");
 if(a==="delete24"&&r)return change24(r,"delete");
 if(a?.startsWith("cloud")){cloudAction(a,target);return;}
 if(a==="archive"){if(!saving&&!cloudDirty&&confirm(guestT("Cambiare archivio locale?","Switch local archive?")))HC.call("archive",{index:Number(target.dataset.index)}).catch(e=>notify(e.message));}
 else if(a==="tutorial")showTutorial();
 else if(a==="tutorialDone"){closeModal();}
 else if(a==="guestDirectory")guestDirectory();
 else if(a==="guestNew")guestForm();



 else if(a==="guestDelete")guestDelete(i);
 else if(a==="guestEdit"){const c=guestRows().find(x=>C.contactKey(x)===target.dataset.key);if(c)guestForm(c)}
 else if(a==="guestBook"){const c=guestRows().find(x=>C.contactKey(x)===target.dataset.key);if(c)bookingForm(null,{name:c.name,contact:c.contact})}
 else if(a==="manageDemoPlan"){if(HC.initial.appleStore)openStoreKit();else openPlan();}


 else if(a==="storeKitRefresh")openStoreKit();
 else if(a==="deleteProfile")deleteProfile();
 else if(["monthly","annual","restorePlan"].includes(a))planAction(a);
 else if(a==="new")bookingForm(null,{date:target.dataset.date,room:target.dataset.room,propertyId:target.dataset.property});
 else if(a==="edit"&&b)bookingForm(b);
 else if(a==="delete"&&b)deleteBooking(b);
 else if(a==="issue"&&b)issue(b);
 else if(a==="bookingSummary"&&b&&b.source==="Diretta")openBookingSummary(b);
 else if(a==="openQuote"&&b&&b.source==="Diretta"){if(b.quote)showQuote(b);else quoteForm(b)}
 else if(a==="editQuote"&&b&&b.source==="Diretta")quoteForm(b);
 else if(a==="openPayment"&&b&&b.source==="Diretta"){if(b.paymentRequest)showBookingSummary(b);else summaryForm(b)}
 else if(a==="whatsQuote"&&b?.quote&&b.source==="Diretta")nativeWhatsApp(quoteText(b));
 else if(a==="shareQuote"&&b?.quote&&b.source==="Diretta")shareQuote(b);
 else if(a==="copyQuote"&&b?.quote&&b.source==="Diretta")copyQuote(b);
 else if(a==="printQuote"&&b?.quote&&b.source==="Diretta")nativePrint(quoteHTML(b),"HostClick_Preventivo.pdf")
 else if(a==="editSummary"&&b&&b.source==="Diretta")summaryForm(b);
 else if(a==="whatsSummary"&&b?.paymentRequest&&b.source==="Diretta"&&!C.requestExpired(b))nativeWhatsApp(summaryText(b));
 else if(a==="shareSummary"&&b?.paymentRequest&&b.source==="Diretta"&&!C.requestExpired(b))shareSummary(b);
 else if(a==="copySummary"&&b?.paymentRequest&&b.source==="Diretta"&&!C.requestExpired(b))copySummary(b);
 else if(["saveDoc","shareDoc","emailDoc"].includes(a))documentAction(a,target.dataset.doc,b,r);
 else if(a==="whatsReceipt"&&r)nativeWhatsApp(receiptText(r));
 else if(a==="printSummary"&&b?.paymentRequest&&b.source==="Diretta"&&!C.requestExpired(b))nativePrint(summaryHTML(b),"HostClick_Riepilogo.pdf")
 else if(a==="viewReceipt"&&r)showReceipt(r);



 else if(a==="print"&&r)nativePrint(receiptHTML(r),"HostClick_Ricevuta.pdf")
 else if(a==="close")closeModal();
 else if(a==="newExpense")expenseForm(null);
 else if(a==="editExpense")expenseForm(state.expenses.find(e=>e.id===i));
 else if(a==="deleteExpense")deleteExpense(state.expenses.find(e=>e.id===i));
 else if(a==="expenseCategories")expenseCategoryList();
 else if(a==="newCostCategory")expenseCategoryForm(null);
 else if(a==="editCostCategory")expenseCategoryForm(state.costCategories.find(c=>c.id===i));
 else if(a==="deleteCostCategory"||a==="restoreCostCategory")deleteOrRestoreCostCategory(state.costCategories.find(c=>c.id===i),a==="restoreCostCategory");
 else if(a==="costProperty"){costProperty=target.dataset.property;costFilter="";render()}
 else if(a==="costMode"){costMode=mode;render()}
 else if(a==="costPrev"||a==="costNext"){costAnchor=C.shift(costMode,costAnchor,a==="costNext"?1:-1);render()}
 else if(a==="calMode"){calendarMode=mode;render()}
 else if(a==="calToday"){document.querySelector("#calendarScroll")?.removeAttribute?.("data-view");anchor=C.today();render()}
 else if(a==="collapseProperty"){const k=target.dataset.property;if(collapsedProperties.has(k))collapsedProperties.delete(k);else collapsedProperties.add(k);const w=document.querySelector("#calendarScroll");if(w&&calendarBuffer){const d=w.querySelector?.(".dates");if(d)calendarRestore=w.scrollLeft-(C.dateNumber(calendarBuffer.visibleStart)-C.dateNumber(calendarBuffer.start))*d.getBoundingClientRect().width/calendarBuffer.n;}render()}
 else if(a==="calPrev"||a==="calNext"){anchor=C.shift(calendarMode,anchor,a==="calNext"?1:-1);render()}
 else if(a==="shareStatsPDF"&&page==="stats")exportStatsPDF(true);
 else if(a==="saveStatsPDF"&&page==="stats")exportStatsPDF(false);
 else if(a==="saveStatsCSV"&&page==="stats")exportStatsCSV();
 else if(a==="savePaymentsCSV"&&page==="stats")exportPaymentsCSV();
 else if(a==="statsMode"){statsMode=mode;render()}
 else if(a==="statsPrev"||a==="statsNext"){statsAnchor=C.shift(statsMode,statsAnchor,a==="statsNext"?1:-1);render()}
 else if(a==="receiptsProperty"){receiptProperty=target.dataset.property;receiptSearch="";render()}
 else if(a==="statsProperty"){statsProperty=target.dataset.property;paymentRoom="";render()}
 else if(a==="settingsProperty"){settingsProperty=target.dataset.property;render()}
 else if(a==="newPortal")portalForm(null);
 else if(a==="editPortal")portalForm(prop(settingsProperty).portals.find(x=>x.id===i));
 else if(a==="deletePortal"||a==="restorePortal")deleteOrRestorePortal(prop(settingsProperty).portals.find(x=>x.id===i),a==="restorePortal");
 else if(a==="addProperty")addPropertyForm();
 else if(a==="addUnit")addUnitForm();
 else if(a==="removeUnit")removeUnitOrProperty(target.dataset.room);
 else if(a==="removeProperty")removeUnitOrProperty();
 else if(a==="goRegister"){bookProperty=receiptProperty;roomFilter="";bookSearch="";navigate("bookings")}
 else if(a==="nativeLock")setNativeLock();
 else if(a==="restoreEncrypted")restoreEncrypted();
 else if(["nativePrivacy","nativeTerms","nativeSupport"].includes(a))legalDocument(a);
 else if(a==="backup")backup();
 else if(a==="import")$("importFile").click();
 else if(a==="transferJSON")transferExport("json");
 else if(a==="transferCSV")transferExport($("transferKind").value);
 else if(a==="transferPickCSV")$("transferCSVFile").click();
 else if(a==="transferConfirm")transferConfirm();
});
function offlineStatus(){const msg=$("offlineStatus");if(msg)msg.textContent=LANG==="it"?"Archivio locale disponibile":"Local archive available"}
render();
if(fiscalNoticePending)showFiscalNotice();else maybeTutorial();

refreshStoreKit();

// Cash statistics unit filter.
document.addEventListener("change",e=>{if(e.target.id==="marketingConsent"){try{localStorage.setItem("hostclick_marketing_v1",JSON.stringify({version:1,consent:!!e.target.checked,at:new Date().toISOString()}));notify(guestT("Preferenza aggiornata","Preference updated"))}catch(err){notify(guestT("Preferenza non salvata","Preference not saved"))}}if(e.target.id==="statsScope"){statsAll=!e.target.value;if(!statsAll)statsProperty=e.target.value;paymentRoom="";render()}if(e.target.id==="statsBasis"){statsBasis=e.target.value;render()}if(e.target.id==="paymentRoom"){paymentRoom=e.target.value;render()}});
