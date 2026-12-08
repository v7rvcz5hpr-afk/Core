import { readBodyLimited, validateCheckin } from "./request-validation.js";
const allowedOrigins = new Set(["https://core-fusion-rose.vercel.app","https://core-fusion-dylanb2012-4699.vercel.app",
 "https://core-fusion-git-feat-core-today-dashboard-dylanb2012-4699.vercel.app","https://core-fusion-git-main-dylanb2012-4699.vercel.app","https://core-fusion-git-feat-core-unified-navigation-dylanb2012-4699.vercel.app","https://core-fusion-pgmz5uhzc-dylanb2012-4699.vercel.app","https://forge-musculation-dylan.vercel.app","https://sillage-ecotrail-dylan.vercel.app","https://forge-sillage-hub.vercel.app","https://forge-sillage-programmes-2027.vercel.app"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/core-fusion-(?:git-[a-z0-9-]+|[a-z0-9]{9})-dylanb2012-4699\.vercel\.app$/.test(origin);

Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 const headers:Record<string,string>={"Content-Type":"application/json","Cache-Control":"no-store, private","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 if(origin&&isAllowedOrigin(origin)){headers["Access-Control-Allow-Origin"]=origin;headers["Access-Control-Allow-Headers"]="authorization, apikey, content-type, x-client-info, x-retry-count, traceparent, tracestate, baggage";headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";}
 const out=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!isAllowedOrigin(origin))return out(403,{error:"origin_not_allowed"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","POST"].includes(req.method))return out(405,{error:"method_not_allowed"});
 const auth=req.headers.get("Authorization");
 if(!auth||!/^Bearer [^\s]+$/i.test(auth))return out(401,{error:"authentication_required"});
 try{
 const url=Deno.env.get("SUPABASE_URL");
 const readKey=(legacyName:string,jsonName:string):string|undefined=>{
  const legacy=Deno.env.get(legacyName);if(legacy)return legacy;
  try{const parsed=JSON.parse(Deno.env.get(jsonName)||"{}");return typeof parsed?.default==="string"?parsed.default:undefined;}catch{return undefined;}
 };
 const anon=readKey("SUPABASE_ANON_KEY","SUPABASE_PUBLISHABLE_KEYS");
 const service=readKey("SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SECRET_KEYS");
 if(!url||!anon||!service)return out(503,{error:"configuration_unavailable"});
 const user=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(8000)});
 if(!user.ok)return out(401,{error:"invalid_session"});
 const u=await user.json();
 if(!u.id||!u.email||!u.email_confirmed_at||u.is_anonymous===true)return out(403,{error:"verified_account_required"});
 const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 let fn="coach_hub_snapshot",args:Record<string,unknown>={p_day:day,p_verified_email:u.email};
 if(req.method==="POST"){
 const contentType=req.headers.get("content-type")||"";
 if(!contentType.toLowerCase().includes("application/json"))return out(415,{error:"unsupported_media_type"});
 let body;
 try{body=await readBodyLimited(req,4096); }catch(error){if(error instanceof Error&&error.message==="request_too_large")return out(413,{error:"too_large"});return out(400,{error:"invalid_json"});}
 let parsed;
 try{parsed=JSON.parse(body);}catch{return out(400,{error:"invalid_json"});}
 const validation=validateCheckin(parsed);
 if(!validation.ok)return out(400,{error:validation.error});
 const b=validation.value!;
 fn="coach_hub_save_checkin";Object.assign(args,{p_energy:b.energy,p_fatigue:b.fatigue,p_soreness:b.soreness,p_pain:b.pain,p_available_minutes:b.available_minutes,p_notes:b.notes});
 }
 const r=await fetch(url+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});
 if(!r.ok)return out(503,{error:"database_unavailable"});
 const data=await r.json();if(!data)return out(403,{error:"account_not_authorized"});
 return out(200,{data,live_garmin_refresh:false,fetched_at:new Date().toISOString()});
 }catch{return out(503,{error:"service_unavailable"});}
});