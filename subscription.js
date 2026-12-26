"use strict";
/* This standalone web test is separate from the paid Android/iOS builds. */
const webTr=(it,en)=>window.HC_LANG==="en"?en:it;
function entitled(){return HC.initial.webTest===true}
function checkPlanSave(next,operation){return entitled()||operation==="restore"}
function subscriptionCard(){return `<section class="card"><h2>${webTr("Collaudo web","Web test")}</h2><p>${webTr("Funzioni gestionali disponibili per il collaudo con dati fittizi. Nessun acquisto, rinnovo o verifica degli abbonamenti degli store su questa versione.","Management features available for testing with fictional data. No store purchases, renewals or subscription checks in this version.")}</p></section>`}
function planBanner(){return ""}
function openPlan(){openModal(webTr("Collaudo web","Web test"),subscriptionCard())}
async function planAction(){notify(webTr("Gli abbonamenti si gestiscono nelle app degli store.","Subscriptions are managed in the store apps."))}
async function refreshStoreKit(){}
