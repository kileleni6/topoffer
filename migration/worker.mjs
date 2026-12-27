import deals from "./deals.json";
export async function refresh(db, time, request = fetch) {
  const day = new Date(time).toISOString().slice(0,10);
  const candidates = deals.filter(item => !item.until || item.until >= day);
  const seen = new Set();
  const writes = [];
  for (const item of candidates) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    let status = "check manually";
    try {
      const response = await request(item.url, {method:"HEAD", redirect:"manual", signal:AbortSignal.timeout(4000)});
      if (response.ok) status = "link reachable";
    } catch { /* A blocked link still requires human verification. */ }
    writes.push(db.prepare("INSERT INTO deal_review(url,title,checked,link_status) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM offers WHERE url=?) ON CONFLICT(url) DO UPDATE SET checked=excluded.checked,link_status=excluded.link_status,title=excluded.title").bind(item.url,item.title,day,status,item.url));
  }
  if (writes.length) await db.batch(writes);
}
export default {
  scheduled(event,env,ctx) {
    ctx.waitUntil(refresh(env.DB,event.scheduledTime));
  },
  async fetch(request,env) {
    if (request.method !== "GET" || new URL(request.url).pathname !== "/health") return new Response("Unavailable",{status:404});
    const row=await env.DB.prepare("SELECT count(*) AS offers FROM offers").first();
    return Response.json({offers:row.offers},{headers:{"Cache-Control":"public, max-age=300"}});
  }
};
