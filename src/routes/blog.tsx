import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/site-header";

export const Route = createFileRoute("/blog")({
  head: () => ({ meta: [{ title: "Deal of the Day | TOPOFFER Blog" }] }),
  component: Blog,
});

function Blog() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="mx-auto max-w-2xl px-5 py-12">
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
