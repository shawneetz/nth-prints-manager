/**
 * receives quote requests from the public form
 * a route handler is used because server actions have a small upload limit
 */

import { after } from "next/server";
import { z } from "zod";
import { getProducts, underLimit } from "@/lib/cache";
import { sql } from "@/lib/db";
import { notifyNewRequest } from "@/lib/discord";
import { today } from "@/lib/format";
import { isReadyMade, MAXIMUM_QUANTITY } from "@/lib/products";
import { getExtension, saveFile, UPLOAD_TYPES } from "@/lib/storage";

const MEGABYTE = 1024 * 1024;
const textField = (maximumLength: number) =>
  z.string().trim().max(maximumLength, `Please keep this under ${maximumLength} characters.`);
/**
 * rules and error messages for each field
 */
const QuoteRequestForm = z.object({
  description: textField(2000).default(""), // may be empty for ready-made products, checked below
  quantity: z.coerce
    .number("Enter a number.")
    .int("Enter a whole number.")
    .min(1, "Enter at least 1.")
    .max(MAXIMUM_QUANTITY, "Message us for orders this big."),
  name: textField(100).min(1, "Enter your name."),
  contact: textField(200).min(3, "Enter a way for us to reach you."),
  details: textField(500),
  product: textField(100),
  delivery: z.enum(["Not sure yet", "Pickup", "Courier", "Meet-up"]),
  needed_by: z
    .union([z.literal(""), z.iso.date()])
    .refine((date) => !date || date >= today(), "Pick a date from today onwards."),
});
/**
 * returns errors by field name so the form can show them
 */
const sendErrors = (errors: Record<string, string>, status = 400) =>
  Response.json({ errors }, { status });

/**
 * checks the limits, answers and files, then saves the request
 */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 62 * MEGABYTE)
    return sendErrors({ files: "Files are too big. The limit is 20 MB each." }, 413);
  const visitorAddress = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!(await underLimit(`quote:${visitorAddress}`, 10, 3600)))
    return sendErrors(
      { form: "Too many requests. Try again in an hour, or message our page." },
      429,
    );

  const formData = await request.formData().catch(() => null);
  if (!formData) return sendErrors({ form: "Something went wrong. Please try again." });
  if (formData.get("website")) return Response.json({ ok: true }); // hidden field that only bots fill in

  const parsed = QuoteRequestForm.safeParse(
    Object.fromEntries([...formData].filter(([, value]) => typeof value === "string")),
  );
  const pickedProduct = (await getProducts()).find(
    (product) => product.name === formData.get("product"),
  );
  const description = formData.get("description");
  const needsDescription =
    !isReadyMade(pickedProduct) && String(description ?? "").trim().length < 5;
  // the short form has no description field, so the product was removed while it was open
  if (needsDescription && description === null)
    return sendErrors({ form: "This product is no longer available. Please pick another one." });
  if (!parsed.success || needsDescription)
    return sendErrors({
      ...(needsDescription && { description: "Tell us what you want made." }),
      ...Object.fromEntries(
        (parsed.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]),
      ),
    });

  const files = formData
    .getAll("files")
    .filter((file): file is File => file instanceof File && file.size > 0);
  if (files.length > 3) return sendErrors({ files: "Attach up to 3 files." });
  // checks every file before saving any of them
  for (const file of files) {
    if (!UPLOAD_TYPES.includes(getExtension(file.name)))
      return sendErrors({
        files: `${file.name} is not a type we can open. Use a photo, PDF, ZIP, STL, 3MF, STEP or OBJ.`,
      });
    if (file.size > 20 * MEGABYTE)
      return sendErrors({ files: `${file.name} is over 20 MB. Send us a link to it instead.` });
  }
  try {
    const savedFiles = [];
    for (const file of files)
      savedFiles.push({ name: file.name.slice(0, 150), path: await saveFile("uploads", file) });
    const fields = parsed.data;
    await sql`insert into requests ${sql({ ...fields, needed_by: fields.needed_by || null, files: sql.json(savedFiles) })}`;
    // runs after the reply, so the client does not wait for discord
    after(() => notifyNewRequest({ ...fields, needed_by: fields.needed_by || null }));
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Quote request failed:", error);
    return sendErrors({ form: "We could not save your request. Please try again." }, 500);
  }
}
