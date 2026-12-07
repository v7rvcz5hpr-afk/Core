const allowedOrigins = new Set(["https://core-fusion-rose.vercel.app","https://core-fusion-dylanb2012-4699.vercel.app",
 "https://core-fusion-git-feat-core-today-dashboard-dylanb2012-4699.vercel.app","https://core-fusion-git-main-dylanb2012-4699.vercel.app","https://core-fusion-git-feat-core-unified-navigation-dylanb2012-4699.vercel.app","https://core-fusion-pgmz5uhzc-dylanb2012-4699.vercel.app","https://forge-musculation-dylan.vercel.app","https://sillage-ecotrail-dylan.vercel.app","https://forge-sillage-hub.vercel.app","https://forge-sillage-programmes-2027.vercel.app"]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/core-fusion-(?:git-[a-z0-9-]+|[a-z0-9]{9})-dylanb2012-4699\.vercel\.app$/.test(origin);

const localDate=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 const headers:Record<string,string>={"Content-Type":"application/json","Cache-Control":"no-store, private","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 if(origin&&isAllowedOrigin(origin)){headers["Access-Control-Allow-Origin"]=origin;headers["Access-Control-Allow-Headers"]="authorization, apikey, content-type, x-client-info, x-retry-count, traceparent, tracestate, baggage";headers["Access-Control-Allow-Methods"]="GET, OPTIONS";}
 const respond=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!isAllowedOrigin(origin))return respond(403,{error:"origin_not_allowed"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="GET")return respond(405,{error:"method_not_allowed"});
 const auth=req.headers.get("Authorization");
 if(!auth||!/^Bearer [^\s]+$/i.test(auth))return respond(401,{error:"authentication_required"});
 try{
 const url=Deno.env.get("SUPABASE_URL");
 const publish=Deno.env.get("SUPABASE_ANON_KEY") || JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}").default;
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default;
 if(!url||!publish||!service)return respond(503,{error:"configuration_unavailable"});
 const userRes=await fetch(url+"/auth/v1/user",{headers:{apikey:publish,Authorization:auth},signal:AbortSignal.timeout(8000)});
 if(!userRes.ok)return respond(401,{error:"invalid_session"});
 const u=await userRes.json();
 if(!u.id||!u.email||!u.email_confirmed_at||u.is_anonymous===true)return respond(403,{error:"verified_account_required"});
 const day=localDate();
 const rpc=await fetch(url+"/rest/v1/rpc/coach_dashboard_snapshot",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_day:day,p_verified_email:u.email}),signal:AbortSignal.timeout(8000)});
 if(!rpc.ok)return respond(503,{error:"snapshot_unavailable"});
 const snapshot=await rpc.json();
 if(!snapshot)return respond(403,{error:"account_not_authorized"});
 return respond(200,{...snapshot,refresh_source:"stored_garmin_import",live_garmin_refresh:false,fetched_at:new Date().toISOString()});
 }catch{return respond(503,{error:"service_unavailable"});}
});