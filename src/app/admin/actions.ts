/**
 * server actions for the back office
 * every action checks the login and role first
 */

"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import { requireMaster, requireStaff } from "@/lib/auth";
import { refreshProducts } from "@/lib/cache";
import { sql } from "@/lib/db";
import { addDays, today } from "@/lib/format";
import { parseForm, positiveId, showProblem, textField } from "@/lib/forms";
import { STAGES } from "@/lib/orders";
import {
  calculateBaseCost,
  roundToCents,
  isBelowFloor,
  calculateQuoteTotals,
  type Settings,
} from "@/lib/pricing";
import { approveQuote } from "@/lib/quotes";
import { getSettings } from "@/lib/settings";
import { getExtension, PHOTO_TYPES, saveFile } from "@/lib/storage";

/**
 * rules for order fields
 */
const optionalDate = z.union([z.literal("").transform(() => null), z.iso.date()]);
const moneyField = z.coerce
  .number("Enter an amount.")
  .min(0, "Amounts cannot be negative.")
  .max(9_999_999);
const DELIVERY = ["Not sure yet", "Pickup", "Courier", "Meet-up"] as const;

/**
 * random code for the private client link, too long to guess
 */
const createToken = () => randomBytes(24).toString("base64url");

/**
 * creates the order
 * also creates the client when new is picked
 */
async function insertOrder(
  transaction: typeof sql,
  order: {
    client: string;
    name: string;
    contact: string;
    project: string;
    description: string;
    due_date: string | null;
    delivery_method: string;
    request_id?: number;
  },
) {
  const clientId =
    order.client === "new"
      ? (
          await transaction`insert into clients (name, contact) values (${order.name}, ${order.contact}) returning id`
        )[0].id
      : Number(order.client);
  const [createdOrder] = await transaction`insert into orders ${transaction({
    token: createToken(),
    client_id: clientId,
    request_id: order.request_id ?? null,
    name: order.project,
    description: order.description,
    due_date: order.due_date,
    delivery_method: order.delivery_method,
    start_date: today(),
  })} returning id`;
  return createdOrder.id as number;
}

const clientChoice = z.union([z.literal("new"), z.string().regex(/^\d+$/, "Pick a client.")]);

/**
 * turns a quote request into an order
 */
export async function acceptRequest(formData: FormData): Promise<ActionResult> {
  await requireStaff();
  const parsed = parseForm(
    z.object({
      id: positiveId,
      client: clientChoice,
      project: textField(150).min(1, "Give the order a name."),
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  const orderId = await sql.begin(async (transaction) => {
    const [request] =
      await transaction`update requests set status = 'accepted' where id = ${parsed.data.id} and status = 'new' returning *`;
    if (!request) return null;
    return insertOrder(transaction as unknown as typeof sql, {
      client: parsed.data.client,
      name: request.name,
      contact: request.contact,
      project: parsed.data.project,
      description: [request.description, request.details, `Quantity: ${request.quantity}`]
        .filter(Boolean)
        .join("\n"),
      due_date: request.needed_by,
      delivery_method: request.delivery,
      request_id: request.id,
    });
  });
  if (!orderId) return { error: "This request was already handled." };
  redirect(`/admin/orders/${orderId}`);
}

/**
 * hides a request without deleting it
 */
export async function declineRequest(formData: FormData): Promise<ActionResult> {
  await requireStaff();
  await sql`update requests set status = 'declined' where id = ${positiveId.parse(formData.get("id"))} and status = 'new'`;
  revalidatePath("/admin");
  return { ok: "Declined" };
}

/**
 * adds an order that came from chat
 */
export async function createOrder(formData: FormData): Promise<ActionResult> {
  await requireStaff();
  const parsed = parseForm(
    z.object({
      client: clientChoice,
      name: textField(100),
      contact: textField(200),
      project: textField(150).min(1, "Give the order a name."),
      description: textField(2000),
      due_date: optionalDate,
      delivery_method: z.enum(DELIVERY),
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  if (parsed.data.client === "new" && !parsed.data.name)
    return { error: "Enter the client's name." };
  const orderId = await sql.begin((transaction) =>
    insertOrder(transaction as unknown as typeof sql, parsed.data),
  );
  redirect(`/admin/orders/${orderId}`);
}

/**
 * rules for each quote item
 */
const QuoteItemForm = z.object({
  product: textField(150).min(1, "Name every item."),
  quantity: z
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(100000),
  hours: z.number().min(0).max(10000),
  grams: z.number().min(0).max(100000),
  filament: textField(50),
  orderType: textField(50),
  unitPrice: z.number().min(0).max(9_999_999),
  options: z
    .array(
      z.object({
        label: textField(40).min(1, "Name every customization line."),
        value: textField(500).min(1, "Fill in every customization line."),
      }),
    )
    .max(12, "Use up to 12 customization lines per item."),
});

/**
 * saves a new quote version and replaces the open one
 * costs are calculated again here because browser values can be changed
 * only the master can go below the minimum price
 */
export async function sendQuote(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = parseForm(
    z.object({
      order_id: positiveId,
      items: z.string(),
      extra_charge: moneyField,
      packaging_cost: moneyField,
      note: textField(1000),
      low_ok: z.string().optional(),
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  const items = z
    .array(QuoteItemForm)
    .min(1, "Add at least one item.")
    .max(50)
    .safeParse(JSON.parse(parsed.data.items));
  if (!items.success) return showProblem(items.error);
  const settings = await getSettings();
  const itemsWithCost = items.data.map((item) => ({
    ...item,
    baseCost: calculateBaseCost(item, settings),
  }));
  if (itemsWithCost.some((item) => item.baseCost <= 0))
    return { error: "Enter print hours or grams for every item, so your cost is counted." };
  const hasLowPrice = itemsWithCost.some((item) =>
    isBelowFloor(item.unitPrice, item.baseCost, settings),
  );
  if (hasLowPrice && staff.role !== "master")
    return { error: "A price is below the minimum. Only the master can send it." };
  if (hasLowPrice && !parsed.data.low_ok)
    return { error: "A price is below your minimum. Tick the box to send it anyway." };
  const { amount, cost } = calculateQuoteTotals(
    itemsWithCost,
    parsed.data.extra_charge,
    parsed.data.packaging_cost,
  );
  if (amount <= 0) return { error: "The total must be more than zero." };

  const orderId = parsed.data.order_id;
  await sql.begin(async (transaction) => {
    await transaction`select id from orders where id = ${orderId} for update`;
    const [{ next: nextVersion }] =
      await transaction`select coalesce(max(version), 0) + 1 as next from quotes where order_id = ${orderId}`;
    await transaction`update quotes set status = 'superseded' where order_id = ${orderId} and status in ('sent', 'changes_requested')`;
    await transaction`insert into quotes ${transaction({
      order_id: orderId,
      version: nextVersion,
      items: transaction.json(itemsWithCost),
      extra_charge: parsed.data.extra_charge,
      packaging_cost: parsed.data.packaging_cost,
      amount,
      cost,
      dp_rate: settings.downPaymentRate,
      note: parsed.data.note,
      valid_until: addDays(today(), settings.quoteValidDays),
    })}`;
  });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: "Quote ready. Copy the client link." };
}

/**
 * records an approval given in chat
 */
export async function markApproved(formData: FormData): Promise<ActionResult> {
  await requireStaff();
  const parsed = parseForm(z.object({ order_id: positiveId, quote_id: positiveId }), formData);
  if (!parsed.success) return showProblem(parsed.error);
  const wasApproved = await approveQuote(parsed.data.order_id, parsed.data.quote_id, "partner");
  revalidatePath(`/admin/orders/${parsed.data.order_id}`);
  return wasApproved ? { ok: "Approved" } : { error: "This quote is no longer open." };
}

/**
 * saves a payment, refunds are stored as negative amounts
 * only the master can record a refund
 */
export async function addPayment(formData: FormData): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = parseForm(
    z.object({
      order_id: positiveId,
      kind: z.enum(["Payment", "Refund"]),
      amount: z.coerce
        .number("Enter an amount.")
        .positive("Enter an amount above zero.")
        .max(9_999_999),
      paid_on: z.iso.date("Pick the payment date."),
      method: z.enum(["GCash", "Bank Transfer", "Cash", "Other"]),
      reference: textField(200),
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  if (parsed.data.kind === "Refund" && staff.role !== "master")
    return { error: "Only the master can record a refund." };
  const amount = roundToCents(parsed.data.amount) * (parsed.data.kind === "Refund" ? -1 : 1);
  await sql`insert into payments ${sql({ ...parsed.data, amount, recorded_by: staff.email })}`;
  revalidatePath(`/admin/orders/${parsed.data.order_id}`);
  return { ok: `${parsed.data.kind} recorded` };
}

/**
 * updates the design, stage and delivery
 * the database refuses to start printing when requirements are missing
 */
export async function updateProduction(formData: FormData): Promise<ActionResult> {
  await requireStaff();
  const parsed = parseForm(
    z.object({
      order_id: positiveId,
      design: z.enum(["pending", "approved", "not_required"]),
      stage: z.enum(STAGES),
      delivery_method: z.enum(DELIVERY),
      due_date: optionalDate,
      delivered_on: optionalDate,
      delivery_note: textField(500),
      notes: textField(2000),
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  const { order_id, ...fields } = parsed.data;
  if (fields.stage === "delivered") fields.delivered_on ??= today();
  else fields.delivered_on = null;
  try {
    await sql`update orders set ${sql(fields)} where id = ${order_id}`;
  } catch (error) {
    if (error instanceof Error && error.message.includes("PRINT_LOCKED"))
      return {
        error:
          "Printing is locked. It needs an approved quote, the down payment, and an approved design.",
      };
    throw error;
  }
  revalidatePath(`/admin/orders/${order_id}`);
  return { ok: "Saved" };
}

/**
 * adds or updates a product, then refreshes the public list
 */
export async function saveProduct(formData: FormData): Promise<ActionResult> {
  await requireStaff();
  const parsed = parseForm(
    z.object({
      id: z.union([z.literal(""), positiveId]),
      name: textField(100).min(1, "Enter a name."),
      family: z.enum(["cute", "frames", "desk", "custom"]),
      spec: textField(100),
      price: z.union([z.literal("").transform(() => null), moneyField]),
      price_unit: textField(20),
      badge: textField(20),
      sort: z.coerce.number("Enter a position.").int().min(0).max(100000),
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  const photo = formData.get("photo");
  const { id: productId, ...enteredFields } = parsed.data;
  const fields: Record<string, string | number | boolean | null> = {
    ...enteredFields,
    price_from: formData.has("price_from"),
    active: formData.has("active"),
  };
  if (photo instanceof File && photo.size) {
    if (!PHOTO_TYPES.includes(getExtension(photo.name)) || photo.size > 5 * 1024 * 1024)
      return { error: "Use a JPG, PNG or WebP photo under 5 MB." };
    fields.photo = await saveFile("photos", photo);
  }
  if (productId) await sql`update products set ${sql(fields)} where id = ${productId}`;
  else {
    const slug = `${parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${randomBytes(2).toString("hex")}`;
    await sql`insert into products ${sql({ ...fields, slug })}`;
  }
  await refreshProducts(); // shows the change now instead of at the next refresh
  revalidatePath("/admin/products");
  return { ok: "Saved" };
}

/**
 * saves the rates and rules, percentages are changed to decimals
 * master only
 */
export async function saveSettings(formData: FormData): Promise<ActionResult> {
  await requireMaster();
  const currentSettings = await getSettings();
  const invalidLabels: string[] = [];
  // reads one number and remembers its label when invalid
  const readNumber = (key: string, label: string, scale = 1) => {
    const enteredText = String(formData.get(key) ?? "").trim();
    const parsedNumber = Number(enteredText);
    if (!enteredText || !Number.isFinite(parsedNumber) || parsedNumber < 0)
      invalidLabels.push(label);
    return Math.round((parsedNumber / scale) * 1e6) / 1e6;
  };
  const newSettings: Settings = {
    machineRate: readNumber("machineRate", "machine time"),
    wasteRate: readNumber("wasteRate", "failed prints", 100),
    downPaymentRate: readNumber("downPaymentRate", "down payment", 100),
    minMultiplier: readNumber("minMultiplier", "minimum price"),
    quoteValidDays: Math.round(readNumber("quoteValidDays", "quote days")),
    packagingCost: readNumber("packagingCost", "packaging"),
    filaments: Object.fromEntries(
      Object.keys(currentSettings.filaments).map((name) => [
        name,
        readNumber(`filament:${name}`, name),
      ]),
    ),
    markups: Object.fromEntries(
      Object.keys(currentSettings.markups).map((name) => [
        name,
        { normal: readNumber(`normal:${name}`, name), small: readNumber(`small:${name}`, name) },
      ]),
    ),
    split: currentSettings.split.map((share, shareIndex) => ({
      name: share.name,
      rate: readNumber(`split:${shareIndex}`, share.name, 100),
    })),
    paymentDetails: String(formData.get("paymentDetails") ?? "")
      .trim()
      .slice(0, 1000),
  };
  if (invalidLabels.length) return { error: `Check these numbers: ${invalidLabels.join(", ")}.` };
  if (newSettings.downPaymentRate > 1) return { error: "The down payment cannot be over 100%." };
  if (Math.abs(newSettings.split.reduce((total, share) => total + share.rate, 0) - 1) > 1e-6)
    return { error: "The profit split must add up to 100%." };
  await sql`update settings set data = ${sql.json(newSettings)} where id = 1`;
  revalidatePath("/admin", "layout");
  return { ok: "Saved" };
}
