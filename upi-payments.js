/* NexaFlow UPI and merchant payments.
   P2P uses a UPI-app handoff; only provider webhooks confirm merchant payments. */
(function initNexaFlowPayments(){
  "use strict";
  const $=id=>document.getElementById(id);
  const tabs=Array.from(document.querySelectorAll("[data-upi-tab]"));
  const sendPanel=$("nxSendPanel"), bankPanel=$("nxBankPanel");
  if(!tabs.length||!sendPanel||!bankPanel)return;

  tabs.forEach(tab=>tab.addEventListener("click",()=>{
    const selected=tab.dataset.upiTab;
    tabs.forEach(item=>{
      const active=item===tab;
      item.classList.toggle("active",active);
      item.setAttribute("aria-selected",String(active));
      item.tabIndex=active?0:-1;
    });
    sendPanel.hidden=selected!=="send";
    bankPanel.hidden=selected!=="bank";
  }));

  $("nxPaymentsAddBank")?.addEventListener("click",()=>{
    const bankButton=$("nxBankLink");
    if(bankButton){bankButton.click();return;}
    const status=$("nxPaymentsBankStatus");
    if(status)status.textContent="Open the Bank accounts section to start linking. The bank-linking service must be deployed and configured before live consent can begin.";
  });

  const validUPI=value=>/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(value);
  const money=paise=>"₹"+(Number(paise||0)/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
  const setStatus=(id,message,error=false)=>{const el=$(id);if(el){el.textContent=message;el.dataset.error=error?"true":"false";}};

  // Personal UPI transfers are authorized inside the user's chosen UPI app.
  // NexaFlow deliberately does not mark this flow as paid or write a success ledger row.
  $("nxSendForm")?.addEventListener("submit",event=>{
    event.preventDefault();
    const upi=$("nxRecipientUpi").value.trim();
    const amount=Number($("nxSendAmount").value);
    const note=$("nxSendNote").value.trim().slice(0,50);
    if(!validUPI(upi)){setStatus("nxSendStatus","Enter a valid recipient UPI ID.",true);return;}
    if(!Number.isFinite(amount)||amount<1||amount>100000){setStatus("nxSendStatus","Enter an amount between ₹1 and ₹1,00,000.",true);return;}
    const params=new URLSearchParams({pa:upi,pn:upi,am:amount.toFixed(2),cu:"INR"});
    if(note)params.set("tn",note);
    const intent="upi://pay?"+params.toString();
    $("nxSendQrPreview").hidden=false;
    $("nxOpenUPIApp").href=intent;
    if(window.QRCode?.toCanvas){
      window.QRCode.toCanvas($("nxSendQr"),intent,{width:220,margin:2},error=>{
        if(error)setStatus("nxSendStatus","UPI QR could not be generated. You can still try opening your UPI app.",true);
      });
    }else{
      setStatus("nxSendStatus","UPI app link is ready. QR library did not load; use Open UPI app.",true);
    }
    setStatus("nxSendStatus","Payment details prepared. Open the UPI app or scan the QR, verify the recipient name and amount, then authorize there. NexaFlow cannot independently confirm a personal UPI transfer.");
  });

  // Personal receiving QR. It is a static UPI intent, not a verified payment notification.
  $("nxReceivePreview")?.addEventListener("click",()=>{
    const upi=$("nxOwnUpi").value.trim();
    if(!validUPI(upi)){setStatus("nxReceiveStatus","Enter a valid personal UPI ID.",true);$("nxReceivePreviewArea").hidden=true;return;}
    const params=new URLSearchParams({pa:upi,pn:upi,cu:"INR"});
    const intent="upi://pay?"+params.toString();
    $("nxReceiveUpiLabel").textContent=upi;
    $("nxReceivePreviewArea").hidden=false;
    if(window.QRCode?.toCanvas){
      window.QRCode.toCanvas($("nxPersonalQr"),intent,{width:220,margin:2},error=>{
        if(error)setStatus("nxReceiveStatus","Could not render the QR. Check your connection and try again.",true);
      });
      setStatus("nxReceiveStatus","Personal UPI QR generated. Incoming transfers are not automatically verified or reconciled by NexaFlow.");
    }else setStatus("nxReceiveStatus","QR generator did not load. Refresh the page and try again.",true);
  });

  async function getClientSession(){
    const client=window.finovaSupabase;
    if(!client)throw new Error("NexaFlow database connection is unavailable.");
    const {data,error}=await client.auth.getSession();
    if(error)throw error;
    if(!data?.session)throw new Error("Sign in to NexaFlow before creating merchant payment links.");
    return {client,session:data.session};
  }

  $("nxCreatePaymentLink")?.addEventListener("click",async()=>{
    const button=$("nxCreatePaymentLink");
    const amount=Number($("nxMerchantAmount").value);
    const description=$("nxMerchantDescription").value.trim()||"NexaFlow merchant payment";
    $("nxPaymentLinkResult").hidden=true;
    if(!Number.isFinite(amount)||amount<1||amount>1000000){
      setStatus("nxPaymentLinkStatus","Enter an amount between ₹1 and ₹10,00,000.",true);return;
    }
    button.disabled=true;
    setStatus("nxPaymentLinkStatus","Contacting the secure payment service…");
    try{
      const {client}=await getClientSession();
      const {data,error}=await client.functions.invoke("create-razorpay-payment-link",{body:{amount,description}});
      if(error)throw new Error(error.message||"Payment service request failed.");
      if(!data?.short_url)throw new Error(data?.error||"The payment provider did not return a payment link.");
      $("nxPaymentLinkUrl").href=data.short_url;
      $("nxPaymentLinkUrl").textContent=data.short_url;
      $("nxPaymentLinkResult").hidden=false;
      setStatus("nxPaymentLinkStatus","Payment link created. Share it with the customer. The payment is not complete until Razorpay confirms it.");
      await loadPaymentHistory();
    }catch(error){
      const message=error instanceof Error?error.message:"Could not create payment link.";
      setStatus("nxPaymentLinkStatus",message,true);
    }finally{button.disabled=false;}
  });

  $("nxCopyPaymentLink")?.addEventListener("click",async()=>{
    const url=$("nxPaymentLinkUrl")?.href;
    if(!url||url==="#" )return;
    try{await navigator.clipboard.writeText(url);setStatus("nxPaymentLinkStatus","Payment link copied. Share it with your customer.");}
    catch(_){setStatus("nxPaymentLinkStatus","Copy was blocked by the browser. Open the link and copy it from the address bar.",true);}
  });

  async function loadPaymentHistory(){
    const host=$("nxPaymentHistory");
    if(!host||!window.finovaSupabase)return;
    const {data:{session}}=await window.finovaSupabase.auth.getSession().catch(()=>({data:{session:null}}));
    if(!session){host.textContent="Sign in to view your merchant payment requests.";return;}
    const {data,error}=await window.finovaSupabase.from("payment_orders")
      .select("description,amount_paise,status,short_url,created_at,paid_at")
      .order("created_at",{ascending:false}).limit(8);
    host.replaceChildren();
    if(error){
      const p=document.createElement("p");p.className="muted-copy";p.textContent="Payment history is unavailable until the payment database migration is applied.";host.append(p);return;
    }
    if(!data?.length){
      const p=document.createElement("p");p.className="muted-copy";p.textContent="No merchant payment requests yet.";host.append(p);return;
    }
    data.forEach(item=>{
      const row=document.createElement("div");row.className="nx-payment-history-row";
      const detail=document.createElement("div");
      const title=document.createElement("strong");title.textContent=item.description;
      const meta=document.createElement("small");meta.textContent=new Date(item.created_at).toLocaleString("en-IN");
      detail.append(title,meta);
      const right=document.createElement("div");right.className="nx-payment-history-right";
      const amount=document.createElement("strong");amount.textContent=money(item.amount_paise);
      const status=document.createElement("span");status.className="nx-payment-status "+(item.status==="paid"?"is-paid":"");status.textContent=item.status.toUpperCase();
      right.append(amount,status);row.append(detail,right);
      if(item.short_url&&item.status!=="paid"){
        const link=document.createElement("a");link.href=item.short_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Open link";row.append(link);
      }
      host.append(row);
    });
  }

  const client=window.finovaSupabase;
  if(client){
    client.auth.onAuthStateChange((_event,session)=>{if(session?.user)loadPaymentHistory();});
    client.auth.getSession().then(({data})=>{if(data?.session)loadPaymentHistory();}).catch(()=>{});
  }
})();
