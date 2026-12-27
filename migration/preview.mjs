import site from "../.output/server/index.mjs";

const fields = "id,title,merchant,url,coupon_code,discount_label,description,category,starts_at,expires_at,vote_count,clicks,tint,initials,created_at";
const reply = (data,status=200) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const cookieName="__Host-topoffer";
async function visitor(request) {
  const token=request.headers.get("Cookie")?.split(/;\s*/).find(c=>c.startsWith(cookieName+"="))?.slice(cookieName.length+1);
  if(!/^[a-f0-9]{64}$/.test(token??""))return null;
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,"0")).join("");
}
const valid = (v,n) => typeof v==="string" && v.trim().length>0 && v.length<=n;

async function board(request,db,path) {
  const session = await visitor(request);
  if (!session || request.headers.get("X-Board")!=="1") return reply(null,403);
  const sql=(s,...values)=>db.prepare(s).bind(...values);
  if(request.method==="GET"){
    const lookups={
      offers:"SELECT "+fields+",owner_key=? AS mine FROM offers ORDER BY vote_count DESC,created_at ASC LIMIT 500",
      votes:"SELECT id,offer_id,created_at FROM votes WHERE voter_key=? ORDER BY created_at DESC",
      targets:"SELECT id,offer_id,target_rank,created_at FROM rank_targets WHERE owner_key=?"
    };
    if(!Object.hasOwn(lookups,path))return reply(null,404);
    return reply((await sql(lookups[path],session).all()).results);
  }
  if(request.method!=="POST" || !["submit","vote","target","click"].includes(path))return reply(null,405);
  if(request.headers.get("Origin")!==new URL(request.url).origin || !request.headers.get("Content-Type")?.startsWith("application/json"))return reply(null,403);
  const raw=await request.text();
  if(raw.length>8192)return reply(null,413);
  let b;
  try {b=JSON.parse(raw)} catch {return reply(null,400)}
  if(!b || typeof b!=="object")return reply(null,400);
  const id=b.offerId;
  if(path!=="submit" && !uuid.test(id))return reply(null,400);
  const now=new Date().toISOString();
  const key=crypto.randomUUID();
  let write;
  if(path==="submit"){
    const lengths={title:140,merchant:80,url:500,discount_label:40,description:400,category:40,initials:4,tint:60};
    if(Object.entries(lengths).some(([k,n])=>!valid(b[k],n)) || b.title.trim().length<3 ||
      !/^https?:\/\//i.test(b.url) || !URL.canParse(b.url) ||
      (b.coupon_code!==null && !valid(b.coupon_code,60)) ||
      /\bfor\s*$/i.test(b.discount_label) || !Number.isFinite(Date.parse(b.starts_at)) ||
      (b.expires_at!==null && !(Date.parse(b.expires_at)>Date.parse(b.starts_at))))return reply(null,400);
    write=sql("INSERT INTO offers(id,title,merchant,url,coupon_code,discount_label,description,category,starts_at,expires_at,tint,initials,owner_key,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING "+fields,key,b.title.trim(),b.merchant,b.url,b.coupon_code,b.discount_label,b.description,b.category,b.starts_at,b.expires_at,b.tint,b.initials,session,now);
  } else {
    if(!await sql("SELECT 1 FROM offers WHERE id=?",id).first())return reply(null,404);
    if(path==="target"){
      const rank=b.targetRank;
      if(rank!==null && (!Number.isInteger(rank)||rank<1||rank>500))return reply(null,400);
      write=rank===null ? sql("DELETE FROM rank_targets WHERE owner_key=? AND offer_id=?",session,id):
        sql("INSERT INTO rank_targets(id,offer_id,owner_key,target_rank,created_at) VALUES(?,?,?,?,?) ON CONFLICT(offer_id,owner_key) DO UPDATE SET target_rank=excluded.target_rank",key,id,session,rank,now);
    }
    if(path==="click")write=sql("UPDATE offers SET clicks=clicks+1 WHERE id=?",id);
  }
  const event=sql("INSERT INTO abuse_events(id,action,visitor_key,created_at) VALUES(?,?,?,?)",crypto.randomUUID(),path,session,now);
  try {
    if(path==="vote"){
      const remove=sql("DELETE FROM votes WHERE offer_id=? AND voter_key=? RETURNING id",id,session);
      const add=sql("INSERT INTO votes(id,offer_id,voter_key,created_at) SELECT ?,?,?,? WHERE changes()=0 RETURNING id",key,id,session,now);
      const [,removed,added]=await db.batch([event,remove,add]);
      return reply(removed.results.length?"removed":added.results.length?"added":"failed");
    }
    const [,result]=await db.batch([event,write]);
    return reply(result.results[0]??null);
  }catch(e){
    if(String(e).includes("rate limit"))return reply(null,429);
    throw e;
  }
}
export default {
  async fetch(request,env,ctx){
    const url=new URL(request.url);
    if(!env.PREVIEW_KEY || request.headers.get("Authorization")!=="Basic "+btoa("preview:"+env.PREVIEW_KEY))
      return new Response("Private staging",{status:401,headers:{"WWW-Authenticate":'Basic realm="TOPOFFER preview"'}});
    if(url.pathname.startsWith("/api/board/")){
      return board(request,env.DB,url.pathname.slice(11));
    }
    if(url.pathname.startsWith("/api/"))return reply(null,404);
    if(url.pathname.startsWith("/assets/")||url.pathname.match(/\.(svg|png|ico|css|js|webp|txt)$/))return env.ASSETS.fetch(request);
    const response=await site.fetch(request,env,ctx);
    const headers=new Headers(response.headers);
    if(response.headers.get("content-type")?.includes("text/html") && !await visitor(request)){
      const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("");
      headers.append("Set-Cookie",cookieName+"="+token+"; Max-Age=31536000; Path=/; Secure; HttpOnly; SameSite=Lax");
    }
    headers.set("X-Robots-Tag","noindex, nofollow");
    headers.set("Cache-Control","private, no-store");
    return new Response(response.body,{status:response.status,headers});
  }
};
