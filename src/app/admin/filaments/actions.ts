/**
 * server actions for the filament list
 * every action is for the master only
 */

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import { requireMaster } from "@/lib/auth";
import { sql } from "@/lib/db";
import { parseForm, positiveId, showProblem, textField } from "@/lib/forms";

/**
 * ticks or unticks one color or many at once
 */
export async function setAvailable(ids: number[], available: boolean): Promise<ActionResult> {
  await requireMaster();
  const parsed = z
    .object({ ids: z.array(positiveId).min(1).max(5000), available: z.boolean() })
    .safeParse({ ids, available });
  if (!parsed.success) return { error: "The change was not saved. Reload the page and try again." };
  await sql`update filaments set available = ${parsed.data.available} where id in ${sql(parsed.data.ids)}`;
  revalidatePath("/admin/filaments");
  return { ok: "Saved" };
}

/**
 * adds or updates one color
 */
export async function saveFilament(formData: FormData): Promise<ActionResult> {
  await requireMaster();
  const parsed = parseForm(
    z.object({
      id: z.union([z.literal(""), positiveId]),
      brand: textField(50).min(1, "Enter a brand."),
      material: textField(30).min(1, "Enter a material."),
      variant: textField(80).min(1, "Enter a variant."),
      color: textField(80).min(1, "Enter a color name."),
      notes: textField(300),
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  const hexes = z
    .array(z.string().regex(/^#[0-9a-f]{6}$/i))
    .min(1)
    .max(4)
    .safeParse(formData.getAll("hex"));
  if (!hexes.success) return { error: "Pick one to four colors." };
  const { id: filamentId, ...enteredFields } = parsed.data;
  const fields = { ...enteredFields, hexes: hexes.data, available: formData.has("available") };
  try {
    if (filamentId) {
      // a color picked by hand is no longer approximate
      const updatedRows =
        await sql`update filaments set ${sql(fields)}, approximate = approximate and hexes = ${hexes.data}
          where id = ${filamentId} returning id`;
      if (!updatedRows.length) return { error: "This filament was already removed." };
    } else await sql`insert into filaments ${sql(fields)}`;
  } catch (error) {
    if (error instanceof Error && error.message.includes("one_filament_color"))
      return { error: "This color is already in the list." };
    throw error;
  }
  revalidatePath("/admin/filaments");
  return { ok: "Saved" };
}

/**
 * removes one color from the list
 */
export async function removeFilament(formData: FormData): Promise<ActionResult> {
  await requireMaster();
  await sql`delete from filaments where id = ${positiveId.parse(formData.get("id"))}`;
  revalidatePath("/admin/filaments");
  return { ok: "Removed" };
}
