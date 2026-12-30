/**
 * quote request page
 */

import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site";
import { getProducts } from "@/lib/cache";
import { today } from "@/lib/format";
import { QuoteForm } from "./quote-form";

export const metadata: Metadata = { title: "Get a quote" };

/**
 * fills in the product when opened from the catalog
 */
export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const { product } = await searchParams;
  const pickedProduct = (await getProducts()).find((candidate) => candidate.slug === product);
  return (
    <>
      <SiteHeader showQuoteButton={false} />
      <main className="mx-auto max-w-xl px-5 pb-20 pt-4">
        <QuoteForm product={pickedProduct?.name ?? ""} minDate={today()} />
      </main>
      <SiteFooter />
    </>
  );
}
