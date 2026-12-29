/**
 * product grid on the home page
 */

"use client";
import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/lib/cache";
import { formatPeso } from "@/lib/format";
import { ProductArt } from "./product-art";

/**
 * filter buttons, id matches the product family
 */
const FAMILIES = [
  ["all", "All"],
  ["cute", "Cute"],
  ["frames", "Frames"],
  ["desk", "Desk and tech"],
  ["custom", "Custom"],
] as const;

/**
 * shows all products and filters them in the browser
 * each product opens the quote form
 */
export function Catalog({ products }: { products: Product[] }) {
  const [family, setFamily] = useState<string>("all");
  const shownProducts = products.filter((product) => family === "all" || product.family === family);
  return (
    <>
      <div
        className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]"
        role="group"
        aria-label="Filter products"
      >
        {FAMILIES.map(([familyId, label]) => (
          <button
            key={familyId}
            onClick={() => setFamily(familyId)}
            aria-pressed={family === familyId}
            className={`min-h-11 shrink-0 rounded-full border-2 border-graphite px-4 text-sm font-semibold ${family === familyId ? "bg-graphite text-cream" : "hover:bg-deep"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
        {shownProducts.map((product) => (
          <li key={product.id}>
            <Link href={`/quote?product=${product.slug}`} className="group block rounded-card">
              <ProductArt product={product} />
              <h3 className="mt-3 text-sm leading-snug group-hover:underline sm:text-base">
                {product.name}
              </h3>
              <p className="spec mt-1">{product.spec}</p>
              <p className="mt-2 flex flex-wrap items-center gap-2">
                {product.price === null ? (
                  <span className="text-sm font-semibold underline">Ask for a quote</span>
                ) : (
                  <span className="price">
                    {product.price_from && "from "}
                    {formatPeso(product.price)}
                    {product.price_unit && ` / ${product.price_unit}`}
                  </span>
                )}
                {product.badge && (
                  <span
                    className={`tag ${product.badge === "new drop" ? "bg-mint text-mint-ink" : "bg-blush text-blush-ink"}`}
                  >
                    {product.badge}
                  </span>
                )}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {!shownProducts.length && (
        <p className="card">
          Nothing here yet.{" "}
          <Link href="/quote" className="font-semibold underline">
            Ask us to make it
          </Link>
          .
        </p>
      )}
    </>
  );
}
