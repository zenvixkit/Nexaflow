/* NexaFlow payments home: UPI handoff + user-confirmed categorized ledger entry. */
(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const form=$("nxHomeSendForm");
  if(!form)return;
  const recipient=$("nxHomeRecipient"),amount=$("nxHomeAmount"),note=$("nxHomeNote"),category=$("nxHomeCategory");
  const status=$("nxHomePayStatus"),confirmWrap=$("nxHomeConfirmWrap"),confirmButton=$("nxHomeConfirmPaid"),cancelButton=$("nxHomeCancelPay");
  let pending=null,categoryTouched=false;
  const setStatus=(message,error=false)=>{status.textContent=message;status.dataset.error=String(error);};
  const rules=[
    ["Food & dining",/restaurant|cafe|coffee|food|lunch|dinner|breakfast|swiggy|zomato|pizza|hotel|bakery/],
    ["Groceries",/grocery|groceries|supermarket|vegetable|milk|provision|bigbasket|zepto|blinkit/],
    ["Transport",/uber|ola|rapido|fuel|petrol|diesel|metro|bus|train|taxi|parking|travel/],
    ["Shopping",/amazon|flipkart|shopping|clothes|fashion|store|mall|purchase/],
    ["Bills & utilities",/electricity|eb|water bill|recharge|mobile bill|internet|broadband|gas bill|utility/],
    ["Education",/college|school|tuition|course|books|exam|education|fees/],
    ["Health",/hospital|doctor|pharmacy|medical|medicine|clinic|health/],
    ["Entertainment",/movie|cinema|netflix|spotify|game|entertainment/],
    ["Rent",/rent|landlord|house rent/]
  ];
  function suggestCategory(){
    if(categoryTouched)return;
    const text=(recipient.value+" "+note.value).toLowerCase();
    const match=rules.find(([,pattern])=>pattern.test(text));
    if(match)category.value=match[0];
  }
  category.addEventListener("change",()=>{categoryTouched=true;});
  recipient.addEventListener("input",suggestCategory);
  note.addEventListener("input",suggestCategory);
  function ensureQrArea(){
    let area=$("nxHomeQrArea");
    if(area)return area;
    area=document.createElement("div");area.id="nxHomeQrArea";area.className="nx-home-qr";
    const canvas=document.createElement("canvas");canvas.id="nxHomeQr";canvas.width=220;canvas.height=220;
    const caption=document.createElement("p");caption.textContent="Scan with a UPI app on your phone to continue.";
    const link=document.createElement("a");link.id="nxHomeOpenUPI";link.className="nx-pay-primary";link.textContent="Open UPI app →";link.rel="nofollow";
    area.append(canvas,caption,link);status.after(area);return area;
  }
  function resetPending(){
    pending=null;confirmWrap.hidden=true;
    const area=$("nxHomeQrArea");if(area)area.hidden=true;
  }
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const upi=recipient.value.trim(),value=Number(amount.value),description=note.value.trim().slice(0,50);
    if(!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(upi)){setStatus("Enter a valid recipient UPI ID.",true);recipient.focus();return;}
    if(!Number.isFinite(value)||value<1||value>100000){setStatus("Enter an amount between ₹1 and ₹1,00,000.",true);amount.focus();return;}
    if(!category.value){setStatus("Choose a payment category.",true);category.focus();return;}
    const params=new URLSearchParams({pa:upi,pn:upi,am:value.toFixed(2),cu:"INR"});
    if(description)params.set("tn",description);
    const intent="upi://pay?"+params.toString();
    pending={upi,amount:value,category:category.value,description:description||"UPI payment"};
    const area=ensureQrArea();area.hidden=false;
    $("nxHomeOpenUPI").href=intent;
    if(window.QRCode?.toCanvas){
      window.QRCode.toCanvas($("nxHomeQr"),intent,{width:220,margin:2},error=>{
        if(error)setStatus("QR could not be generated. Use Open UPI app instead.",true);
      });
    }
    confirmWrap.hidden=false;
    setStatus("Payment request prepared. Review the recipient and amount in your UPI app before authorizing. NexaFlow does not receive your UPI PIN.");
    // Attempt app handoff on mobile; the visible link and QR remain as fallbacks.
    if(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)){
      try{window.location.href=intent;}catch(_){/* Keep the manual UPI link available. */}
    }
  });
  cancelButton.addEventListener("click",()=>{resetPending();setStatus("Payment draft cancelled. No transaction was saved.");});
  confirmButton.addEventListener("click",async()=>{
    if(!pending)return;
    const db=window.FINOVA_DB;
    if(!db?.insertTransaction){setStatus("Your secure account connection is not ready. Sign in again before saving this payment.",true);return;}
    confirmButton.disabled=true;
    try{
      await db.insertTransaction({name:pending.description+" · "+pending.upi,category:pending.category,type:"expense",amount:pending.amount});
      await db.refreshAccountData();
      document.dispatchEvent(new CustomEvent("finova:data-changed"));
      setStatus("Saved to your NexaFlow expense history under "+pending.category+". This entry reflects your confirmation; it has not been independently verified by your bank.");
      resetPending();
      form.reset();categoryTouched=false;category.value="Other";
    }catch(error){
      setStatus("Could not save this payment to your history: "+(error?.message||"Please try again."),true);
    }finally{confirmButton.disabled=false;}
  });
})();
