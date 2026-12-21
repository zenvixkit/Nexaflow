/* NexaFlow UPI Payments - Step 1: interface and client-side validation only */
(function initNexaFlowUPI(){
  "use strict";
  const byId=id=>document.getElementById(id);
  const tabs=Array.from(document.querySelectorAll("[data-upi-tab]"));
  const sendPanel=byId("nxSendPanel");
  const receivePanel=byId("nxReceivePanel");
  if(!tabs.length||!sendPanel||!receivePanel)return;

  tabs.forEach(tab=>{
    tab.addEventListener("click",()=>{
      const selected=tab.dataset.upiTab;
      tabs.forEach(item=>{
        const active=item===tab;
        item.classList.toggle("active",active);
        item.setAttribute("aria-selected",String(active));
        item.tabIndex=active?0:-1;
      });
      sendPanel.hidden=selected!=="send";
      receivePanel.hidden=selected!=="receive";
    });
  });

  function isValidUpi(value){
    return /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(value);
  }

  const sendForm=byId("nxSendForm");
  sendForm?.addEventListener("submit",event=>{
    event.preventDefault();
    const upi=byId("nxRecipientUpi").value.trim();
    const amount=Number(byId("nxSendAmount").value);
    const status=byId("nxSendStatus");
    if(!isValidUpi(upi)){
      status.textContent="Enter a valid UPI ID, such as name@bank.";
      return;
    }
    if(!Number.isFinite(amount)||amount<1||amount>100000){
      status.textContent="Enter an amount between ₹1 and ₹1,00,000.";
      return;
    }
    status.textContent="Details validated. Payment provider onboarding is pending; no payment has been initiated and no money has been transferred.";
  });

  byId("nxReceivePreview")?.addEventListener("click",()=>{
    const upi=byId("nxOwnUpi").value.trim();
    const status=byId("nxReceiveStatus");
    const preview=byId("nxReceivePreviewArea");
    if(!isValidUpi(upi)){
      status.textContent="Enter a valid UPI ID.";
      preview.hidden=true;
      return;
    }
    byId("nxReceiveUpiLabel").textContent=upi;
    preview.hidden=false;
    status.textContent="UPI ID format validated. QR generation and payment verification will be connected after provider onboarding.";
  });
})();
