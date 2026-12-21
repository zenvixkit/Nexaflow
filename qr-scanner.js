/* Camera-based UPI QR scanner for NexaFlow. Camera is activated only by a user click. */
(() => {
 "use strict";
 const $=id=>document.getElementById(id);
 const openButton=$("nxScanPayButton"),dialog=$("nxScanDialog"),video=$("nxScanVideo");
 if(!openButton||!dialog||!video)return;
 const status=$("nxScanStatus"),startButton=$("nxScanStart"),stopButton=$("nxScanStop"),placeholder=$("nxScanPlaceholder");
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true});
 let stream=null,raf=0,detector=null,scanning=false,detectorUnavailable=false;
 const setStatus=(message,error=false)=>{status.textContent=message;status.dataset.error=String(error);};
 function stopCamera(){
  scanning=false;if(raf)cancelAnimationFrame(raf);raf=0;
  if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}
  video.pause();video.srcObject=null;startButton.disabled=false;stopButton.disabled=true;
  placeholder.hidden=false;
 }
 function closeDialog(){stopCamera();if(dialog.open)dialog.close();}
 function parseUpi(raw){
  const value=String(raw||"").trim();
  if(!/^upi:\/\/pay\?/i.test(value))throw new Error("This QR code is not a supported UPI payment QR. Scan a UPI QR code beginning with upi://pay.");
  let url;try{url=new URL(value);}catch(_){throw new Error("The QR code could not be read as a valid UPI payment link.");}
  const params=url.searchParams,upi=(params.get("pa")||"").trim();
  if(!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(upi))throw new Error("The QR code does not contain a valid UPI ID.");
  const amount=params.get("am")||"",note=(params.get("tn")||params.get("tr")||"").slice(0,50);
  if(amount&&(!/^\d+(\.\d{1,2})?$/.test(amount)||Number(amount)<=0||Number(amount)>100000))throw new Error("The QR code contains an invalid amount.");
  return {upi,amount,note,payee:(params.get("pn")||upi).slice(0,100)};
 }
 function useScannedCode(raw){
  let payment;try{payment=parseUpi(raw);}catch(error){setStatus(error.message,true);return false;}
  const recipient=$("nxHomeRecipient"),amount=$("nxHomeAmount"),note=$("nxHomeNote"),category=$("nxHomeCategory");
  recipient.value=payment.upi;recipient.dispatchEvent(new Event("input",{bubbles:true}));
  if(payment.amount)amount.value=payment.amount;
  if(payment.note){note.value=payment.note;note.dispatchEvent(new Event("input",{bubbles:true}));}
  if(category&&!category.value)category.value="Other";
  stopCamera();if(dialog.open)dialog.close();
  const form=$("nxHomeSendForm");form?.scrollIntoView({behavior:"smooth",block:"center"});
  const payee=payment.payee!==payment.upi?" ("+payment.payee+")":"";
  const homeStatus=$("nxHomePayStatus");
  if(homeStatus){homeStatus.textContent="UPI QR scanned for "+payment.upi+payee+". "+(payment.amount?"QR amount: ₹"+Number(payment.amount).toLocaleString("en-IN")+". ":"")+"Review the recipient, amount and category, then press Continue to UPI app.";homeStatus.dataset.error="false";}
  return true;
 }
 async function startCamera(){
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){setStatus("Camera scanning requires HTTPS and a browser that supports camera access. Open the GitHub Pages HTTPS website and try again.",true);return;}
  stopCamera();startButton.disabled=true;setStatus("Waiting for camera permission…");
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});
   video.srcObject=stream;await video.play();placeholder.hidden=true;stopButton.disabled=false;
   if("BarcodeDetector" in window){try{detector=new BarcodeDetector({formats:["qr_code"]});}catch(_){detector=null;}}
   detectorUnavailable=!detector&&!window.jsQR;
   if(detectorUnavailable){setStatus("This browser has no supported QR decoder. Try Chrome or Edge, or use the manual UPI QR field.",true);stopCamera();return;}
   scanning=true;setStatus("Camera is active. Hold the UPI QR code inside the frame.");
   scanFrame();
  }catch(error){
   stopCamera();
   const message=error?.name==="NotAllowedError"?"Camera permission was denied. Allow camera access in your browser's site settings, then try again.":error?.name==="NotFoundError"?"No camera was found on this device.":error?.name==="NotReadableError"?"The camera is busy in another app. Close other camera apps and retry.":"Could not start the camera: "+(error?.message||"Unknown camera error.");
   setStatus(message,true);
  }
 }
 async function scanFrame(){
  if(!scanning||video.readyState<2){if(scanning)raf=requestAnimationFrame(scanFrame);return;}
  try{
   const width=video.videoWidth,height=video.videoHeight;
   if(width&&height){
    canvas.width=width;canvas.height=height;ctx.drawImage(video,0,0,width,height);
    let raw=null;
    if(detector){const codes=await detector.detect(canvas);if(codes.length)raw=codes[0].rawValue;}
    else if(window.jsQR){const frame=ctx.getImageData(0,0,width,height);const code=window.jsQR(frame.data,width,height,{inversionAttempts:"attemptBoth"});if(code)raw=code.data;}
    if(raw){if(useScannedCode(raw))return;}
   }
  }catch(error){console.warn("QR scan frame failed",error);}
  if(scanning)raf=requestAnimationFrame(scanFrame);
 }
 openButton.addEventListener("click",()=>{if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");setStatus("Press Start camera and allow access to scan a UPI QR code.");});
 $("nxScanClose")?.addEventListener("click",closeDialog);
 startButton.addEventListener("click",startCamera);
 stopButton.addEventListener("click",()=>{stopCamera();setStatus("Camera stopped.");});
 dialog.addEventListener("click",event=>{if(event.target===dialog)closeDialog();});
 dialog.addEventListener("close",stopCamera);
 $("nxScanManualSubmit")?.addEventListener("click",()=>{const raw=$("nxScanManualInput").value;if(!raw.trim()){setStatus("Paste a UPI payment QR link first.",true);return;}useScannedCode(raw);});
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&stream){stopCamera();setStatus("Camera stopped because the page is in the background.");}});
})();
