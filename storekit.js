"use strict";
function storeKitCard(){return subscriptionCard()}
function storeKitBanner(){return ""}
function checkStoreKitSave(next,operation){return checkPlanSave(next,operation)}
function openStoreKit(){openPlan()}
window.HCStoreChanged=refreshStoreKit;
