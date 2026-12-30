/**
 * quote request form for customers
 */

"use client";
import Link from "next/link";
import { useState } from "react";
import { ProductArt } from "@/components/product-art";
import { LayerLines, MessageLink } from "@/components/site";
import type { Product } from "@/lib/cache";
import { formatPeso } from "@/lib/format";
import { describeEstimate, isReadyMade } from "@/lib/products";

type Errors = Record<string, string>;
const Optional = () => <span className="hint"> (optional)</span>;

/**
 * error message under a field
 * kept outside the form so typing does not make screen readers repeat it
 */
function FieldError({ name, errors }: { name: string; errors: Errors }) {
  if (!errors[name]) return null;
  return (
    <p id={`${name}-error`} role="alert" className="error mt-2">
      {errors[name]}
    </p>
  );
}

/**
 * sends the form to /api/quote and shows errors beside each field
 * ready-made products get a shorter form without the description
 * replaced by a thank you message once sent
 */
export function QuoteForm({ product, minDate }: { product?: Product; minDate: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [contact, setContact] = useState("");
  const [quantity, setQuantity] = useState("1");
  const isShortForm = isReadyMade(product);
  const estimate = product && describeEstimate(product, Number(quantity));

  // sends the answers and moves to the first field with an error
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setState("sending");
    setErrors({});
    let nextErrors: Errors = {
      form: "No connection. Your answers are still here, so please try again.",
    };
    try {
      const response = await fetch("/api/quote", { method: "POST", body: new FormData(form) });
      if (response.ok) {
        setState("sent");
        window.scrollTo(0, 0);
        return;
      }
      nextErrors = (await response.json()).errors;
    } catch {
      // keeps the no connection message
    }
    setErrors(nextErrors);
    setState("idle");
    const firstField = Object.keys(nextErrors)
      .map((fieldName) => form.elements.namedItem(fieldName))
      .find((element) => element instanceof HTMLElement);
    (firstField as HTMLElement | undefined)?.focus();
  }

  // removes the error of a field once its answer is edited
  function clearFieldError(event: React.FormEvent<HTMLFormElement>) {
    const { name } = event.target as HTMLInputElement;
    if (!errors[name]) return;
    const { [name]: _fixedError, ...otherErrors } = errors;
    setErrors(otherErrors);
  }

  // shared input settings, links each field to its error message
  const getFieldProps = (name: string) => ({
    id: name,
    name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  if (state === "sent")
    return (
      <div className="rounded-block bg-mint p-8 text-mint-ink" role="status">
        <LayerLines widths={[30, 60, 100, 100]} bar="bg-mint-ink" className="mb-8 w-40" />
        <h1 className="text-3xl">We got your request</h1>
        <p className="mt-4">
          We will work out the price and reach you at{" "}
          <strong className="break-words">{contact}</strong>. You will get a private link to see and
          approve your quote.
        </p>
        <p className="mt-4">
          Wrong contact or something to add? <MessageLink>Message us</MessageLink>.
        </p>
        <Link href="/" className="btn mt-6">
          Back to products
        </Link>
      </div>
    );

  // kept by key, so answers stay when the product is cleared and the order changes
  const descriptionQuestion = (
    <div key="description">
      <label className="label" htmlFor="description">
        What do you want made?
      </label>
      <textarea
        {...getFieldProps("description")}
        rows={4}
        className="field"
        placeholder="Tissue box with a beach design and a name on top"
      />
      <FieldError name="description" errors={errors} />
    </div>
  );
  const filesQuestion = (
    <div key="files">
      <label className="label" htmlFor="files">
        Photos or 3D files
        <Optional />
      </label>
      <input
        {...getFieldProps("files")}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.pdf,.zip,.stl,.3mf,.step,.stp,.obj"
        className="field file:mr-3 file:rounded-full file:border-0 file:bg-graphite file:px-4 file:py-2 file:text-sm file:font-semibold file:text-cream"
      />
      <p className="mt-1.5 text-sm text-muted">Up to 3 files, 20 MB each.</p>
      <FieldError name="files" errors={errors} />
    </div>
  );
  const quantityQuestion = (
    <div key="quantity">
      <label className="label" htmlFor="quantity">
        How many?
      </label>
      <input
        {...getFieldProps("quantity")}
        type="number"
        inputMode="numeric"
        min={1}
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        className="field !w-32"
      />
      {product && (
        <p className="mt-1.5 text-sm text-muted" role="status">
          {estimate ? (
            <>
              <strong className="text-graphite">{estimate}</strong>, before delivery. We confirm the
              final price.
            </>
          ) : (
            product.price === null && "We will reply with the price."
          )}
        </p>
      )}
      <FieldError name="quantity" errors={errors} />
    </div>
  );
  const detailsQuestion = (
    <div key="details">
      <label className="label" htmlFor="details">
        {isShortForm ? "Colour, size, names or notes" : "Colour, size or names to add"}
        <Optional />
      </label>
      <input {...getFieldProps("details")} className="field" />
      <FieldError name="details" errors={errors} />
    </div>
  );
  const questions = isShortForm
    ? [detailsQuestion, quantityQuestion, filesQuestion]
    : [descriptionQuestion, filesQuestion, quantityQuestion, detailsQuestion];

  return (
    <form onSubmit={submit} onChange={clearFieldError} noValidate className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Get a quote</h1>
        <p className="mt-3 text-muted">
          {isShortForm
            ? "Tell us your choices and we will confirm the price. No payment now."
            : "Tell us what you need. No payment now."}
        </p>
      </div>
      {product && (
        <div className="card flex items-center gap-4 !p-4">
          <div className="w-24 shrink-0">
            <ProductArt product={product} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base leading-snug">{product.name}</h2>
            <p className="spec mt-1">{product.spec}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              {product.price !== null && (
                <span className="price">
                  {product.price_from && "from "}
                  {formatPeso(product.price)}
                  {product.price_unit && ` / ${product.price_unit}`}
                </span>
              )}
              <Link href="/quote" className="text-sm underline">
                Ask for something else
              </Link>
            </p>
          </div>
        </div>
      )}
      <input type="hidden" name="product" value={product?.name ?? ""} />
      <div hidden>
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {questions}
      <div>
        <label className="label" htmlFor="needed_by">
          When do you need it?
          <Optional />
        </label>
        <input {...getFieldProps("needed_by")} type="date" min={minDate} className="field !w-52" />
        <FieldError name="needed_by" errors={errors} />
      </div>
      <div>
        <label className="label" htmlFor="delivery">
          How do you want to get it?
        </label>
        <select {...getFieldProps("delivery")} className="field">
          {["Not sure yet", "Pickup", "Courier", "Meet-up"].map((deliveryOption) => (
            <option key={deliveryOption}>{deliveryOption}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="name">
          Your name
        </label>
        <input {...getFieldProps("name")} autoComplete="name" className="field" />
        <FieldError name="name" errors={errors} />
      </div>
      <div>
        <label className="label" htmlFor="contact">
          Where should we reply?
        </label>
        <input
          {...getFieldProps("contact")}
          value={contact}
          onChange={(event) => setContact(event.target.value)}
          className="field"
          placeholder="Facebook name, mobile number or email"
        />
        <FieldError name="contact" errors={errors} />
      </div>
      <FieldError name="form" errors={errors} />
      {errors.form && (
        <p className="text-sm">
          Still not working? <MessageLink>Message us</MessageLink>.
        </p>
      )}
      <button className="btn-order w-full" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
