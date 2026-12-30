/**
 * public home page
 */

import Link from "next/link";
import { Catalog } from "@/components/catalog";
import { LayerLines, SiteFooter, SiteHeader } from "@/components/site";
import { getProducts } from "@/lib/cache";

export const dynamic = "force-dynamic"; // reads the cached product list on every visit

/**
 * steps shown under how to order
 */
const STEPS = [
  "Send your design or idea",
  "Approve your quote and pay 50%",
  "We print it layer by layer",
  "Pick up or we ship it",
];

/**
 * home page with the intro, products and order steps
 */
export default async function Home() {
  const products = await getProducts();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pb-20">
        <section className="grid gap-8 md:grid-cols-[3fr_2fr] md:items-stretch">
          <div className="py-6 md:py-20">
            <h1 className="text-4xl leading-[1.1] sm:text-5xl lg:text-6xl">
              Layer by layer, made for you.
            </h1>
            <p className="mt-5 max-w-md text-lg text-muted">
              Keychains, frames, desk upgrades and custom pieces. Send an idea and we reply with a
              price.
            </p>
            <Link href="/quote" className="btn-order mt-8">
              Get a quote
            </Link>
          </div>
          <div className="hidden flex-col justify-end rounded-block bg-graphite p-10 md:flex">
            <span aria-hidden className="mb-2 ml-[8%] size-6 rounded-md bg-amber" />
            <LayerLines widths={[24, 48, 72, 100, 100, 100, 100, 100, 100, 100, 100]} />
          </div>
        </section>

        <section className="mt-14" aria-labelledby="products">
          <h2 id="products" className="mb-5 text-2xl sm:text-3xl">
            Products
          </h2>
          <Catalog products={products} />
        </section>

        <section className="mt-20" aria-labelledby="how">
          <h2 id="how" className="text-2xl sm:text-3xl">
            How to order custom
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, stepIndex) => (
              <li key={step} className="card flex flex-col justify-between gap-6">
                <p className="flex gap-4 font-semibold">
                  <span className="font-display text-xl font-bold">{stepIndex + 1}</span>
                  {step}
                </p>
                <span
                  aria-hidden
                  className="h-2 rounded-full bg-graphite"
                  style={{ width: `${(stepIndex + 1) * 25}%` }}
                />
              </li>
            ))}
          </ol>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
