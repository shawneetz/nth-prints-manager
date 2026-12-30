/**
 * shown when a page breaks, for example when the database is down
 */

"use client";
import Link from "next/link";
import { useTransition } from "react";
import { MessageLink, SiteFooter, SiteHeader } from "@/components/site";

/**
 * retry comes from next.js and loads the page data again
 * the error itself is only written in the server log
 */
export default function ErrorPage({ retry }: { retry: () => void }) {
  const [isRetrying, startRetrying] = useTransition();
  return (
    <>
      <SiteHeader showQuoteButton={false} />
      <main className="mx-auto max-w-xl px-5 py-10">
        <h1 className="text-3xl">Something went wrong on our side</h1>
        <p className="mt-4">
          Please try again in a few minutes. If it still does not work,{" "}
          <MessageLink>message us</MessageLink>.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="btn" disabled={isRetrying} onClick={() => startRetrying(retry)}>
            {isRetrying ? "Trying…" : "Try again"}
          </button>
          <Link href="/" className="btn-quiet">
            See products
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
