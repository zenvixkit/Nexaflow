/* FINOVA theme controller: white/gold light mode, charcoal/gold dark mode. */
(() => {
 "use strict";
 const root=document.documentElement;
 const body=document.body;
 const button=document.getElementById("themeToggle");
 const menu=document.getElementById("moreMenu");
 const menuTheme=menu?.querySelector('[data-more-action="theme"] span');
 const key="nexaflow-color-theme";
 let mode="light";
 try{
  const saved=localStorage.getItem(key)||localStorage.getItem("finova-theme");
  mode=saved==="dark"?"dark":"light";
 }catch(_){}
 function render(next,announce=false){
  mode=next==="dark"?"dark":"light";
  body.classList.toggle("dark-theme",mode==="dark");
  body.classList.toggle("light-theme",mode==="light");
  root.dataset.theme=mode;
  root.style.colorScheme=mode;
  body.style.colorScheme=mode;
  try{localStorage.setItem(key,mode);localStorage.setItem("finova-theme",mode);}catch(_){}
  const label=mode==="dark"?"Switch to light theme":"Switch to dark theme";
  if(button){
   button.setAttribute("aria-label",label);
   button.setAttribute("title",label);
   const icon=button.querySelector("span");
   if(icon)icon.textContent=mode==="dark"?"☀":"☾";
  }
  if(menuTheme)menuTheme.textContent=label;
  if(announce){
   const toast=document.getElementById("toast");
   if(toast){
    toast.textContent=mode==="dark"?"Dark theme enabled.":"Light theme enabled.";
    toast.classList.add("show");
    clearTimeout(render.toastTimer);
    render.toastTimer=setTimeout(()=>toast.classList.remove("show"),2200);
   }
  }
 }
 const toggle=()=>render(mode==="dark"?"light":"dark",true);
 button?.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();toggle();});
 window.addEventListener("nexaflow:cycle-theme",toggle);
 window.addEventListener("storage",event=>{if(event.key===key||event.key==="finova-theme")render(event.newValue==="dark"?"dark":"light",false);});
 render(mode,false);
})();
