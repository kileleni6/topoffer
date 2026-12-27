import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SiteFooter, SiteHeader } from "@/components/site-header";

export const Route = createFileRoute("/blog")({
  head: () => ({ meta: [{ title: "Deal of the Day | TOPOFFER Blog" }] }),
  component: Blog,
});

function Blog() {
  const { data = [], isError } = useQuery({
    queryKey: ["editorial-daily"],
    queryFn: async (): Promise<Array<{day:string; title:string; summary:string; tip:string; terms:string; url:string}>> => {
      const r = await fetch("https://topoffer-daily.kileleni6.workers.dev/blog");
      if (!r.ok) throw new Error("Feed unavailable");
      return r.json();
    },
    staleTime: 120000,
    refetchInterval: 300000,
  });
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="mx-auto max-w-2xl px-5 py-12">
        {isError && <p>Daily updates are temporarily unavailable.</p>}
        {data.map((entry) => (
          <article key={entry.day} className="mb-10 space-y-5 border-b pb-10 leading-7">
            <p className="text-sm font-semibold text-primary">Deal of the Day · {entry.day} · US</p>
            <h2 className="text-4xl font-bold leading-tight">{entry.title}</h2>
            <p>{entry.summary}</p>
            <p>{entry.tip}</p>
            <p>{entry.terms}</p>
            {entry.url.startsWith("https://") && <a className="inline-block font-semibold text-primary underline" href={entry.url} rel="nofollow noopener">View merchant terms</a>}
          </article>
        ))}
        <article className="space-y-5 leading-7">
          <p className="text-sm font-semibold text-primary">Deal of the Day · December 25, 2026 · US</p>
          <h1 className="text-4xl font-bold leading-tight">How to save an extra $5 on $50 of Whole Foods sale items</h1>
          <p>Already have Amazon Prime? Look for yellow sale signs at Whole Foods Market. Scan your Amazon or Whole Foods Market app at checkout to get an extra 10% off eligible sale items.</p>
          <p>Say your groceries come to $50 after store markdowns. If every item qualifies, the Prime discount takes another $5 off, bringing the subtotal to <strong>$45 before tax</strong>. Alcohol and gift cards are excluded.</p>
          <p>Check your store holiday hours and sale selection before heading out. Compare the final price per ounce with your usual store price to see whether the trip is worth it.</p>
          <a className="inline-block font-semibold text-primary underline" href="https://www.wholefoodsmarket.com/amazon">Check the Prime offer terms</a>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
