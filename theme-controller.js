/* NexaFlow light/dark theme controller — applies consistently and persists. */
(() => {
 "use strict";
 const body=document.body,root=document.documentElement;
 const button=document.getElementById("themeToggle");
 const menu=document.getElementById("moreMenu");
 const menuTheme=menu?.querySelector('[data-more-action="theme"] span');
 const storageKey="nexaflow-color-theme";
 let mode="light";
 try{mode=localStorage.getItem(storageKey)==="dark"?"dark":"light";}catch(_){}
 function apply(next,announce=false){
  mode=next==="dark"?"dark":"light";
  body.classList.toggle("dark-theme",mode==="dark");
  body.classList.toggle("light-theme",mode==="light");
  body.classList.remove("theme-blue");
  root.dataset.theme=mode;
  root.style.colorScheme=mode;
  body.style.colorScheme=mode;
  try{localStorage.setItem(storageKey,mode);localStorage.setItem("finova-theme",mode);}catch(_){}
  const label=mode==="dark"?"Switch to light theme":"Switch to dark theme";
  if(button){button.setAttribute("aria-label",label);button.title=label;const icon=button.querySelector("span");if(icon)icon.textContent=mode==="dark"?"☾":"☀";}
  if(menuTheme)menuTheme.textContent=label;
  if(announce){
   const toast=document.getElementById("toast");
   if(toast){toast.textContent=mode==="dark"?"Dark theme enabled.":"Light theme enabled.";toast.classList.add("show");window.setTimeout(()=>toast.classList.remove("show"),2200);}
  }
 }
 function toggle(){apply(mode==="dark"?"light":"dark",true);}
 button?.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();toggle();});
 window.addEventListener("nexaflow:cycle-theme",toggle);
 apply(mode,false);
})();
