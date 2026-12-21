/* NexaFlow reliable light-theme controller. Both available themes stay light. */
(() => {
 "use strict";
 const body=document.body;
 const button=document.getElementById("themeToggle");
 const menu=document.getElementById("moreMenu");
 const menuTheme=menu?.querySelector('[data-more-action="theme"] span');
 const storageKey="nexaflow-color-theme";
 let mode="white";
 try{mode=localStorage.getItem(storageKey)==="blue"?"blue":"white";}catch(_){}
 function apply(next,announce=false){
  mode=next==="blue"?"blue":"white";
  body.classList.remove("light-theme","theme-blue","dark-theme");
  body.classList.add("light-theme");
  if(mode==="blue")body.classList.add("theme-blue");
  try{localStorage.setItem(storageKey,mode);localStorage.setItem("finova-theme","light");}catch(_){}
  if(button){
   button.setAttribute("aria-label",mode==="white"?"Switch to soft blue theme":"Switch to white theme");
   button.title=button.getAttribute("aria-label");
   const icon=button.querySelector("span");if(icon)icon.textContent=mode==="white"?"☀":"◐";
  }
  if(menuTheme)menuTheme.textContent=mode==="white"?"Switch to soft blue theme":"Switch to white theme";
  if(announce){
   const toast=document.getElementById("toast");
   if(toast){toast.textContent=mode==="white"?"White theme enabled.":"Soft blue theme enabled.";toast.classList.add("show");window.setTimeout(()=>toast.classList.remove("show"),2200);}
  }
 }
 function cycle(){apply(mode==="white"?"blue":"white",true);}
 button?.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();cycle();});
 window.addEventListener("nexaflow:cycle-theme",cycle);
 apply(mode,false);
})();
