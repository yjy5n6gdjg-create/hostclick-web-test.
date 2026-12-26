/* A self-contained, offline PDF report generator. Standard PDF Type 1 fonts,
   WinAnsi text encoding, and vector tables/charts; no external dependencies. */
(function(root){
"use strict";
const W=595.28,H=841.89,M=43,CW=W-2*M;
const color={ink:[.10,.19,.17],muted:[.37,.43,.40],green:[.10,.23,.22],mid:[.24,.48,.41],palebg:[.94,.96,.94],line:[.83,.87,.84],gold:[.68,.54,.32],white:[1,1,1]};
const cp1252={0x20ac:128,0x201a:130,0x0192:131,0x201e:132,0x2026:133,0x2020:134,0x2021:135,0x02c6:136,0x2030:137,0x0160:138,0x2039:139,0x0152:140,0x017d:142,0x2018:145,0x2019:146,0x201c:147,0x201d:148,0x2022:149,0x2013:150,0x2014:151,0x02dc:152,0x2122:153,0x0161:154,0x203a:155,0x0153:156,0x017e:158,0x0178:159};
function enc(s){let out="";for(const ch of String(s??"").replace(/\u202f/g," ")){const n=ch.codePointAt(0);let q=(n>=32&&n<=126)||(n>=160&&n<=255)?n:cp1252[n];if(q===undefined){const a=ch.normalize("NFKD").replace(/[\u0300-\u036f]/g,"");q=a.length===1&&a.charCodeAt(0)>=32&&a.charCodeAt(0)<=126?a.charCodeAt(0):63}out+=q.toString(16).padStart(2,"0")}return "<"+out+">"}
// Conservative width estimate of Helvetica text; generous wrapping avoids out-of-bounds.
// Upper bounds for Helvetica and Helvetica Bold, including long unbroken names.
function measure(s,size,bold=false){
 let width=0;
 for(const ch of s)width+=(" ilI.,:;!'|".includes(ch)?.34:"mwMW@%".includes(ch)?1.02:/[A-Z]/.test(ch)?.80:/[a-z0-9]/.test(ch)?.64:1.04);
 return width*size
}
function wrap(text,max,size,bold=false){let words=String(text).split(/\s+/).filter(Boolean),lines=[],line="";for(let word of words){if(measure(word,size,bold)>max){if(line){lines.push(line);line=""}let part="";for(const ch of word){if(part&&measure(part+ch,size,bold)>max){lines.push(part);part=ch}else part+=ch}line=part;continue}const proposed=line?line+" "+word:word;if(line&&measure(proposed,size,bold)>max){lines.push(line);line=word}else line=proposed}if(line)lines.push(line);return lines.length?lines:[""]}
const f=n=>Number(n).toFixed(2);
const rgb=c=>c.map(f).join(" ");
let currency="EUR",locale="it-IT";
function money(cents){return (cents/100).toLocaleString(locale,{style:"currency",currency,currencyDisplay:currency==="EUR"?"symbol":"code"}).replace(/\u00a0|\u202f/g," ")}
const integer=n=>n.toLocaleString(locale);
const pct=n=>Number(n||0).toLocaleString(locale,{maximumFractionDigits:1,minimumFractionDigits:0})+"%";
const date=s=>String(s).split("-").reverse().join("/");
function lastDay(exclusive){const d=new Date(exclusive+"T00:00:00Z");d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)}
function stayDays(a,b){return Math.max(1,Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000))}
function create(data){
 currency=data.currency||"EUR";locale=data.locale||"it-IT";
 const p=data.property,t=data.total,rooms=data.rooms,start=data.start,end=data.end,days=stayDays(start,end),period=date(start)+" – "+date(lastDay(end));
 const pages=[];let page,y;
 const add=c=>page.push(c);
 function text(x,top,s,size=10,bold=false,c=color.ink,align="left"){
  const tx=align==="right"?x-measure(s,size,bold):x;
  add("BT /"+(bold?"F2":"F1")+" "+f(size)+" Tf "+rgb(c)+" rg 1 0 0 1 "+f(tx)+" "+f(H-top-size)+" Tm "+enc(s)+" Tj ET");
 }
 function rect(x,top,w,h,fill){add(rgb(fill)+" rg "+f(x)+" "+f(H-top-h)+" "+f(w)+" "+f(h)+" re f")}
 function rule(x,top,w){add(rgb(color.line)+" RG .75 w "+f(x)+" "+f(H-top)+" m "+f(x+w)+" "+f(H-top)+" l S")}
 function labelLines(x,top,s,max,size=10,bold=false,fill=color.ink,limit=99){let lines=wrap(s,max,size,bold);if(lines.length>limit){lines=lines.slice(0,limit);lines[limit-1]=lines[limit-1].slice(0,-1)+"…"}lines.forEach((v,i)=>text(x,top+i*(size+3),v,size,bold,fill));return lines.length*(size+3)}
 function newPage(){
  page=[];pages.push(page);
  rect(0,0,W,8,color.green);
  text(M,28,"HOSTCLICK MANAGER",10,true,color.mid);
  let title=wrap(p.name,CW,24,true).slice(0,3);
  title.forEach((line,i)=>text(M,45+i*27,line,24,true,color.green));
  const top=45+title.length*27+5;
  text(M,top,"Report statistiche",13,true);text(M,top+22,"Periodo: "+period,11,false,color.muted);rule(M,top+42,CW);
  y=top+55;
 }
 function ensure(height){if(y+height>H-76)newPage()}
 function section(title){ensure(43);text(M,y,title,13,true,color.green);y+=22}
 function line(label,value){ensure(23);const lines=wrap(label,CW-170,10);const h=Math.max(22,lines.length*13+5);ensure(h);labelLines(M,y+2,label,CW-170,10);text(W-M,y+2,value,10,true,color.ink,"right");rule(M,y+h-1,CW);y+=h}
 function cards(items){
  const gap=10,col=(CW-gap)/2;for(let i=0;i<items.length;i+=2){ensure(59);items.slice(i,i+2).forEach(([label,value],j)=>{const x=M+j*(col+gap);rect(x,y,col,54,color.palebg);text(x+9,y+8,label,9,false,color.muted);text(x+9,y+25,value,17,true,color.green)});y+=62}
 }
 function bar(label,value,max,display,suffix=""){
  const h=32;ensure(h);text(M,y,label,10);text(W-M,y,display+(suffix?" · "+suffix:""),10,true,color.ink,"right");
  rect(M,y+15,CW,6,color.palebg);if(max>0&&value>0)rect(M,y+15,Math.min(CW,CW*value/max),6,color.mid);y+=h;
 }
 function paragraph(s){let lines=wrap(s,CW,9);ensure(lines.length*12+5);lines.forEach((l,i)=>text(M,y+i*12,l,9,false,color.muted));y+=lines.length*12+6}
 newPage();
 cards([["Lordo soggiorni",money(t.gross)],["Netto soggiorni",money(t.net)],["Prezzo medio / notte",money(t.n?Math.round(t.gross/t.n):0)],["Tassa di soggiorno",money(t.tax)]]);
 section("Pagamenti diretti");
 [["Prenotazioni dirette · lordo",t.direct],["Acconti effettivamente versati",t.deposit],["Saldi effettivamente versati",t.balance],["Pagamenti diretti registrati",t.received],["Saldo diretto da ricevere",t.due]].forEach(([l,v])=>line(l,money(v)));y+=10;
 section("Portali di prenotazione");
 [["Lordo portali",t.bookingGross],["Netto portali",t.bookingNet],["Commissioni portali",t.commission],["IVA sulle commissioni",t.vat],["Commissioni bancarie",t.bank],["Costi fissi",t.fixed||0],["Scostamento da netti modificati",t.bookingNet-(t.bookingGross-t.commission-t.vat-t.bank-(t.fixed||0))]].forEach(([l,v])=>line(l,money(v)));y+=10;
 section("Metodi di pagamento · versato + lordo portali");
 const methods=["Contanti","POS","Bonifico","Booking","Altro"];
 const methodsTotal=Object.values(t.methods).reduce((a,b)=>a+b,0);
 // Compact 24pt chart rows leave room for all payment methods; labels above bar.
 for(const m of methods){ensure(25);const amount=t.methods[m]||0;text(M,y,m==="Booking"?"Portali":m,9);text(W-M,y,money(amount)+" · "+pct(methodsTotal?amount/methodsTotal*100:0),9,true,color.ink,"right");rect(M,y+13,CW,4,color.palebg);if(methodsTotal>0&&amount>0)rect(M,y+13,CW*amount/methodsTotal,4,color.mid);y+=25}
 if(data.payments){
 section("Incassi effettivi · per data di pagamento");
 for(const m of methods.filter(m=>m!=="Booking")){const d=data.payments.dated.depositMethods[m]||0,b=data.payments.dated.balanceMethods[m]||0;line(m+" · "+"Acconti",money(d));line(m+" · "+"Saldi",money(b));}
 line("Totale",money(data.payments.dated.received));
 if(data.payments.undated.received){section("Incassi senza data (tutti i periodi)");for(const m of methods.filter(m=>m!=="Booking")){const d=data.payments.undated.depositMethods[m]||0,b=data.payments.undated.balanceMethods[m]||0;line(m+" · "+"Acconti",money(d));line(m+" · "+"Saldi",money(b));}line("Totale",money(data.payments.undated.received));}
 section("Pagamenti diretti · per periodo di soggiorno");
 for(const m of methods.filter(m=>m!=="Booking")){line(m+" · "+"Acconti",money(t.depositMethods[m]||0));line(m+" · "+"Saldi",money(t.balanceMethods[m]||0));}
 }
 paragraph("Il netto dei portali è calcolato o inserito manualmente: non è una conferma di accredito bancario.");
 newPage();
 section("Occupazione e ospiti");
 cards([["Prenotazioni nel periodo",integer(t.count)],["Notti vendute",integer(t.n)],["Occupazione media",pct(t.n/(days*p.units.length)*100)],["Totale ospiti",integer(t.guests)]]);
 [["Ospiti paganti tassa",t.paying],["Ospiti esenti",t.exempt],["Pernottamenti ospiti paganti",t.payingNights],["Pernottamenti ospiti esenti",t.exemptNights],["Pernottamenti tassati",t.taxableNights]].forEach(([l,v])=>line(l,integer(v)));line("Tassa di soggiorno",money(t.tax));y+=12;
 section("Confronto unità · importi lordi");
 const max=Math.max(0,...p.units.map(u=>rooms[u.id].gross));
 for(const u of p.units){
  const lines=wrap(u.name,CW-190,10);
  if(lines.length<=1)bar(u.name,rooms[u.id].gross,max,money(rooms[u.id].gross));
  else {ensure(lines.length*13+20);labelLines(M,y,u.name,CW-190,10);text(W-M,y,money(rooms[u.id].gross),10,true,color.ink,"right");y+=lines.length*13;rect(M,y,CW,5,color.palebg);if(max>0&&rooms[u.id].gross>0)rect(M,y,CW*rooms[u.id].gross/max,5,color.mid);y+=14}
 }
 paragraph("Gli importi sono ripartiti per notte del soggiorno nel periodo selezionato, non per data del movimento bancario. Ospiti e prenotazioni sono contati una volta per soggiorno presente nel periodo.");
 if(data.portals?.length){
 newPage();section("Dettaglio per portale");
 for(const a of data.portals){
  const ls=wrap(a.name,CW,13,true);ensure(ls.length*16+185);
  labelLines(M,y,a.name,CW,13,true,color.green);y+=ls.length*16+5;
  [["Prenotazioni",integer(a.count)],["Lordo",money(a.gross)],["Netto",money(a.net)],["Commissioni",money(a.commission)],["IVA sulle commissioni",money(a.vat)],["Spese di pagamento",money(a.bank)],["Costi fissi",money(a.fixed)],["Differenza netto manuale",money(a.net-(a.gross-a.commission-a.vat-a.bank-a.fixed))]].forEach(([l,v])=>line(l,v));
  y+=12;
 }
 paragraph("I costi dei portali sono già sottratti dal netto soggiorni. Non registrarli di nuovo tra le altre spese.");
 }
 // Costs use the same selected property and period as the accommodation report.
 if(data.costs){
  const cost=data.costs;
  newPage();section("Costi registrati");
  cards([["Costi registrati",money(cost.total)],["Netto dopo i costi",money(t.net-cost.total)]]);
  paragraph("Netto soggiorni meno costi registrati. Tassa di soggiorno esclusa. \u00c8 un risultato gestionale stimato, non flusso di cassa n\u00e9 utile fiscale. I costi sono conteggiati per data della spesa registrata.");
  section("Costi per categoria");
  if(!cost.groups.length)paragraph("Nessun costo registrato nel periodo selezionato.");
  for(const g of cost.groups){
   const ls=wrap(g.name,CW-180,10),h=ls.length*13+17;ensure(h);
   labelLines(M,y,g.name,CW-180,10);text(W-M,y,money(g.amount)+" · "+pct(cost.total?g.amount/cost.total*100:0),10,true,color.ink,"right");
   y+=ls.length*13;rect(M,y,CW,5,color.palebg);if(cost.total>0)rect(M,y,CW*g.amount/cost.total,5,color.mid);y+=17;
  }
  if(cost.items.length){y+=12;section("Registro spese");for(const item of cost.items)line(date(item.date)+" · "+item.name,money(item.amount));}
 }
 // A separate detailed page keeps unit-level values legible, regardless of unit count.
 newPage();section("Dettaglio per camera / unità");
 for(const u of p.units){
  const a=rooms[u.id],ls=wrap(u.name,CW-16,13,true),height=ls.length*16+148;
  ensure(height+11);rect(M,y,CW,ls.length*16+140,color.palebg);labelLines(M+8,y+7,u.name,CW-16,13,true,color.green);
  let yy=y+ls.length*16+10;const items=[
   ["Lordo soggiorni",money(a.gross)],["Netto soggiorni",money(a.net)],["Media per notte",money(a.n?Math.round(a.gross/a.n):0)],
   ["Notti vendute",integer(a.n)],["Occupazione",pct(a.n/days*100)],["Prenotazioni",integer(a.count)],
   ["Ospiti",integer(a.guests)],["Ospiti paganti",integer(a.paying)],["Ospiti esenti",integer(a.exempt)],
   ["Pernott. paganti",integer(a.payingNights)],["Pernott. esenti",integer(a.exemptNights)],["Pernott. tassati",integer(a.taxableNights)]
  ];
  const width=(CW-16)/3;items.forEach(([label,value],i)=>{const x=M+8+(i%3)*width,top=yy+Math.floor(i/3)*28;text(x,top,label,8,false,color.muted);text(x,top+11,value,11,true,color.ink)});
  text(M+8,yy+114,"Tassa di soggiorno",9,true,color.green);text(W-M-8,yy+114,money(a.tax),10,true,color.green,"right");
  y+=height+11;
 }
 // Page footers are written after pagination so the total count is accurate.
 for(let i=0;i<pages.length;i++){page=pages[i];rule(M,H-42,CW);text(M,H-30,"Report generato dal gestionale",9,false,color.muted);text(W-M,H-30,"Pagina "+(i+1)+" di "+pages.length,9,true,color.muted,"right")}
 const objects=["","<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
 const ids=[];
 for(const commands of pages){const pid=objects.length,cid=pid+1;ids.push(pid+" 0 R");const stream=commands.join("\n")+"\n";objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+cid+" 0 R >>");objects.push("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream")}
 objects[2]="<< /Type /Pages /Count "+pages.length+" /Kids ["+ids.join(" ")+"] >>";
 let src="%PDF-1.4\n% Offline statistics report\n",offsets=[0];
 for(let i=1;i<objects.length;i++){offsets[i]=src.length;src+=i+" 0 obj\n"+objects[i]+"\nendobj\n"}
 const xref=src.length;src+="xref\n0 "+objects.length+"\n0000000000 65535 f \n";for(let i=1;i<objects.length;i++)src+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";
 src+="trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return new TextEncoder().encode(src);
}
function simple(rows){const pages=[];let lines=[];for(const row of rows){for(const line of wrap(row.join("  |  "),CW,10)){if(lines.length>=45){pages.push(lines);lines=[]}lines.push(line)}}if(lines.length)pages.push(lines);const objects=["","<< /Type /Catalog /Pages 2 0 R >>","","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];const ids=[];for(const lines of pages){const id=objects.length;ids.push(id+" 0 R");const stream=lines.map((l,i)=>"BT /F1 10 Tf 43 "+(790-i*16)+" Td "+enc(l)+" Tj ET").join("\n")+"\n";objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(id+1)+" 0 R >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream")}objects[2]="<< /Type /Pages /Count "+pages.length+" /Kids ["+ids.join(" ")+"] >>";return encodeObjects(objects)}
function encodeObjects(objects){let src="%PDF-1.4\n",off=[0];for(let i=1;i<objects.length;i++){off[i]=src.length;src+=i+" 0 obj\n"+objects[i]+"\nendobj\n"}const x=src.length;src+="xref\n0 "+objects.length+"\n0000000000 65535 f \n";for(let i=1;i<objects.length;i++)src+=String(off[i]).padStart(10,"0")+" 00000 n \n";src+="trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+x+"\n%%EOF\n";return new TextEncoder().encode(src)}
function documentPDF(text,stamp){
 // Delegate unrepresentable glyphs to the system print engine instead of substituting names.
 for(const ch of text){
  const n=ch.codePointAt(0);
  if(n>255&&n!==0x202f&&cp1252[n]===undefined)return null
 }
 const pages=[[]];
 let y=786;
 const page=()=>pages[pages.length-1];
 function ensure(height){if(y-height<54){pages.push([]);y=786}}
 text.split(/\r?\n/).forEach((value,index)=>{
  const heading=index===0||index===2||value.startsWith("Totale:");
  const size=heading?15:11;
  for(const line of wrap(value,CW-12,size,heading)){
   ensure(size+7);
   page().push("BT /"+(heading?"F2":"F1")+" "+size+" Tf "+(heading?"0.06 0.30 0.29":"0.12 0.16 0.20")+" rg 43 "+y+" Td "+enc(line)+" Tj ET");
   y-=size+7
  }
 });
 if(stamp){
  ensure(154);
  page().push("BT /F1 10 Tf 43 "+(y-12)+" Td "+enc("Spazio riservato alla marca da bollo, ove dovuta")+" Tj ET",
   "0.55 G 43 "+(y-138)+" 136.1 113.4 re S")
 }
 const objects=["","<< /Type /Catalog /Pages 2 0 R >>","","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
 const ids=[];
 pages.forEach((lines,i)=>{
  const id=objects.length;ids.push(id+" 0 R");
  lines.push("BT /F1 9 Tf 43 31 Td "+enc("HostClick Manager     "+(i+1)+" / "+pages.length)+" Tj ET");
  const stream=lines.join("\n")+"\n";
  objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents "+(id+1)+" 0 R >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream")
 });
 objects[2]="<< /Type /Pages /Count "+pages.length+" /Kids ["+ids.join(" ")+"] >>";
 return encodeObjects(objects)
}
const api={create,simple,document:documentPDF};if(typeof module!=="undefined")module.exports=api;else root.StatsPDF=api;
})(typeof window!=="undefined"?window:globalThis);
