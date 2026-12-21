import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const hex=(bytes:Uint8Array)=>Array.from(bytes).map(b=>b.toString(16).padStart(2,"0")).join("");
async function sign(secret:string,body:string){
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(body))));
}
function equal(a:string,b:string){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}

Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 try{
  const secret=Deno.env.get("RAZORPAY_WEBHOOK_SECRET")||"";
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  const url=Deno.env.get("SUPABASE_URL")||"";
  if(!secret||!service||!url)return new Response("Webhook not configured",{status:503});
  const raw=await req.text();
  const signature=req.headers.get("x-razorpay-signature")||"";
  const expected=await sign(secret,raw);
  if(!signature||!equal(signature.toLowerCase(),expected))return new Response("Invalid signature",{status:401});
  const event=JSON.parse(raw);
  const eventId=req.headers.get("x-razorpay-event-id")||"";
  if(!eventId||typeof event.event!=="string")return new Response("Missing event identity",{status:400});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error:eventError}=await admin.from("payment_webhook_events").insert({provider_event_id:eventId,event_type:event.event});
  if(eventError){if(eventError.code==="23505")return new Response("Already processed",{status:200});console.error("Webhook event insert failed",eventError.message);return new Response("Event persistence failed",{status:500});}
  const link=event.payload?.payment_link?.entity;
  const payment=event.payload?.payment?.entity;
  const linkId=link?.id||payment?.payment_link_id;
  const paid=event.event==="payment_link.paid"||event.event==="payment.captured";
  const failed=event.event==="payment.failed";
  if(linkId&&(paid||failed)){
   const update:Record<string,unknown>={status:paid?"paid":"failed"};
   if(payment?.id)update.provider_payment_id=payment.id;
   if(paid)update.paid_at=new Date().toISOString();
   const {data:updated,error}=await admin.from("payment_orders").update(update).eq("provider_payment_link_id",linkId).select("id").maybeSingle();
   if(error||!updated){
    console.error("Payment status update failed",error?.message||"payment link record not found");
    await admin.from("payment_webhook_events").delete().eq("provider_event_id",eventId);
    return new Response("Status update failed; retry webhook",{status:500});
   }
  }
  return new Response("Webhook accepted",{status:200});
 }catch(error){console.error("Webhook failed",error instanceof Error?error.message:"unknown");return new Response("Webhook processing failed",{status:500});}
});
