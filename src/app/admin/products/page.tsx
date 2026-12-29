/**
 * products page of the back office
 */

import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { ProductArt } from "@/components/product-art";
import { requirePartner } from "@/lib/auth";
import type { Product } from "@/lib/cache";
import { sql } from "@/lib/db";
import { formatPeso } from "@/lib/format";
import { saveProduct } from "../actions";

export const metadata: Metadata = { title: "Products" };

/**
 * add form when no product is given, edit form otherwise
 */
function ProductFields({ p: product }: { p?: Product }) {
  return (
    <ActionForm
      action={saveProduct}
      submit={product ? "Save product" : "Add product"}
      reset={!product}
    >
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="label">
          Name
          <input name="name" defaultValue={product?.name} className="field mt-1.5 font-normal" />
        </label>
        <label className="label">
          Family
          <select name="family" defaultValue={product?.family} className="field mt-1.5 font-normal">
            <option value="cute">Cute</option>
            <option value="frames">Frames</option>
            <option value="desk">Desk and tech</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label className="label">
          Short specs
          <input
            name="spec"
            defaultValue={product?.spec}
            placeholder="PLA · 4 cm · 3 colours"
            className="field mt-1.5 font-normal"
          />
        </label>
        <label className="label">
          Price (₱) <span className="hint">blank = ask for a quote</span>
          <input
            name="price"
            type="number"
            step="0.01"
            min="0"
            defaultValue={product?.price ?? ""}
            className="field mt-1.5 font-normal"
          />
        </label>
        <label className="label">
          Price is per <span className="hint">(optional)</span>
          <input
            name="price_unit"
            defaultValue={product?.price_unit}
            placeholder="keycap"
            className="field mt-1.5 font-normal"
          />
        </label>
        <label className="label">
          Label <span className="hint">(optional)</span>
          <input
            name="badge"
            defaultValue={product?.badge}
            placeholder="new drop"
            className="field mt-1.5 font-normal"
          />
        </label>
        <label className="label">
          Photo <span className="hint">JPG, PNG or WebP, 5 MB</span>
          <input
            name="photo"
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="field mt-1.5 font-normal !text-sm"
          />
        </label>
        <label className="label">
          Position <span className="hint">low numbers first</span>
          <input
            name="sort"
            type="number"
            min="0"
            defaultValue={product?.sort ?? 200}
            className="field mt-1.5 font-normal"
          />
        </label>
        <div className="flex items-end gap-5 pb-3 text-sm font-semibold">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="price_from"
              defaultChecked={product?.price_from}
              className="size-5 accent-graphite"
            />
            “From” price
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="active"
              defaultChecked={product?.active ?? true}
              className="size-5 accent-graphite"
            />
            On the site
          </label>
        </div>
      </div>
    </ActionForm>
  );
}

/**
 * lists all products, also the hidden ones
 */
export default async function Products() {
  await requirePartner();
  const products = await sql<Product[]>`select * from products order by sort, id`;
  return (
    <>
      <h1 className="mb-6 text-3xl">Products</h1>
      <details className="card mb-6">
        <summary className="font-semibold">Add a product</summary>
        <div className="mt-4">
          <ProductFields />
        </div>
      </details>
      <ul className="space-y-2">
        {products.map((product) => (
          <li key={product.id}>
            <details className="card !p-4">
              <summary className="flex items-center gap-4">
                <span className="w-12 shrink-0">
                  <ProductArt product={product} />
                </span>
                <span className="flex-1 font-semibold">
                  {product.name}
                  {!product.active && <span className="hint"> · hidden</span>}
                </span>
                <span>
                  {product.price === null
                    ? "Quote"
                    : `${product.price_from ? "from " : ""}${formatPeso(product.price)}`}
                </span>
              </summary>
              <div className="mt-5">
                <ProductFields p={product} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
