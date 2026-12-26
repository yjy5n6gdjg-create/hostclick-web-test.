/* Business rules, independent of the interface. All monetary values in integer cents. */
(function(root){
"use strict";
const DEFAULTS={taxRate:0,taxNights:7,bookingRate:15,vatRate:22,bankRate:1.5,address:"",owner:""};
const METHODS=["Contanti","POS","Bonifico","Booking","Altro"];
const DIRECT_METHODS=METHODS.filter(m=>m!=="Booking");
function paymentMethod(b,kind){const m=b[kind+"Method"]??b.method;return DIRECT_METHODS.includes(m)?m:"Altro";}
// Optional per-installment split. Legacy records without it remain unchanged.
function paymentParts(b,kind){
 const parts=b[kind+"Parts"];
 return parts&&typeof parts==="object"&&!Array.isArray(parts)?DIRECT_METHODS.map(m=>[m,parts[m]||0]).filter(x=>x[1]>0):[[paymentMethod(b,kind),b[kind]||0]];
}
function validPaymentParts(b,kind){
 const p=b[kind+"Parts"];if(p===undefined||p===null)return true;
 return !isPortal(b)&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).every(k=>DIRECT_METHODS.includes(k)&&Number.isSafeInteger(p[k])&&p[k]>=0&&p[k]<=1000000000)&&Object.values(p).reduce((a,v)=>a+v,0)===b[kind];
}
const TAX_CLAUSE="La tassa di soggiorno è da pagare in loco, in contanti, il giorno di arrivo.";
const DEFAULT_CLAUSES="Il bonifico richiesto deve essere effettuato entro il termine indicato e deve essere inviata copia della contabile. In mancanza di pagamento e invio della contabile entro tale termine, la prenotazione in attesa di conferma decadrà.\n"+TAX_CLAUSE;
function paymentDefaults(owner){return {iban:"",payee:owner||"",depositMode:"percent",depositValue:30,deadlineHours:24,conditions:DEFAULT_CLAUSES}}
function normalizeIBAN(s){return String(s??"").replace(/\s+/g,"").toUpperCase()}
function validIBAN(s){const x=normalizeIBAN(s);if(!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(x)||(x.startsWith("IT")&&x.length!==27))return false;
 let rem=0;for(const c of x.slice(4)+x.slice(0,4)){const v=c>="A"&&c<="Z"?String(c.charCodeAt(0)-55):c;for(const d of v)rem=(rem*10+Number(d))%97;}return rem===1;
}
function validDeposit(mode,value){return mode==="percent"?Number.isFinite(value)&&value>=0&&value<=100:mode==="fixed"&&Number.isSafeInteger(value)&&value>=0&&value<=1000000000}
function validPayment(p){return p&&typeof p.iban==="string"&&(!p.iban||validIBAN(p.iban))&&typeof p.payee==="string"&&p.payee.length<=200&&validDeposit(p.depositMode,p.depositValue)&&Number.isInteger(p.deadlineHours)&&p.deadlineHours>=1&&p.deadlineHours<=720&&typeof p.conditions==="string"&&p.conditions.length<=5000}
function validQuote(q){return q&&typeof q.conditions==="string"&&q.conditions.length<=5000&&Number.isSafeInteger(q.preparedAt)&&q.preparedAt>=0&&q.preparedAt<=8640000000000000}
function validRequest(r){return r&&["deposit","balance","summary"].includes(r.kind)&&validDeposit(r.mode,r.value)&&Number.isInteger(r.hours)&&r.hours>=1&&r.hours<=720&&typeof r.iban==="string"&&(!r.iban||validIBAN(r.iban))&&typeof r.payee==="string"&&r.payee.length<=200&&typeof r.conditions==="string"&&r.conditions.length<=5000&&Number.isSafeInteger(r.preparedAt)&&r.preparedAt>=0&&r.preparedAt<=8640000000000000&&(r.kind==="summary"?r.deadlineAt===null:validIBAN(r.iban)&&!!r.payee.trim()&&Number.isSafeInteger(r.deadlineAt)&&r.deadlineAt===r.preparedAt+r.hours*3600000&&r.deadlineAt<=8640000000000000)}
function requestTarget(b,r){if(!r||b.source!=="Diretta"||r.kind==="summary")return 0;if(r.kind==="balance")return b.amount;return Math.min(b.amount,r.mode==="percent"?Math.round(b.amount*r.value/100):r.value)}
function requestDue(b,r=b.paymentRequest){return Math.max(0,requestTarget(b,r)-calculate(b).paid)}
function requestExpired(b,now=Date.now()){const r=b.paymentRequest;return !!(b.source==="Diretta"&&r&&r.deadlineAt!==null&&requestDue(b,r)>0&&now>=r.deadlineAt)}
const DAY=86400000;
function cents(v){const n=Number(String(v).trim().replace(",","."));return Number.isFinite(n)?Math.round(n*100):NaN}
const CURRENCIES=["EUR","USD","GBP","CHF","CAD","AUD","NZD","SEK","NOK","DKK","PLN","CZK"];
let locale="it-IT",currency="EUR";
function configure(l,c){locale=l==="en"?"en-GB":"it-IT";currency=CURRENCIES.includes(c)?c:"EUR"}
function money(n){return (n/100).toLocaleString(locale,{style:"currency",currency})}
function localeCode(){return locale}
function currencyCode(){return currency}
function settingsDefaults(){return {currency:"EUR",colors:{booking:"#b9ddfa",paid:"#c0e8cd",deposit:"#dbc6fa",unpaid:"#f6c2c7"}}}
function propertyExtra(){return {checkInTime:"15:00",checkOutTime:"10:00",logo:"",documentLanguage:"app"}}
function newProperty(id,name,owner,units){return {id,name,receiptTitle:name,owner,rules:rules(DEFAULTS),payment:paymentDefaults(owner),...propertyExtra(),portals:defaultPortals(DEFAULTS),units}}
function validLogo(s){return typeof s==="string"&&s.length<=350000&&(!s||/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s))}
function validTime(s){return /^([01]\d|2[0-3]):[0-5]\d$/.test(s)}
function validExtra(p){return validTime(p.checkInTime)&&validTime(p.checkOutTime)&&validLogo(p.logo)&&["app","it","en"].includes(p.documentLanguage)}
function validPreferences(p){return p&&CURRENCIES.includes(p.currency)&&p.colors&&["booking","paid","deposit","unpaid"].every(k=>/^#[0-9a-f]{6}$/i.test(p.colors[k]))}
function validMD(s){return /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(s)&&Number.isFinite(dateNumber("2000-"+s))}
function taxableCount(b,from=0,to=nights(b)){
 if(b.taxEnabled===false)return 0;
 const r=b.rules,n=nights(b);if(!Number.isFinite(n)||n<=0)return 0;
 let count=0,result=0;for(let i=0;i<Math.min(n,to)&&count<r.taxNights;i++){
  const md=addDays(b.in,i).slice(5);const eligible=!r.taxSeason||(r.taxStart<=r.taxEnd?md>=r.taxStart&&md<=r.taxEnd:md>=r.taxStart||md<=r.taxEnd);
  if(eligible){count++;if(i>=from)result++}
 }return result;
}

function dateNumber(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||""))return NaN;let d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?d.getTime()/DAY:NaN}
function iso(n){return new Date(n*DAY).toISOString().slice(0,10)}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
function addDays(d,n){return iso(dateNumber(d)+n)}
function nights(b){return dateNumber(b.out)-dateNumber(b.in)}
function defaultPortals(r){return [{id:"Booking",name:"Booking",bookingRate:r.bookingRate,vatRate:r.vatRate,bankRate:r.bankRate,fixedFee:0,archived:false}]}
function isPortal(b){return b.source!=="Diretta"}
function portalName(p,source){return p.portals?.find(x=>x.id===source)?.name||source}
function validPortal(p){return p&&typeof p.id==="string"&&p.id.trim()&&p.id!=="Diretta"&&p.id.length<=200&&typeof p.name==="string"&&p.name.trim()&&p.name.length<=100&&!["diretta","direct"].includes(p.name.trim().toLowerCase())&&typeof p.archived==="boolean"&&["bookingRate","vatRate","bankRate"].every(k=>Number.isFinite(p[k])&&p[k]>=0&&p[k]<=100)&&p.bookingRate*(1+p.vatRate/100)<=100&&Number.isSafeInteger(p.fixedFee)&&p.fixedFee>=0&&p.fixedFee<=1000000000}
function bookingRules(p,source){const portal=p.portals.find(x=>x.id===source);return rules({...p.rules,...(portal||{bookingRate:0,vatRate:0,bankRate:0,fixedFee:0})})}
function rules(s){return {taxRate:s.taxRate,taxNights:s.taxNights,bookingRate:s.bookingRate,vatRate:s.vatRate,bankRate:s.bankRate,fixedFee:s.fixedFee??0,taxSeason:!!s.taxSeason,taxStart:s.taxStart||"05-01",taxEnd:s.taxEnd||"10-31"}}
function makeProperties(){return []}
function defaultCostCategories(){return [{"id": "cleaning", "name": "Pulizie", "archived": false}, {"id": "linen", "name": "Biancheria", "archived": false}, {"id": "utilities", "name": "Utenze", "archived": false}]}
function empty(){return {version:12,audit:[],counters:{},preferences:settingsDefaults(),properties:[],bookings:[],receipts:[],costCategories:defaultCostCategories(),expenses:[],contacts:[]}}
function property(s,id){return s.properties.find(p=>p.id===id)}
function unit(s,propertyId,room){return property(s,propertyId)?.units.find(u=>u.id===room)}
function migrate(s){
 if(s?.version===10)s={...s,version:11,costCategories:defaultCostCategories(),expenses:[]};
 if(s?.version===11)s={...s,version:12,properties:s.properties.map(p=>({...p,portals:defaultPortals(p.rules)}))};
 if(s?.version===12&&s.contacts===undefined)s={...s,contacts:[]};
 checkState(s);
 const numbers=receiptNumbers(s.receipts);
 for(const r of s.receipts)r.serial??=parseInt(numbers[r.id],10);
 return ledger(s)
}
function costStats(s,start,end,propertyId){
 const labels=new Map(s.costCategories.map(c=>[c.id,c.name]));
 const totals=new Map(),items=s.expenses.filter(e=>e.propertyId===propertyId&&e.date>=start&&e.date<end).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 let total=0;
 for(const e of items){total+=e.amount;const key=e.categoryId;totals.set(key,(totals.get(key)||0)+e.amount)}
 return {total,count:items.length,groups:[...totals].map(([id,amount])=>({id,name:labels.get(id)||id,amount})).sort((a,b)=>b.amount-a.amount||a.name.localeCompare(b.name)),items:items.map(e=>({date:e.date,name:labels.get(e.categoryId)||e.categoryId,amount:e.amount}))}
}
function validExpense(e,s){
 return e&&typeof e.id==="string"&&!!e.id.trim()&&e.id.length<=200&&s.properties.some(p=>p.id===e.propertyId)&&s.costCategories.some(c=>c.id===e.categoryId)&&Number.isFinite(dateNumber(e.date))&&Number.isSafeInteger(e.amount)&&e.amount>0&&e.amount<=1000000000&&typeof e.notes==="string"&&e.notes.length<=2000;
}
function calculate(b){let n=Math.max(0,nights(b)||0), r=b.rules;const paying=b.taxEnabled===false?0:b.guests-b.exempt;
const taxable=taxableCount(b);const tax=paying*taxable*r.taxRate;
const gross=b.amount;const isBooking=isPortal(b);
const commission=isBooking?Math.round(gross*r.bookingRate/100):0;
const vat=Math.round(commission*r.vatRate/100);
const payout=gross-commission-vat;
const bank=isBooking?Math.round(payout*r.bankRate/100):0;
const fixed=isBooking?(r.fixedFee??0):0;
const automaticNet=payout-bank-fixed;
const net=isBooking&&b.manualNet!==null?b.manualNet:automaticNet;
const total=gross+tax;
// Booking payments require no manual tracking. Direct payments refer to the stay, not the tourist tax.
const paid=isBooking?0:b.deposit+b.balance;
const due=isBooking?0:Math.max(0,gross-paid);
return {n,paying,taxable,tax,gross,commission,vat,payout,bank,fixed,automaticNet,net,total,paid,due};
}
function status(b){let c=calculate(b);return isPortal(b)?"booking":c.due===0?"paid":c.paid>0?"deposit":"unpaid"}
function statusLabel(b){return ({booking:"Booking",paid:"Saldato",deposit:"Acconto",unpaid:"Non pagato"})[status(b)]}
function overlaps(a,b){return a.propertyId===b.propertyId&&a.room===b.room&&a.id!==b.id&&dateNumber(a.in)<dateNumber(b.out)&&dateNumber(b.in)<dateNumber(a.out)}
function validSettings(s){return s&&Number.isInteger(s.taxRate)&&s.taxRate>=0&&s.taxRate<=1000000&&Number.isInteger(s.taxNights)&&s.taxNights>=0&&s.taxNights<=366&&["bookingRate","vatRate","bankRate"].every(k=>Number.isFinite(s[k])&&s[k]>=0&&s[k]<=100)&&s.bookingRate*(1+s.vatRate/100)<=100&&Number.isSafeInteger(s.fixedFee??0)&&(s.fixedFee??0)>=0&&(s.fixedFee??0)<=1000000000&&(!s.taxSeason||(validMD(s.taxStart)&&validMD(s.taxEnd)))}
function validate(b,list,properties){if(!b||typeof b.id!=="string"||!b.id||typeof b.name!=="string"||!b.name.trim()||b.name.length>200)return "Inserisci nome e cognome dell’ospite.";
if(!properties?.some(p=>p.id===b.propertyId&&p.units.some(u=>u.id===b.room))||!(b.source==="Diretta"||properties.find(p=>p.id===b.propertyId)?.portals?.some(x=>x.id===b.source))||!METHODS.includes(b.method))return "Camera, provenienza o metodo non validi.";
if(!Number.isFinite(dateNumber(b.in))||!Number.isFinite(dateNumber(b.out))||nights(b)<=0||nights(b)>3660)return "La data di uscita deve essere successiva all’ingresso.";
if(!Number.isInteger(b.guests)||b.guests<1||b.guests>100||!Number.isInteger(b.exempt)||b.exempt<0||b.exempt>b.guests)return "Controlla il numero degli ospiti e degli esenti.";
if(["depositDate","balanceDate","portalPaidDate"].some(k=>b[k]!==undefined&&b[k]!==null&&b[k]!==""&&!Number.isFinite(dateNumber(b[k]))))return "Data incasso non valida.";
if(!["deposit","balance"].every(k=>validPaymentParts(b,k)))return "Ripartizione / payment split: totale non corrispondente."
if(["depositMethod","balanceMethod"].some(k=>b[k]!==undefined&&!DIRECT_METHODS.includes(b[k])))return "Invalid payment method / Metodo di pagamento non valido.";
if(![b.amount,b.deposit,b.balance].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000)||!(b.manualNet===null||Number.isSafeInteger(b.manualNet)&&b.manualNet>=-1000000000&&b.manualNet<=b.amount))return "Inserisci importi validi; il netto non può superare il lordo.";
if(b.taxEnabled!==undefined&&typeof b.taxEnabled!=="boolean")return "Invalid tourist tax selection / Selezione tassa non valida.";
if(!validSettings(b.rules))return "Impostazioni economiche non valide.";
if(b.quote!==undefined&&b.quote!==null&&(b.source!=="Diretta"||!validQuote(b.quote)))return "Preventivo non valido.";
if(b.paymentRequest!==undefined&&b.paymentRequest!==null&&(b.source!=="Diretta"||!validRequest(b.paymentRequest)))return "Richiesta di pagamento non valida.";
// Allow existing V4 direct records whose recorded payment included tourist tax. New edits are checked in the form.
if(!isPortal(b)&&calculate(b).paid>calculate(b).total)return "Acconto e saldo versati non possono superare il totale soggiorno e tassa.";
if(typeof b.notes!=="string"||b.notes.length>5000||typeof b.contact!=="string"||b.contact.length>300)return "Note o contatto troppo lunghi.";
if(list.some(a=>overlaps(a,b)))return "La camera è già occupata nel periodo selezionato.";
return "";
}
function dateRange(mode,anchor){const n=dateNumber(anchor);const d=new Date(n*DAY),Y=d.getUTCFullYear(),M=d.getUTCMonth();if(mode==="day")return [anchor,addDays(anchor,1)];if(mode==="week"){const start=n-(d.getUTCDay()+6)%7;return [iso(start),iso(start+7)]}if(mode==="month")return [new Date(Date.UTC(Y,M,1)).toISOString().slice(0,10),new Date(Date.UTC(Y,M+1,1)).toISOString().slice(0,10)];return [Y+"-01-01",(Y+1)+"-01-01"]}
function shift(mode,anchor,dir){let d=new Date(dateNumber(anchor)*DAY);if(mode==="day"||mode==="week")return addDays(anchor,dir*(mode==="day"?1:7));d.setUTCDate(1);if(mode==="month")d.setUTCMonth(d.getUTCMonth()+dir);else d.setUTCFullYear(d.getUTCFullYear()+dir);return d.toISOString().slice(0,10)}
// Exact cent allocation across nights: adjacent ranges add back to whole stay totals.
function allocate(value,n,first,last){return Math.round(value*last/n)-Math.round(value*first/n)}
function stats(bookings,start,end,prop){const blank=()=>({count:0,n:0,guests:0,paying:0,exempt:0,payingNights:0,exemptNights:0,taxableNights:0,tax:0,gross:0,net:0,bookingGross:0,bookingNet:0,direct:0,commission:0,vat:0,bank:0,fixed:0,deposit:0,balance:0,due:0,received:0,methods:Object.fromEntries(METHODS.map(m=>[m,0])),depositMethods:Object.fromEntries(DIRECT_METHODS.map(m=>[m,0])),balanceMethods:Object.fromEntries(DIRECT_METHODS.map(m=>[m,0]))});
let portals=new Map(),total=blank(), rooms=Object.fromEntries(prop.units.map(u=>[u.id,blank()]));for(const b of bookings){if(b.propertyId!==prop.id)continue;const c=calculate(b),from=Math.max(0,dateNumber(start)-dateNumber(b.in)),to=Math.min(c.n,dateNumber(end)-dateNumber(b.in));if(to<=from)continue;
const n=to-from, part=x=>allocate(x,c.n,from,to), taxN=taxableCount(b,from,to), tax=taxN*c.paying*b.rules.taxRate;
for(const a of [total,rooms[b.room]]){a.count++;a.n+=n;a.guests+=b.guests;if(b.taxEnabled!==false){if(tax>0)a.paying+=c.paying;a.exempt+=b.exempt;a.payingNights+=c.paying*n;a.exemptNights+=b.exempt*n;a.taxableNights+=taxN*c.paying;a.tax+=tax;}a.gross+=part(c.gross);a.net+=part(c.net);
if(isPortal(b)){a.bookingGross+=part(c.gross);a.bookingNet+=part(c.net);a.commission+=part(c.commission);a.vat+=part(c.vat);a.bank+=part(c.bank);a.fixed+=part(c.fixed)}else a.direct+=part(c.gross);
if(!isPortal(b)){let dp=0,bp=0;for(const [m,v] of paymentParts(b,"deposit")){const x=part(v);dp+=x;a.methods[m]+=x;a.depositMethods[m]+=x}for(const [m,v] of paymentParts(b,"balance")){const x=part(v);bp+=x;a.methods[m]+=x;a.balanceMethods[m]+=x}a.deposit+=dp;a.balance+=bp;a.received+=dp+bp;a.due+=part(c.due)}else a.methods.Booking+=part(c.gross);}
if(isPortal(b)){const a=portals.get(b.source)||{id:b.source,name:portalName(prop,b.source),count:0,gross:0,net:0,commission:0,vat:0,bank:0,fixed:0};a.count++;for(const k of ["gross","net","commission","vat","bank","fixed"])a[k]+=part(c[k]);portals.set(b.source,a)}
}return {total,rooms,portals:[...portals.values()].sort((a,b)=>a.name.localeCompare(b.name))}}
// Cash-basis statistics: only actual payment dates; amounts without dates remain visible separately.
function creditedPortals(rows,start,end,property){
 const portals=new Map();let undated=0;
 for(const b of rows){
  if(!isPortal(b)||b.propertyId!==property.id)continue;
  const c=calculate(b);
  if(!Number.isFinite(dateNumber(b.portalPaidDate))){undated+=c.net;continue}
  if(b.portalPaidDate<start||b.portalPaidDate>=end)continue;
  const row=portals.get(b.source)||{id:b.source,name:portalName(property,b.source),count:0};
  row.count++;
  for(const key of ["gross","net","commission","vat","bank","fixed"])row[key]=(row[key]||0)+c[key];
  portals.set(b.source,row)
 }
 return {portals:[...portals.values()],undated}
}
function paymentStats(bookings,start,end,prop,room=""){
 const blank=()=>({depositMethods:Object.fromEntries(DIRECT_METHODS.map(m=>[m,0])),balanceMethods:Object.fromEntries(DIRECT_METHODS.map(m=>[m,0])),deposit:0,balance:0,received:0});
 const dated=blank(),undated=blank();
 for(const b of bookings){if(b.propertyId!==prop.id||(room&&b.room!==room)||isPortal(b))continue;
 for(const kind of ["deposit","balance"]){const amount=b[kind]||0;if(amount<=0)continue;const date=b[kind+"Date"];
 const target=!Number.isFinite(dateNumber(date))?undated:(date>=start&&date<end?dated:null);if(!target)continue;
 for(const [m,v] of paymentParts(b,kind))target[kind+"Methods"][m]+=v;target[kind]+=amount;target.received+=amount;
 }}return {dated,undated};
}
// A restore may roll back bookings, never a serial already assigned to an issued document.
// Permanent reservations survive edits, cancellation, deletion and older backups.
function ledger(s){
 const validName=x=>typeof x==="string"&&x.trim().length>0;
 s.counters??={};
 s.audit??=[];
 if(!Array.isArray(s.audit)||typeof s.counters!=="object"||Array.isArray(s.counters)||
 Object.entries(s.counters).some(([k,v])=>!k.startsWith("[")||!Number.isSafeInteger(v)||v<0))throw Error("Contatori non validi");
 const ids=new Map(), slots=new Map(),deleted=new Set();
 function reserve(r){
  const key=JSON.stringify([r.propertyId,r.date.slice(0,4)]),slot=key+":"+r.serial;
  if(!validName(r.id)||!validName(r.propertyId)||!Number.isFinite(dateNumber(r.date))||!Number.isSafeInteger(r.serial)||r.serial<1||
   ids.has(r.id)&&ids.get(r.id)!==slot||slots.has(slot)&&slots.get(slot)!==r.id)throw Error("Conflitto nella numerazione");
  ids.set(r.id,slot);slots.set(slot,r.id);
  s.counters[key]=Math.max(s.counters[key]||0,r.serial)
 }
 for(const e of s.audit){
  if(!["issue","edit","cancel","delete"].includes(e.action)||!Number.isSafeInteger(e.time)||!Number.isSafeInteger(e.version))throw Error("Storico non valido");
  reserve(e);if(e.action==="delete")deleted.add(e.id)
 }
 for(const r of s.receipts){
  if(deleted.has(r.id))throw Error("Numero eliminato");
  if(r.bookingId!==null){
   const b=receiptDetails(s,r);
   r.originId=b.id;r.snapshot=receiptSnapshot(b);r.bookingId=null
  }
  r.currency??=s.preferences.currency;
  if(!CURRENCIES.includes(r.currency)||["payment","description","fiscal"].some(k=>r[k]!==undefined&&typeof r[k]!=="string"))throw Error("Dati ricevuta non validi");
  r.revision??=1;
  if(!Number.isSafeInteger(r.revision)||r.revision<1)throw Error("Versione non valida");
  if(!ids.has(r.id))record(s,r,"issue");
  reserve(r)
 }
 return s
}
function record(s,r,action){
 const {id,propertyId,date,serial,revision:version}=r;
 s.audit.push({id,propertyId,date,serial,version,action,time:action==="issue"?r.order:Date.now()})
}
function preserveReceipts(previous,next){
 const local=migrate(JSON.parse(JSON.stringify(previous)));
 migrate(next);
 for(const [k,v] of Object.entries(local.counters))next.counters[k]=Math.max(v,next.counters[k]||0);
 next.audit=[...new Map([...local.audit,...next.audit].map(e=>[JSON.stringify(e),e])).values()];
 const deleted=new Set(next.audit.filter(e=>e.action==="delete").map(e=>e.id));
 const docs=new Map(next.receipts.map(r=>[r.id,r]));
 for(const old of local.receipts){
  const r=docs.get(old.id);
  if(r&&old.currency!==r.currency)throw Error("Conflitto valuta ricevuta");
  if(!r||old.revision>=r.revision)docs.set(old.id,old)
 }
 next.receipts=[...docs.values()].filter(r=>!deleted.has(r.id));
 return checkState(ledger(next))
}
function receiptNumbers(receipts){
 const counts=new Map(),used=new Set(),map=Object.create(null);
 const sorted=[...receipts].sort((a,b)=>Number(!!b.serial)-Number(!!a.serial)||a.date.localeCompare(b.date)||a.order-b.order||a.id.localeCompare(b.id));
 for(const r of sorted){
  const y=r.date.slice(0,4),key=JSON.stringify([r.propertyId,y]);
  const serial=r.serial??((counts.get(key)||0)+1);
  if(!Number.isSafeInteger(serial)||serial<1||used.has(key+serial))throw Error("Progressivo ricevuta non valido o duplicato");
  used.add(key+serial);counts.set(key,Math.max(counts.get(key)||0,serial));
  map[r.id]=String(serial).padStart(3,"0")+"/"+y;
 }
 return map
}
// The stamp is a receipt-level record, never part of lodging revenue.
const STAMP_THRESHOLD=7747;
function stampRate(p){return p.stampRate??200}
function validStampRate(n){return Number.isSafeInteger(n)&&n>0&&n<=1000000}
function stampSuggestion(base){return Number.isSafeInteger(base)&&base>STAMP_THRESHOLD}
function receiptStamp(mode,base,rate,identifier=""){
 if(!["auto","apply","exempt"].includes(mode)||!validStampRate(rate)||typeof identifier!=="string"||identifier.length>100)throw Error("Invalid stamp duty / Imposta di bollo non valida");
 const applied=mode==="apply"||(mode==="auto"&&stampSuggestion(base));
 return {mode,amount:applied?rate:0,identifier:applied?identifier.trim():""};
}
function validReceiptStamp(s){return !!s&&(s.chargeGuest===undefined||typeof s.chargeGuest==="boolean")&&["auto","apply","exempt"].includes(s.mode)&&Number.isSafeInteger(s.amount)&&s.amount>=0&&s.amount<=1000000&&typeof s.identifier==="string"&&s.identifier.length<=100&&(s.amount>0||s.identifier==="")&&(s.mode!=="exempt"||s.amount===0)&&(s.mode!=="apply"||s.amount>0)}
function stampAmount(r){return r.stamp?.amount??0}
function stampGuestCharge(r){return r.stamp?.chargeGuest===false?0:stampAmount(r)}
function stampStats(receipts,start,end,propertyId){
 const rows=receipts.filter(r=>!r.cancelled&&r.propertyId===propertyId&&r.date>=start&&r.date<end&&stampAmount(r)>0);
 return {count:rows.length,total:rows.reduce((n,r)=>n+stampAmount(r),0)};
}
function receiptSnapshot(b){
 return {id:b.id,propertyId:b.propertyId,name:b.name,room:b.room,in:b.in,out:b.out,guests:b.guests,exempt:b.exempt,taxEnabled:b.taxEnabled!==false,amount:b.amount,rules:rules(b.rules),source:"Diretta",method:"Altro",deposit:0,balance:0,manualNet:null,notes:"",contact:""};
}
function receiptDetails(s,r){return r.bookingId===null?r.snapshot:s.bookings.find(b=>b.id===r.bookingId)}
function removeBooking(s,id){
 const b=s.bookings.find(b=>b.id===id);if(!b)return s;
 return {...s,bookings:s.bookings.filter(x=>x.id!==id),receipts:s.receipts.map(r=>r.bookingId===id?{...r,bookingId:null,snapshot:receiptSnapshot(b)}:r)};
}
function contactKey(c){const n=String(c.name||"").trim().toLowerCase().replace(/\s+/g," "),v=String(c.contact||"").trim().toLowerCase();return JSON.stringify([n,/^[+\d .()\-]+$/.test(v)?v.replace(/[ .()\-]/g,""):v])}
function validContact(c){return !!(c&&typeof c.id==="string"&&c.id.trim()&&c.id.length<=200&&typeof c.name==="string"&&c.name.trim()&&c.name.length<=200&&typeof c.contact==="string"&&c.contact.length<=300)}
function checkState(s){
 if(!s||s.version!==12||!validPreferences(s.preferences)||!Array.isArray(s.properties)||!Array.isArray(s.bookings)||!Array.isArray(s.receipts)||!Array.isArray(s.costCategories)||!Array.isArray(s.expenses))throw Error("Il file non è un backup valido HostClick.");
 if(s.contacts!==undefined&&(!Array.isArray(s.contacts)||s.contacts.length>20000||!s.contacts.every(validContact)||new Set(s.contacts.map(c=>c.id)).size!==s.contacts.length||new Set(s.contacts.map(contactKey)).size!==s.contacts.length))throw Error("Invalid contacts / Rubrica non valida");
 const validName=x=>typeof x==="string"&&x.trim()&&x.length<=200;
 const pids=new Set(),uids=new Set();
 for(const p of s.properties){
  if(p?.calendar28!==undefined){
   const theme=p.calendar28;
   if(!theme||!validPreferences({currency:s.preferences.currency,colors:theme.colors})||
      !Object.keys(settingsDefaults().colors).every(k=>typeof theme.labels?.[k]==="string"&&theme.labels[k].length<=35))
    throw Error("Preferenze calendario non valide / Invalid calendar preferences");
  }
  if(!p||!validName(p.id)||pids.has(p.id)||!validName(p.name)||!validName(p.receiptTitle)||!validName(p.owner)||!validSettings(p.rules)||(p.stampRate!==undefined&&!validStampRate(p.stampRate))||(p.quoteConditions!==undefined&&(typeof p.quoteConditions!=="string"||p.quoteConditions.length>5000))||!validPayment(p.payment)||!validExtra(p)||!Array.isArray(p.units)||!p.units.length)throw Error("Struttura non valida.");
  if(!Array.isArray(p.portals)||!p.portals.every(validPortal)||new Set(p.portals.map(x=>x.id)).size!==p.portals.length||new Set(p.portals.map(x=>x.name.trim().toLowerCase())).size!==p.portals.length)throw Error("Invalid portal / Portale non valido");
  pids.add(p.id);
  for(const u of p.units){if(!u||!validName(u.id)||uids.has(u.id)||!validName(u.name)||typeof u.address!=="string"||u.address.length>300)throw Error("Camera o indirizzo non valido.");uids.add(u.id)}
 }
 const ids=new Set();
 for(const b of s.bookings){if(!b||ids.has(b.id))throw Error("Prenotazioni duplicate.");ids.add(b.id);const err=validate(b,s.bookings,s.properties);if(err)throw Error(err)}
 const rids=new Set(),bookingIds=new Set();
 for(const r of s.receipts){
  if(!r||!validName(r.id)||rids.has(r.id)||!pids.has(r.propertyId)||!validName(r.structureName)||(r.unitLabel!==undefined&&!validName(r.unitLabel))||!Number.isFinite(dateNumber(r.date))||!Number.isSafeInteger(r.order)||r.order<0||typeof r.owner!=="string"||typeof r.address!=="string"||(r.logo!==undefined&&!validLogo(r.logo)))throw Error("Ricevute non valide.");
  if(r.stamp!==undefined&&!validReceiptStamp(r.stamp))throw Error("Invalid stamp duty / Imposta di bollo non valida");
  if(r.bookingId===null){if(!r.snapshot||r.snapshot.propertyId!==r.propertyId||validate(r.snapshot,[],s.properties))throw Error("Dati della ricevuta archiviata non validi.")}
  else {const b=s.bookings.find(b=>b.id===r.bookingId);if(!b||b.propertyId!==r.propertyId||bookingIds.has(r.bookingId))throw Error("Collegamento della ricevuta non valido.");bookingIds.add(r.bookingId)}
  if(r.kind!==undefined&&(!["Acconto","Saldo","Totale","Personalizzato"].includes(r.kind)||!Number.isSafeInteger(r.paidAmount)||r.paidAmount<=0))throw Error("Pagamento ricevuta non valido");
  rids.add(r.id)
 }
 receiptNumbers(s.receipts);
 const categoryIds=new Set(),categoryNames=new Set(),expenseIds=new Set();
 for(const c of s.costCategories){
  if(!c||!validName(c.id)||!validName(c.name)||categoryIds.has(c.id)||categoryNames.has(c.name.trim().toLowerCase())||typeof c.archived!=="boolean")throw Error("Categoria di costo non valida.");
  categoryIds.add(c.id);categoryNames.add(c.name.trim().toLowerCase());
 }
 for(const e of s.expenses){
  if(!validExpense(e,s)||expenseIds.has(e.id))throw Error("Spesa non valida.");
  expenseIds.add(e.id);
 }
 return s
}
const api={creditedPortals,record,ledger,preserveReceipts,paymentParts,validPaymentParts,contactKey,validContact,STAMP_THRESHOLD,stampRate,validStampRate,stampSuggestion,receiptStamp,stampAmount,stampGuestCharge,stampStats,validQuote,defaultPortals,isPortal,portalName,validPortal,bookingRules,defaultCostCategories,costStats,validExpense,CURRENCIES,configure,localeCode,currencyCode,settingsDefaults,propertyExtra,newProperty,validLogo,validTime,validExtra,validPreferences,validMD,taxableCount,DEFAULTS,METHODS,DIRECT_METHODS,paymentMethod,TAX_CLAUSE,DEFAULT_CLAUSES,paymentDefaults,normalizeIBAN,validIBAN,validDeposit,validPayment,validRequest,requestTarget,requestDue,requestExpired,makeProperties,empty,property,unit,migrate,cents,money,dateNumber,iso,today,addDays,nights,rules,calculate,status,statusLabel,overlaps,validSettings,validate,dateRange,shift,stats,paymentStats,receiptNumbers,receiptSnapshot,receiptDetails,removeBooking,checkState};if(typeof module!=="undefined")module.exports=api;else root.LM=api
})(typeof window!=="undefined"?window:globalThis);
