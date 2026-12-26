/* HostClick portable CSV transfer, v1. JSON is the lossless full archive. */
(function(root){
"use strict";
const schemas={
 contacts:{text:"id name contact",number:"",json:""},
 bookings:{text:"id propertyId room name contact in out source method depositMethod balanceMethod depositDate balanceDate portalPaidDate notes",number:"guests exempt amount deposit balance manualNet",json:"rules quote paymentRequest taxEnabled depositParts balanceParts"},
 receipts:{text:"id propertyId bookingId structureName unitLabel date owner address logo kind originId fiscal payment description",number:"order serial paidAmount revision",json:"snapshot stamp cancelled"},
 expenses:{text:"id propertyId categoryId date notes",number:"amount",json:""}
};
const keys=(s,t)=>s[t].split(" ").filter(Boolean);
const columns=s=>["hostclick_csv","collection","currency",...keys(s,"text"),...keys(s,"number"),...keys(s,"json")];
const copy=x=>JSON.parse(JSON.stringify(x));
const stable=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(stable).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+stable(x[k])).join(",")+"}";
const guard=v=>/^[\s]*[=+\-@]|^[\t\r\n']/.test(v)?"'"+v:v;
const unguard=v=>v.startsWith("'")&&guard(v.slice(1))===v?v.slice(1):v;
const cell=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
function encode(state,kind){
 const s=schemas[kind];if(!s)throw Error("CSV collection invalid");
 const cols=columns(s);
 return "\uFEFF"+[cols,...(state[kind]||[]).map(r=>cols.map(k=>k==="hostclick_csv"?"1":k==="collection"?kind:k==="currency"?(kind==="receipts"?r.currency||state.preferences.currency:state.preferences.currency):keys(s,"json").includes(k)?(r[k]===undefined?"":guard(JSON.stringify(r[k]))):keys(s,"text").includes(k)?guard(String(r[k]??"")):r[k]??""))].map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n";
}
function parse(text){
 text=text.replace(/^\uFEFF/,"");if(!text.trim())throw Error("CSV vuoto / Empty CSV");
 // The delimiter is selected from the header, never from quoted data rows.
 const delim=text.split(/\r?\n/,1)[0].includes(";")?";":",";
 const rows=[];let row=[],v="",quoted=false,closed=false;
 const push=()=>{row.push(v);v="";closed=false};
 const end=()=>{push();if(row.some(x=>x!==""))rows.push(row);row=[]};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){v+='"';i++}else{quoted=false;closed=true}}else v+=c;continue}
  if(c===delim){push();continue}
  if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;end();continue}
  if(closed)throw Error("CSV: caratteri dopo virgolette / unexpected characters after quote");
  if(c==='"'){if(v)throw Error("CSV: virgolette non valide / invalid quote");quoted=true;continue}
  v+=c;
 }
 if(quoted)throw Error("CSV: virgolette non chiuse / unclosed quote");
 if(v||row.length||closed)end();
 return rows;
}
function preview(C,state,text,makeId){
 const rows=parse(text),head=rows.shift();if(!head||new Set(head).size!==head.length)throw Error("CSV: intestazione non valida / invalid header");
 if(rows.length>5000)throw Error("CSV: massimo 5000 righe / maximum 5000 rows");
 const kind=rows[0]?.[head.indexOf("collection")];
 if(!kind||!schemas[kind])throw Error("CSV: nessun dato o categoria non valida / no records or invalid collection");
 const s=schemas[kind],allowed=columns(s);
 if(head.some(k=>!allowed.includes(k))||!["hostclick_csv","collection","currency","id",...(kind==="contacts"?["name","contact"]:["propertyId"])].every(k=>head.includes(k)))throw Error("CSV: usa il modello HostClick / use the HostClick template");
 const next=copy(state),items=[],norm=x=>String(x??"").trim().toLowerCase();
 if(kind==="contacts"&&!next.contacts)next.contacts=[];
 for(let i=0;i<rows.length;i++){
  const cells=rows[i];let label="#"+(i+2);
  try{
   if(cells.length!==head.length)throw Error("Numero colonne / Column count");
   const raw=Object.fromEntries(head.map((k,j)=>[k,cells[j]]));
   if(raw.hostclick_csv!=="1"||raw.collection!==kind||(kind==="receipts"?!C.CURRENCIES.includes(raw.currency):raw.currency!==state.preferences.currency))throw Error("Formato, categoria o valuta diversa / Format, collection or currency mismatch");
   const r={};
   for(const k of keys(s,"text"))if(k in raw)r[k]=unguard(raw[k]);
   for(const k of keys(s,"number"))if(raw[k]!==undefined&&raw[k]!==""){if(!/^-?\d+$/.test(raw[k]))throw Error("Importo o numero non intero / Invalid integer");r[k]=Number(raw[k]);}
   for(const k of keys(s,"json"))if(raw[k])r[k]=JSON.parse(unguard(raw[k]));
   const suppliedId=!!r.id; if(!suppliedId)r.id=makeId();
   if(kind==="bookings"){
    const p=C.property(next,r.propertyId);
    Object.assign(r,{contact:r.contact??"",notes:r.notes??"",source:r.source||"Diretta",method:r.method||"Contanti",guests:r.guests??2,exempt:r.exempt??0,deposit:r.deposit??0,balance:r.balance??0,manualNet:r.manualNet??null});
    for(const k of ["depositMethod","balanceMethod","depositDate","balanceDate","portalPaidDate"])if(!r[k])delete r[k];
    if(!r.rules&&p)r.rules=C.bookingRules(p,r.source);
    label=(r.name||label)+" · "+(r.in||"")+" → "+(r.out||"");
   }else if(kind==="receipts"){
    if(raw.currency!==state.preferences.currency||r.revision)r.currency=raw.currency;for(const k of ["description","payment","fiscal"])if(!r.revision&&!r[k])delete r[k];for(const k of ["kind","originId","paidAmount","serial"])if(!r[k])delete r[k];
    if(!r.bookingId)r.bookingId=null;
    for(const k of ["unitLabel","logo"])if(!r[k])delete r[k];
    label=(r.structureName||label)+" · "+(r.date||"");
   }else if(kind==="contacts"){r.name=(r.name||"").trim();r.contact=(r.contact||"").trim();label=r.name||label;}else {r.notes=r.notes??"";label=(r.date||label)+" · "+(r.amount??"");}
   if(kind==="contacts"&&next.contacts.some(c=>C.contactKey(c)===C.contactKey(r))){items.push({row:i+2,label,status:"duplicate",detail:"Contatto già presente / Existing contact"});continue}
   const same=next[kind].find(x=>x.id===r.id);
   if(same){items.push({row:i+2,label,status:"duplicate",detail:stable(same)===stable(r)?"ID identico / Same ID":"ID già presente; nessuna modifica / Existing ID; unchanged"});continue}
   if(kind==="bookings"&&next.bookings.some(b=>b.propertyId===r.propertyId&&b.room===r.room&&b.in===r.in&&b.out===r.out&&norm(b.name)===norm(r.name))){items.push({row:i+2,label,status:"duplicate",detail:"Stesso soggiorno / Same stay"});continue}
   if(kind==="receipts"&&r.bookingId&&next.receipts.some(x=>x.bookingId===r.bookingId)){items.push({row:i+2,label,status:"duplicate",detail:"Ricevuta già collegata / Existing linked receipt"});continue}
   if(kind==="expenses"&&!suppliedId&&next.expenses.some(x=>x.propertyId===r.propertyId&&x.categoryId===r.categoryId&&x.date===r.date&&x.amount===r.amount&&norm(x.notes)===norm(r.notes))){items.push({row:i+2,label,status:"duplicate",detail:"Spesa identica / Same expense"});continue}
   next[kind].push(r);
   try{C.checkState(next)}catch(e){next[kind].pop();throw e}
   items.push({row:i+2,label,status:"new",detail:""});
  }catch(e){items.push({row:i+2,label,status:"invalid",detail:e.message});}
 }
 return {kind,next,items,added:items.filter(i=>i.status==="new").length,duplicates:items.filter(i=>i.status==="duplicate").length,invalid:items.filter(i=>i.status==="invalid").length};
}
function parseVCard(text){const cards=[],lines=text.replace(/^\uFEFF/,"").replace(/\r?\n[ \t]/g,"").split(/\r?\n/);let c=null;
 for(const line of lines){if(/^BEGIN:VCARD$/i.test(line)){c={name:"",tel:"",email:""};continue}if(/^END:VCARD$/i.test(line)){if(c?.name)cards.push({name:c.name,contact:c.tel||c.email||""});c=null;continue}if(!c)continue;const at=line.indexOf(":");if(at<0)continue;const head=line.slice(0,at),k=head.split(";")[0].split(".").pop().toUpperCase(),v=line.slice(at+1).trim();if(/ENCODING=(QUOTED-PRINTABLE|B|BASE64)/i.test(head))continue;if(k==="FN")c.name=v;if(k==="N"&&!c.name)c.name=v.split(";").reverse().filter(Boolean).join(" ");if(k==="TEL"&&!c.tel)c.tel=v.replace(/^tel:/i,"");if(k==="EMAIL"&&!c.email)c.email=v;}
 if(cards.length>5000)throw Error("Maximum 5000 contacts");return cards}
const api={encode,parse,preview,parseVCard};
if(typeof module!=="undefined")module.exports=api;else root.HCTransfer=api;
})(typeof window!=="undefined"?window:globalThis);
