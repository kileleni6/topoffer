import queue from "./queue.json";
const base="https://www.target.com/c/grocery-deals/-/N-k4uyq";
const dayOf=time=>new Date(time+10800000).toISOString().slice(0,10);
const expiry="2027-01-03T05:00:00Z";
const responseHeaders={"Access-Control-Allow-Origin":"*","Cache-Control":"public,max-age=120"};
export async function publish(env,time,request=fetch){
 const day=dayOf(time);
 const db=env.DB;
 const prior=await db.prepare("SELECT day FROM editorial_daily WHERE day=?").bind(day).first();
 if(prior)return "already published";
 const api=env.SOURCE_URL+"/rest/v1/";
 const headers={apikey:env.PUBLIC_KEY,"Content-Type":"application/json",Prefer:"count=exact"};
 const existing=await request(api+"offers?select=url,title,discount_label,expires_at&limit=1000",{headers});
 if(!existing.ok)throw Error("Cannot check board");
 const rows=await existing.json();
 if(rows.length!==Number(existing.headers.get("content-range")?.split("/")[1]))throw Error("Partial board");
 const items=queue.filter(i=>day==="2026-12-27"?!i.day:i.day===day);
 if(day!=="2026-12-27"){
   const page=await request(base,{signal:AbortSignal.timeout(9000),redirect:"error"});
   if(!page.ok)throw Error("Merchant unavailable");
   const html=await page.text();
   const parts=[];
   await new HTMLRewriter().on("h3",{element(){parts.push({title:"",date:""})},text(t){if(parts.length)parts.at(-1).title+=t.text}})
    .on("body",{text(t){if(parts.length)parts.at(-1).date+=t.text}})
    .transform(new Response(html,{headers:{"content-type":"text/html"}})).text();
   const clean=s=>s.toLowerCase().replace(/&(?:#39|#x27|apos|amp);/g,"").replace(/\band\b/g,"").replace(/[^a-z0-9$%]/g,"");
   const live=parts.filter(p=>p.date.includes("Expires January 2") && !p.date.includes("Expires December") && day<="2027-01-02");
   const match=i=>live.some(p=>clean(p.title).includes(clean(i.title)) && clean(p.title).includes(clean(i.label.replace("Second item","Buy 1 get 1").replace("2 for","Buy 2 for").replace("3 for","Buy 3 for"))));
   if(!items.length || !match(items[0]))throw Error("No verified scheduled offer");
 }
 const key=crypto.randomUUID();
 for(const item of items){
   if(rows.some(r=>r.title===item.title||r.url===item.url))continue;
   const res=await request(api+"rpc/rpc_submit_offer",{method:"POST",headers,body:JSON.stringify({_visitor_key:key,_title:item.title,_merchant:item.merchant,_url:item.url,_coupon_code:null,_discount_label:item.label,_description:item.description,_category:item.category,_starts_at:new Date(time).toISOString(),_expires_at:item.merchant==="Target"?expiry:null,_tint:"oklch(0.58 0.2 300)",_initials:item.merchant.slice(0,2).toUpperCase()})});
   if(!res.ok)throw Error("Deal submission failed "+res.status);
   rows.push(await res.json());
 }
 const winner=items.find(i=>rows.some(r=>r.url===i.url&&r.title===i.title&&r.discount_label===i.label&&(!r.expires_at||Date.parse(r.expires_at)>time)));
 if(!winner)throw Error("No matching live offer");
 const article=day==="2026-12-27"?["How much can a family save on Amtrak?","An adult and two children traveling together would pay $120 in base fares if the adult fare is $60. That is $60 less than three adult fares. The discount applies to the children’s fares only.","Enter each child’s age at the start of the trip when you book. Compare the final total before paying."]:["How to shop this Target offer",winner.label+" on "+winner.title+". Compare the full basket price with what you would normally spend. If the deal requires more than you need, a smaller purchase may cost less.","Check the qualifying sizes at your selected store before checkout."];
 await db.prepare("INSERT INTO editorial_daily(day,title,summary,tip,terms,url) VALUES(?,?,?,?,?,?) ON CONFLICT(day) DO NOTHING").bind(day,...article,winner.description,winner.url).run();
 return "published";
}
export default {
 async scheduled(event,env){await publish(env,event.scheduledTime)},
 async fetch(req,env){
   if(req.method!=="GET" || new URL(req.url).pathname!=="/blog")return new Response("Unavailable",{status:404});
   const entries=await env.DB.prepare("SELECT day,title,summary,tip,terms,url FROM editorial_daily ORDER BY day DESC LIMIT 31").all();
   return Response.json(entries.results,{headers:responseHeaders});
 }
};
