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

// Portable history. Existing business IDs remain intact (including references on receipts).
// A version descends only from the actual previous revision, never from a wall clock.
const portable=(()=>{
 const collections=["properties","bookings","contacts","receipts","expenses","costCategories"];
 const children=["units","portals"];
 const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 // Deterministic UUIDv8 names for pre-UUID archives. Not a security check.
 function identity(name){
  const words=[2166136261,31,709607,113];
  for(let i=0;i<name.length;i++)for(let j=0;j<4;j++)
   words[j]=Math.imul(words[j]^name.charCodeAt(i),[16777619,2246822519,3266489917,668265263][j]);
  const hex=words.map(n=>(n>>>0).toString(16).padStart(8,"0")).join("");
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-8"+hex.slice(13,16)+"-a"+hex.slice(17,20)+"-"+hex.slice(20)
 }
 function uuid(){
  if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
  const b=globalThis.crypto.getRandomValues(new Uint8Array(16));
  b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  return Array.from(b,(n,i)=>([4,6,8,10].includes(i)?"-":"")+n.toString(16).padStart(2,"0")).join("")
 }
 function rows(s){
  const m=new Map();
  function put(type,parent,r){
   const key=JSON.stringify([type,parent,r.id]);
   if(m.has(key))throw Error("Duplicate ID / ID duplicato");
   m.set(key,r)
  }
  for(const name of collections)for(const r of s[name]){
   if(name==="properties"){
    const {units,portals,...fields}=r;
    put(name,"",fields);
    for(const child of children)for(const item of r[child])put(child,r.id,item)
   }else put(name,"",r)
  }
  const {language,...settings}=s.preferences;
  put("preferences","",{...settings,id:"global"});
  return m
 }
 function baseline(key,row){
  const id=JSON.parse(key)[2],hash=identity(canonical(row));
  return {uuid:uuidPattern.test(id)?id:identity(key),head:identity(key+hash),hash,previous:[],modified:0,deleted:false}
 }
 function index(s){
  const list=rows(s),data=s.transfer31;
  if(data===undefined){
   const initial=new Map([...list].map(([k,r])=>[k,baseline(k,r)]));
   // Legacy receipt audits carry permanent deletion evidence.
   for(const e of s.audit)if(e.action==="delete"){
    const k=JSON.stringify(["receipts","",e.id]);
    initial.set(k,{...baseline(k,null),hash:null,head:identity(canonical(e)),deleted:true,modified:e.time})
   }
   return initial
  }
  if(!data||data.format!==1||!Array.isArray(data.records))throw Error("Invalid transfer format");
  if(data.ledger!==identity(canonical([s.counters,s.audit])))throw Error("Storico ricevute non valido / Invalid receipt ledger");
  const map=new Map();
  for(const [key,m] of data.records){
   const [type,parent,id]=JSON.parse(key);
   if(![...collections,...children,"preferences"].includes(type)||typeof id!=="string"||!id||
      typeof parent!=="string"||key!==JSON.stringify([type,parent,id])||map.has(key)||
      m.uuid!==(uuidPattern.test(id)?id:identity(key))||!uuidPattern.test(m.head)||
      !Array.isArray(m.previous)||m.previous.some(h=>!uuidPattern.test(h))||m.previous.includes(m.head)||
      !Number.isSafeInteger(m.modified)||m.modified<0||m.deleted!==!list.has(key)||
      m.hash!==(m.deleted?null:identity(canonical(list.get(key)))))throw Error("Incomplete or modified JSON / JSON incompleto o modificato");
   map.set(key,m)
  }
  for(const key of list.keys())if(!map.has(key))throw Error("Missing record / Dato mancante");
  return map
 }
 function store(s,map){s.transfer31={format:1,ledger:identity(canonical([s.counters,s.audit])),records:[...map]};return s}
 function prepare(C,raw,local){
  const s=copy(raw);
  if(s.transfer31===undefined){
   function supply(name,list,existing,parent=""){
    for(const row of list||[])if(row.id==null||row.id===""){
     const fields=({id,...rest})=>canonical(rest);
     const matches=(existing||[]).filter(r=>fields(r)===fields(row));
     if(matches.length>1)throw Error("Ambiguous ID / ID ambiguo");
     row.id=matches[0]?.id||identity(JSON.stringify([name,parent,fields(row)]))
    }
   }
   for(const name of collections)supply(name,s[name],local?.[name]);
   for(const p of s.properties||[])for(const name of children)
    supply(name,p[name],local?.properties.find(x=>x.id===p.id)?.[name],p.id)
  }
  if(s.transfer31!==undefined&&(!Array.isArray(s.audit)||!s.counters||!Array.isArray(s.contacts)))throw Error("Incomplete JSON / JSON incompleto");
  const value=C.migrate(s);
  return store(value,index(value))
 }
 function track(before,after){
  const map=index(before),current=rows(after);
  for(const key of new Set([...map.keys(),...current.keys()])){
   const old=map.get(key),row=current.get(key),hash=row?identity(canonical(row)):null;
   if(old?.hash===hash)continue;
   if(!old)map.set(key,{...baseline(key,row),modified:Date.now()});
   else map.set(key,{uuid:old.uuid,head:uuid(),hash,deleted:!row,modified:Date.now(),previous:[...old.previous,old.head]})
  }
  return store(after,map)
 }
 function protectNumbers(local,next,merge){
  const slots=new Map(),ids=new Map();
  for(const item of [...local.audit,...next.audit,...local.receipts,...next.receipts]){
   const slot=JSON.stringify([item.propertyId,item.date.slice(0,4),item.serial]);
   if(slots.has(slot)&&slots.get(slot)!==item.id||ids.has(item.id)&&ids.get(item.id)!==slot)
    throw Error("Conflitto progressivo ricevuta / Receipt number conflict · "+item.serial+" / "+item.date.slice(0,4));
   slots.set(slot,item.id);ids.set(item.id,slot)
  }
  for(const [k,v] of Object.entries(local.counters))next.counters[k]=Math.max(v,next.counters[k]||0);
  if(merge)next.audit=[...new Map([...local.audit,...next.audit].map(e=>[canonical(e),e])).values()]
 }
 function plan(C,current,incoming,merge=true){
  const local=prepare(C,current),file=prepare(C,incoming,local);
  const a=index(local),b=index(file),target=rows(local),source=rows(file);
  const stats={added:0,updated:0,unchanged:0,deleted:0,conflicts:[]};
  const pristine=!local.audit.length&&!Object.keys(local.counters).length&&
   !local.transfer31.records.some(([,m])=>m.deleted)&&canonical([...rows(local)])===canonical([...rows(C.empty())]);
  const combine=merge&&!pristine;
  const previous={audit:local.audit,receipts:local.receipts,counters:local.counters};
  if(combine&&local.preferences.currency!==file.preferences.currency)
   stats.conflicts.push("Valute diverse / Different currencies");
  const keys=combine?b.keys():new Set([...a.keys(),...b.keys()]);
  for(const k of keys){
   const row=source.get(k),old=target.get(k),x=a.get(k),y=b.get(k);
   if(combine&&x&&y){
    if(x.previous.includes(y.head)){if(old)stats.unchanged++;continue}
    if(x.head===y.head&&x.hash!==y.hash){stats.conflicts.push("Versione incoerente / Inconsistent revision");continue}
    if(x.hash===y.hash){
     if(old)stats.unchanged++;
     if(y.previous.includes(x.head))a.set(k,y);
     else if(x.head!==y.head){
      const both=[...new Set([...x.previous,...y.previous,x.head,y.head])].sort();
      a.set(k,{...x,head:identity(canonical(both)),previous:both,modified:Math.max(x.modified,y.modified)})
     }
     continue
    }
    if(!y.previous.includes(x.head)){
     stats.conflicts.push(JSON.parse(k)[0]+" · "+(old?.name||row?.name||old?.serial||row?.serial||JSON.parse(k)[2]));
     continue
    }
   }
   if(!old&&row)stats.added++;
   if(old&&!row)stats.deleted++;
   if(old&&row)stats[canonical(old)===canonical(row)?"unchanged":"updated"]++;
   if(combine){
    if(y.deleted)target.delete(k);else target.set(k,row);
    a.set(k,y)
   }
  }
  if(stats.conflicts.length)return {stats};
  const next=combine?local:file;
  if(combine){
   const nested=new Map();
   for(const name of collections)next[name]=[];
   for(const [k,row] of target){
    const [type,parent]=JSON.parse(k);
    if(type==="preferences"){
     const {id,...prefs}=row;
     if(local.preferences.language)prefs.language=local.preferences.language;
     next.preferences=prefs
    }else if(children.includes(type)){
     if(!nested.has(parent))nested.set(parent,{units:[],portals:[]});
     nested.get(parent)[type].push(row)
    }else next[type].push(row)
   }
   for(const p of next.properties){
    Object.assign(p,nested.get(p.id)||{units:[],portals:[]});nested.delete(p.id)
   }
   if(nested.size)stats.conflicts.push("Camere senza struttura / Missing property");
  }
  try{
   protectNumbers(previous,next,combine);
   C.checkState(next);C.ledger(next);store(next,combine?a:b);index(next)
  }catch(e){stats.conflicts.push(e.message)}
  return {stats,next:stats.conflicts.length?undefined:next}
 }
 return {uuid,prepare,track,plan}
})();
const api={portable,encode,parse,preview,parseVCard};
if(typeof module!=="undefined")module.exports=api;else root.HCTransfer=api;
})(typeof window!=="undefined"?window:globalThis);
