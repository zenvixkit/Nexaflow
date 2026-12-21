import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://zenvixkit.github.io","http://localhost:5500","http://127.0.0.1:5500"]);
const cors = (req: Request) => {
  const origin=req.headers.get("Origin")||"";
  return {"Access-Control-Allow-Origin":allowedOrigins.has(origin)?origin:"https://zenvixkit.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
};
const json=(req:Request,body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors(req),"Content-Type":"application/json"}});

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
  if(req.method!=="POST")return json(req,{error:"Method not allowed."},405);
  try{
    const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if(!token)return json(req,{error:"Sign in before creating a payment request."},401);
    const url=Deno.env.get("SUPABASE_URL")||"";
    const anon=Deno.env.get("SUPABASE_ANON_KEY")||"";
    const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
    const keyId=Deno.env.get("RAZORPAY_KEY_ID")||"";
    const keySecret=Deno.env.get("RAZORPAY_KEY_SECRET")||"";
    if(!url||!anon||!service||!keyId||!keySecret)return json(req,{error:"Merchant payments are not configured. Razorpay onboarding and server-side secrets are required."},503);
    const userClient=createClient(url,anon,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error:authError}=await userClient.auth.getUser(token);
    if(authError||!user)return json(req,{error:"Your session is invalid. Please sign in again."},401);
    const body=await req.json();
    const amount=Number(body?.amount);
    const description=String(body?.description||"NexaFlow payment request").trim().slice(0,255);
    if(!Number.isFinite(amount)||amount<1||amount>1000000)return json(req,{error:"Enter an amount between ₹1 and ₹10,00,000."},400);
    const paise=Math.round(amount*100);
    if(!Number.isSafeInteger(paise)||paise<100)return json(req,{error:"Enter a valid INR amount."},400);
    const reference=crypto.randomUUID();
    const response=await fetch("https://api.razorpay.com/v1/payment_links",{
      method:"POST",
      headers:{"Authorization":"Basic "+btoa(keyId+":"+keySecret),"Content-Type":"application/json"},
      body:JSON.stringify({amount:paise,currency:"INR",accept_partial:false,reference_id:reference,description,reminder_enable:false,notes:{nexaflow_user_id:user.id,reference_id:reference}})
    });
    const link=await response.json().catch(()=>({}));
    if(!response.ok||!link.id||!link.short_url){
      console.error("Razorpay link creation failed",response.status,link?.error?.code||"provider_error");
      return json(req,{error:"Razorpay could not create this link. Check merchant activation and Payment Link/UPI eligibility."},502);
    }
    const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const {error}=await admin.from("payment_orders").insert({user_id:user.id,provider:"razorpay",provider_payment_link_id:link.id,reference_id:reference,short_url:link.short_url,description,amount_paise:paise,currency:"INR",status:"created"});
    if(error){console.error("Payment record persistence failed",error.message);return json(req,{error:"The provider created a link, but NexaFlow could not record it safely. Do not share it; contact the administrator."},500);}
    return json(req,{id:link.id,short_url:link.short_url,reference_id:reference,amount:paise,currency:"INR",status:link.status||"created"},201);
  }catch(error){console.error("Create payment link failed",error instanceof Error?error.message:"unknown");return json(req,{error:"Could not create the payment request."},500);}
});
