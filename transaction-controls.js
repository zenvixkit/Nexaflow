(function(){
"use strict";
function attachControls(){
 const app=window.FINOVA_APP,list=document.getElementById("transactionList");
 if(!app||!list||typeof app.getData!=="function")return;
 const transactions=app.getData().transactions||[];
 list.querySelectorAll(".transaction-row").forEach(row=>{
  const details=row.querySelector(".transaction-details"),title=details&&details.querySelector("strong"),meta=details&&details.querySelector("span");
  if(!details||!title||!meta)return;
  const item=transactions.find(t=>t.name===title.textContent&&((t.date+" · "+t.category)===meta.textContent||meta.textContent.includes(t.category)));
  if(!item)return;
  let actions=details.querySelector(".transaction-actions");
  if(!actions){actions=document.createElement("div");actions.className="transaction-actions";actions.setAttribute("role","group");actions.setAttribute("aria-label","Actions for "+item.name);details.appendChild(actions);}
  for(const [label,kind,handler] of [["Edit","edit",()=>app.openEditTransaction(item.id)],["Delete","delete",()=>app.deleteTransaction(item.id)]]){
   let b=actions.querySelector("button."+kind);
   if(!b){b=document.createElement("button");b.type="button";b.className="transaction-action "+kind;actions.appendChild(b);}
   b.textContent=label;b.onclick=handler;
   for(const [k,v] of Object.entries({display:"inline-flex",visibility:"visible",opacity:"1",alignItems:"center",justifyContent:"center",minHeight:"34px",padding:"7px 13px",border:"1px solid #9a8050",borderRadius:"6px",background:kind==="delete"?"#30211f":"#29271f",color:kind==="delete"?"#f0aaa3":"#f0d69d",fontSize:"11px",fontWeight:"800"}))b.style.setProperty(k.replace(/[A-Z]/g,x=>"-"+x.toLowerCase()),v,"important");
  }
  for(const [k,v] of Object.entries({display:"flex",visibility:"visible",opacity:"1",position:"static",width:"100%",justifyContent:"flex-start",gap:"8px",margin:"7px 0 0"}))actions.style.setProperty(k.replace(/[A-Z]/g,x=>"-"+x.toLowerCase()),v,"important");
 });
}
attachControls();
const list=document.getElementById("transactionList");
if(list)new MutationObserver(attachControls).observe(list,{childList:true,subtree:true});
document.addEventListener("finova:data-loaded",attachControls);
window.addEventListener("load",attachControls);
})();