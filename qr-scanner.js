/* Reliable camera-based UPI QR scanner for NexaFlow.
   Camera starts only after an explicit user action. Payment is never submitted automatically. */
(() => {
 "use strict";
 const $=id=>document.getElementById(id);
 const openButton=$("nxScanPayButton"),dialog=$("nxScanDialog"),video=$("nxScanVideo");
 if(!openButton||!dialog||!video)return;
 const status=$("nxScanStatus"),startButton=$("nxScanStart"),stopButton=$("nxScanStop"),placeholder=$("nxScanPlaceholder");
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
  if(!/^upi:\/\/pay\?/i.test(value))throw new Error("This QR is not a supported UPI payment QR. Please scan a merchant UPI QR code.");
  let url;try{url=new URL(value);}catch(_){throw new Error("The QR code was detected, but its UPI payment link is invalid.");}
  const params=url.searchParams,upi=(params.get("pa")||"").trim();
  if(!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(upi))throw new Error("The QR code does not contain a valid UPI ID.");
  const amount=params.get("am")||"",note=(params.get("tn")||params.get("tr")||"").slice(0,50);
  if(amount&&(!/^\d+(\.\d{1,2})?$/.test(amount)||Number(amount)<=0||Number(amount)>100000))throw new Error("The QR code contains an invalid amount.");
  return {upi,amount,note,payee:(params.get("pn")||upi).slice(0,100)};
 }
 function useScannedCode(raw){
  let payment;try{payment=parseUpi(raw);}catch(error){setStatus(error.message,true);return false;}
  const recipient=$("nxHomeRecipient"),amount=$("nxHomeAmount"),note=$("nxHomeNote"),category=$("nxHomeCategory");
  if(!recipient||!amount){setStatus("The payment form is unavailable. Refresh NexaFlow and try again.",true);return false;}
  recipient.value=payment.upi;recipient.dispatchEvent(new Event("input",{bubbles:true}));
  if(payment.amount)amount.value=payment.amount;
  if(note&&payment.note){note.value=payment.note;note.dispatchEvent(new Event("input",{bubbles:true}));}
  if(category&&!category.value)category.value="Other";
  stopCamera();if(dialog.open)dialog.close();
  const form=$("nxHomeSendForm");form?.scrollIntoView({behavior:"smooth",block:"center"});
  const payee=payment.payee!==payment.upi?" ("+payment.payee+")":"";
  const homeStatus=$("nxHomePayStatus");
  if(homeStatus){homeStatus.textContent="UPI QR scanned for "+payment.upi+payee+". "+(payment.amount?"QR amount: ₹"+Number(payment.amount).toLocaleString("en-IN")+". ":"")+"Review the recipient and amount, then choose Continue to UPI app. No payment has been made.";homeStatus.dataset.error="false";}
  return true;
 }
 async function getCameraStream(){
  const preferred={audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}};
  try{return await navigator.mediaDevices.getUserMedia(preferred);}
  catch(error){
   // Some desktop webcams and older mobile browsers reject the facingMode constraint.
   if(error?.name==="OverconstrainedError"||error?.name==="ConstraintNotSatisfiedError"||error?.name==="NotFoundError"){
    return await navigator.mediaDevices.getUserMedia({audio:false,video:true});
   }
   throw error;
  }
 }
 async function startCamera(){
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){setStatus("Camera access needs a secure HTTPS page. Open the official GitHub Pages address in Chrome or Edge.",true);return;}
  if(!("BarcodeDetector" in window)&&typeof window.jsQR!=="function"){
   setStatus("The QR scanner engine did not load. Check your internet connection, refresh NexaFlow, and try again.",true);return;
  }
  stopCamera();startButton.disabled=true;setStatus("Requesting camera access… choose Allow if your browser asks.");
  try{
   stream=await getCameraStream();
   video.setAttribute("playsinline","");video.muted=true;video.autoplay=true;video.srcObject=stream;
   await new Promise((resolve,reject)=>{
    if(video.readyState>=1){resolve();return;}
    const timer=setTimeout(()=>reject(new Error("Camera opened but video did not become ready. Try another camera or reload the page.")),8000);
    video.onloadedmetadata=()=>{clearTimeout(timer);resolve();};
    video.onerror=()=>{clearTimeout(timer);reject(new Error("The camera preview could not be opened."));};
   });
   await video.play();
   if(placeholder)placeholder.hidden=true;
   stopButton.disabled=false;
   if("BarcodeDetector" in window){try{detector=new BarcodeDetector({formats:["qr_code"]});}catch(_){detector=null;}}
   if(!detector&&typeof window.jsQR!=="function")throw new Error("Camera opened, but no QR decoder is available. Refresh the page and check the connection.");
   scanning=true;setStatus("Camera is active. Hold the entire UPI QR code steady inside the frame.");
   stream.getVideoTracks().forEach(track=>{track.onended=()=>{if(scanning){stopCamera();setStatus("Camera connection ended. Press Start camera to try again.",true);}};});
   scanFrame();
  }catch(error){
   stopCamera();
   const messages={
    NotAllowedError:"Camera permission was blocked. In Chrome/Edge, select the site icon beside the address, set Camera to Allow, then reload NexaFlow.",
    PermissionDeniedError:"Camera permission was blocked. Allow camera access for this website in browser site settings, then reload.",
    NotFoundError:"No camera was found. Connect or enable a camera and try again.",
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
   const width=video.videoWidth,height=video.videoHeight;
   canvas.width=width;canvas.height=height;ctx.drawImage(video,0,0,width,height);
   let raw=null;
   if(detector){const codes=await detector.detect(canvas);if(codes.length)raw=codes[0].rawValue;}
   else if(typeof window.jsQR==="function"){
    const frame=ctx.getImageData(0,0,width,height);
    const code=window.jsQR(frame.data,width,height,{inversionAttempts:"attemptBoth"});
    if(code)raw=code.data;
   }
   if(raw&&useScannedCode(raw))return;
  }catch(error){console.warn("NexaFlow QR scan attempt failed:",error);}
  finally{scanBusy=false;}
  if(scanning)raf=requestAnimationFrame(scanFrame);
 }
 openButton.addEventListener("click",()=>{
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
  setStatus("Press Start camera and allow access. If access was blocked earlier, change this site's Camera permission to Allow.");
 });
 $("nxScanClose")?.addEventListener("click",closeDialog);
 startButton.addEventListener("click",startCamera);
 stopButton.addEventListener("click",()=>{stopCamera();setStatus("Camera stopped. Press Start camera to scan again.");});
 dialog.addEventListener("click",event=>{if(event.target===dialog)closeDialog();});
 dialog.addEventListener("close",stopCamera);
 $("nxScanManualSubmit")?.addEventListener("click",()=>{const raw=manualInput?.value||"";if(!raw.trim()){setStatus("Paste a UPI QR payment link first.",true);return;}useScannedCode(raw);});
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&stream){stopCamera();setStatus("Camera stopped because the page moved to the background.");}});
})();
