/**
 * page not found screen
 */

import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";

/**
 * also shown when a private link is wrong
 */
export default function NotFound() {
  return (
    <>
      <SiteHeader showQuoteButton={false} />
      <main className="mx-auto max-w-xl px-5 py-10">
        <h1 className="text-3xl">We can’t find that page</h1>
        <p className="mt-4">If you opened a quote link, check that you copied all of it.</p>
        <Link href="/" className="btn mt-6">
          See products
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
