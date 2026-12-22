/* Desktop-friendly UPI QR scanner for NexaFlow.
   Camera starts only after an explicit user action. Scanning only prefills the form; it never submits a payment. */
(() => {
 "use strict";
 const $=id=>document.getElementById(id);
 const openButton=$("nxScanPayButton"),dialog=$("nxScanDialog"),video=$("nxScanVideo");
 if(!openButton||!dialog||!video)return;
 const status=$("nxScanStatus"),startButton=$("nxScanStart"),stopButton=$("nxScanStop"),placeholder=$("nxScanPlaceholder");
 const cameraSelect=$("nxScanCameraSelect"),imageInput=$("nxScanImageInput");
 const manualInput=$("nxScanManualInput");
 if(!status||!startButton||!stopButton)return;
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true});
 let stream=null,raf=0,detector=null,scanning=false,scanBusy=false,lastScan=0;
 const setStatus=(message,error=false)=>{status.textContent=message;status.dataset.error=String(error);};
 function stopCamera(){
  scanning=false;scanBusy=false;
  if(raf)cancelAnimationFrame(raf);raf=0;
  if(stream){stream.getTracks().forEach(track=>{track.onended=null;track.stop();});stream=null;}
  video.pause();video.srcObject=null;startButton.disabled=false;stopButton.disabled=true;
  if(placeholder)placeholder.hidden=false;
 }
 function closeDialog(){stopCamera();if(dialog.open)dialog.close();}
 function parseUpi(raw){
  const value=String(raw||"").trim().replace(/^["']|["']$/g,"");
  if(!/^upi:\/\/pay\?/i.test(value))throw new Error("This QR is not a supported UPI payment QR. Please use a merchant UPI QR code.");
  let url;try{url=new URL(value);}catch(_){throw new Error("The QR code was detected, but its UPI payment link is invalid.");}
  const params=url.searchParams,upi=(params.get("pa")||"").trim();
  if(!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(upi))throw new Error("The QR code does not contain a valid UPI ID.");
  const amount=params.get("am")||"",note=(params.get("tn")||params.get("tr")||"").slice(0,50);
  if(amount&&(!/^\d+(\.\d{1,2})?$/.test(amount)||Number(amount)<=0||Number(amount)>100000))throw new Error("The QR code contains an invalid amount.");
  return {
   upi,amount,note,
   payee:(params.get("pn")||upi).slice(0,100),
   merchantCode:(params.get("mc")||params.get("mcc")||"").trim(),
   transactionRef:(params.get("tr")||"").slice(0,80)
  };
 }
 function expenseCategories(){
  const source=$("transactionCategory");
  const values=source?Array.from(source.options).map(option=>option.value||option.textContent.trim()).filter(Boolean):[];
  if(values.length)return [...new Set(values)];
  const home=$("nxHomeCategory");
  return home?Array.from(home.options).map(option=>option.value).filter(Boolean):[];
 }
 function syncHomeCategories(){
  const home=$("nxHomeCategory");if(!home)return;
  const categories=expenseCategories();if(!categories.length)return;
  const selected=home.value;
  home.replaceChildren(...categories.map(name=>{const option=document.createElement("option");option.value=name;option.textContent=name;return option;}));
  home.value=categories.includes(selected)?selected:(categories.find(name=>/^other$/i.test(name))||categories[0]);
 }
 const merchantCategoryRules=[
  {aliases:["food & dining","food","dining","restaurant"],pattern:/restaurant|cafe|coffee|food|lunch|dinner|breakfast|swiggy|zomato|pizza|hotel|bakery|tea shop|juice/i,mcc:["5812","5814"]},
  {aliases:["groceries","grocery"],pattern:/grocery|groceries|supermarket|vegetable|milk|provision|bigbasket|zepto|blinkit|departmental store/i,mcc:["5411","5422","5441","5451","5499"]},
  {aliases:["transport","travel"],pattern:/uber|ola|rapido|fuel|petrol|diesel|metro|bus|train|taxi|parking|travel|auto fare/i,mcc:["4111","4121","4131","4789","5541","5542"]},
  {aliases:["fuel","petrol"],pattern:/petrol|fuel|diesel|filling station/i,mcc:["5541","5542"]},
  {aliases:["shopping"],pattern:/amazon|flipkart|shopping|clothes|fashion|store|mall|purchase|retail/i,mcc:["5651","5732","5944"]},
  {aliases:["bills & utilities","bills","utilities"],pattern:/electricity|eb|water bill|recharge|mobile bill|internet|broadband|gas bill|utility/i,mcc:["4900"]},
  {aliases:["education"],pattern:/college|school|tuition|course|books|exam|education|fees|stationery/i,mcc:["8211","8220","8241","8244","8299"]},
  {aliases:["health","medical"],pattern:/hospital|doctor|pharmacy|medical|medicine|clinic|health|chemist/i,mcc:["5912","8011","8062","8071"]},
  {aliases:["entertainment"],pattern:/movie|cinema|netflix|spotify|game|entertainment|theatre/i,mcc:["7832","7922","7994","7995","7996"]},
  {aliases:["rent"],pattern:/rent|landlord|house rent|property/i,mcc:["6513"]}
 ];
 function categoryForMerchant(payment){
  const categories=expenseCategories();if(!categories.length)return "Other";
  const text=[payment.payee,payment.upi,payment.note,payment.merchantCode].join(" ").toLowerCase();
  const findCategory=aliases=>categories.find(name=>aliases.some(alias=>name.toLowerCase().includes(alias)||alias.includes(name.toLowerCase())));
  const rule=merchantCategoryRules.find(item=>(payment.merchantCode&&item.mcc.includes(payment.merchantCode))||item.pattern.test(text));
  if(rule){const match=findCategory(rule.aliases);if(match)return match;}
  const custom=categories.find(name=>{
   const words=name.toLowerCase().split(/[^a-z0-9]+/).filter(word=>word.length>2);
   return words.length&&words.some(word=>text.includes(word));
  });
  return custom||categories.find(name=>/^other$/i.test(name))||categories[0];
 }
 function useScannedCode(raw){
  let payment;try{payment=parseUpi(raw);}catch(error){setStatus(error.message,true);return false;}
  const recipient=$("nxHomeRecipient"),amount=$("nxHomeAmount"),note=$("nxHomeNote"),category=$("nxHomeCategory");
  if(!recipient||!amount){setStatus("The payment form is unavailable. Refresh NexaFlow and try again.",true);return false;}
  syncHomeCategories();
  recipient.value=payment.upi;recipient.dispatchEvent(new Event("input",{bubbles:true}));
  amount.value=payment.amount||"";
  const merchantName=payment.payee!==payment.upi?payment.payee:"";
  const paymentDescription=[merchantName,payment.note].filter(Boolean).join(" · ").slice(0,50);
  if(note){note.value=paymentDescription;note.dispatchEvent(new Event("input",{bubbles:true}));}
  if(category)category.value=categoryForMerchant(payment);
  stopCamera();if(dialog.open)dialog.close();
  $("nxHomeSendForm")?.scrollIntoView({behavior:"smooth",block:"center"});
  const payee=payment.payee!==payment.upi?" ("+payment.payee+")":"";
  const homeStatus=$("nxHomePayStatus");
  if(homeStatus){homeStatus.textContent="Merchant: "+payment.payee+". UPI ID: "+payment.upi+". "+(payment.amount?"QR amount: ₹"+Number(payment.amount).toLocaleString("en-IN")+". ":"")+"Suggested category: "+(category?.value||"Other")+". Review the details, then choose Pay Now. No payment has been made.";homeStatus.dataset.error="false";}
  return true;
 }
 async function refreshCameraList(preferredId=""){
  if(!cameraSelect||!navigator.mediaDevices?.enumerateDevices)return;
  try{
   const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput");
   const previous=preferredId||cameraSelect.value;
   cameraSelect.replaceChildren();
   devices.forEach((device,index)=>{
    const option=document.createElement("option");option.value=device.deviceId;
    option.textContent=device.label||("Camera "+(index+1));cameraSelect.append(option);
   });
   if(previous&&devices.some(d=>d.deviceId===previous))cameraSelect.value=previous;
   cameraSelect.disabled=devices.length<2;
   if(!devices.length)setStatus("No camera was detected. Check Windows camera privacy settings or connect a webcam.",true);
  }catch(error){console.warn("Could not list cameras:",error);}
 }
 async function getCameraStream(){
  const selected=cameraSelect?.value;
  if(selected){
   try{return await navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:{exact:selected},width:{ideal:1280},height:{ideal:720}}});}
   catch(error){if(error?.name!=="OverconstrainedError"&&error?.name!=="NotFoundError")throw error;}
  }
  try{return await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});}
  catch(error){
   if(["OverconstrainedError","ConstraintNotSatisfiedError","NotFoundError"].includes(error?.name))
    return await navigator.mediaDevices.getUserMedia({audio:false,video:true});
   throw error;
  }
 }
 async function startCamera(){
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){setStatus("Camera access needs a secure HTTPS page. Open NexaFlow in Chrome or Edge.",true);return;}
  if(!("BarcodeDetector" in window)&&typeof window.jsQR!=="function"){setStatus("The QR scanner engine did not load. Check your internet connection and refresh NexaFlow.",true);return;}
  stopCamera();startButton.disabled=true;setStatus("Requesting camera access… choose Allow if your browser asks.");
  try{
   stream=await getCameraStream();
   video.setAttribute("playsinline","");video.muted=true;video.autoplay=true;video.srcObject=stream;
   await new Promise((resolve,reject)=>{
    if(video.readyState>=1){resolve();return;}
    const timer=setTimeout(()=>reject(new Error("Camera opened but video did not become ready. Try another camera.")),8000);
    video.onloadedmetadata=()=>{clearTimeout(timer);resolve();};
    video.onerror=()=>{clearTimeout(timer);reject(new Error("The camera preview could not be opened."));};
   });
   await video.play();
   if(placeholder)placeholder.hidden=true;
   stopButton.disabled=false;
   const track=stream.getVideoTracks()[0],activeId=track?.getSettings?.().deviceId||"";
   await refreshCameraList(activeId);
   try{detector=("BarcodeDetector" in window)?new BarcodeDetector({formats:["qr_code"]}):null;}catch(_){detector=null;}
   if(!detector&&typeof window.jsQR!=="function")throw new Error("Camera opened, but no QR decoder is available. Refresh and check your connection.");
   scanning=true;setStatus("Camera is active. Hold the entire UPI QR code steady inside the frame.");
   stream.getVideoTracks().forEach(track=>{track.onended=()=>{if(scanning){stopCamera();setStatus("Camera connection ended. Press Start camera to try again.",true);}};});
   scanFrame();
  }catch(error){
   stopCamera();
   const messages={
    NotAllowedError:"Camera permission was blocked. In Chrome/Edge, select the site icon beside the address, set Camera to Allow, then reload NexaFlow.",
    PermissionDeniedError:"Camera permission was blocked. Allow camera access for this website in browser site settings, then reload.",
    NotFoundError:"No camera was found. Enable your laptop camera in Windows settings or connect a webcam.",
    NotReadableError:"The camera is busy or unavailable. Close Camera, Teams, Zoom or other apps using it, then retry.",
    AbortError:"The camera request was interrupted. Reload the page and try again.",
    SecurityError:"The browser blocked camera access. Open NexaFlow over HTTPS."
   };
   setStatus(messages[error?.name]||("Could not start the camera: "+(error?.message||"Unknown camera error.")),true);
  }
 }
 async function scanFrame(timestamp){
  if(!scanning||!stream)return;
  if(timestamp-lastScan<100){raf=requestAnimationFrame(scanFrame);return;}
  lastScan=timestamp;
  if(scanBusy||video.readyState<2||!video.videoWidth){raf=requestAnimationFrame(scanFrame);return;}
  scanBusy=true;
  try{
   const width=video.videoWidth,height=video.videoHeight;canvas.width=width;canvas.height=height;ctx.drawImage(video,0,0,width,height);
   let raw=null;
   if(detector){try{const codes=await detector.detect(canvas);if(codes.length)raw=codes[0].rawValue;}catch(error){if(typeof window.jsQR!=="function")throw error;}}
   if(!raw&&typeof window.jsQR==="function"){const frame=ctx.getImageData(0,0,width,height);const code=window.jsQR(frame.data,width,height,{inversionAttempts:"attemptBoth"});if(code)raw=code.data;}
   if(raw&&useScannedCode(raw))return;
  }catch(error){console.warn("NexaFlow QR scan attempt failed:",error);}
  finally{scanBusy=false;}
  if(scanning)raf=requestAnimationFrame(scanFrame);
 }
 async function scanImage(file){
  if(!file)return;
  if(!/^image\/(png|jpeg|webp|gif|bmp)$/i.test(file.type)){setStatus("Choose a PNG, JPG, WEBP, GIF or BMP QR image.",true);return;}
  try{
   setStatus("Reading QR code from the selected image…");
   const bitmap=await createImageBitmap(file);
   canvas.width=bitmap.width;canvas.height=bitmap.height;ctx.drawImage(bitmap,0,0);bitmap.close?.();
   let raw=null;
   if("BarcodeDetector" in window){try{const imageDetector=new BarcodeDetector({formats:["qr_code"]});const codes=await imageDetector.detect(canvas);if(codes.length)raw=codes[0].rawValue;}catch(_){}}
   if(!raw&&typeof window.jsQR==="function"){const frame=ctx.getImageData(0,0,canvas.width,canvas.height);const code=window.jsQR(frame.data,canvas.width,canvas.height,{inversionAttempts:"attemptBoth"});if(code)raw=code.data;}
   if(raw)useScannedCode(raw);else setStatus("No readable QR code was found in that image. Try a clearer, uncropped image.",true);
  }catch(error){setStatus("Could not read that image. Try a PNG or JPG file.",true);}
 }
 syncHomeCategories();
 const categorySource=$("transactionCategory");
 if(categorySource&&"MutationObserver" in window){
  const categoryObserver=new MutationObserver(syncHomeCategories);
  categoryObserver.observe(categorySource,{childList:true,subtree:true});
 }
 ["finova:data-changed","finova:category-added","finova:category-updated","finova:category-deleted"].forEach(eventName=>document.addEventListener(eventName,()=>setTimeout(syncHomeCategories,0)));
 openButton.addEventListener("click",()=>{
  syncHomeCategories();
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
  setStatus("Choose a camera and press Start camera. Allow camera access when your browser asks.");
  refreshCameraList();
 });
 $("nxScanClose")?.addEventListener("click",closeDialog);
 startButton.addEventListener("click",startCamera);
 stopButton.addEventListener("click",()=>{stopCamera();setStatus("Camera stopped. Press Start camera to scan again.");});
 cameraSelect?.addEventListener("change",()=>{if(scanning){stopCamera();setStatus("Camera changed. Press Start camera to use the selected device.");}});
 imageInput?.addEventListener("change",()=>{scanImage(imageInput.files?.[0]);imageInput.value="";});
 dialog.addEventListener("click",event=>{if(event.target===dialog)closeDialog();});
 dialog.addEventListener("close",stopCamera);
 $("nxScanManualSubmit")?.addEventListener("click",()=>{const raw=manualInput?.value||"";if(!raw.trim()){setStatus("Paste a UPI QR payment link first.",true);return;}useScannedCode(raw);});
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&stream){stopCamera();setStatus("Camera stopped because the page moved to the background.");}});
})();