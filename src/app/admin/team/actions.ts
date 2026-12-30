/**
 * server actions for manager logins
 * every action is for the master only
 */

"use server";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import { isMasterEmail, requireMaster, usesSupabase } from "@/lib/auth";
import { sql } from "@/lib/db";
import { parseForm, showProblem, textField } from "@/lib/forms";

const newPassword = z
  .string()
  .min(10, "Use at least 10 characters for the password.")
  .max(72, "Use at most 72 characters for the password.");
const managerId = z.uuid();
const NEEDS_SUPABASE: ActionResult = { error: "Manager logins need Supabase. Connect it first." };

/**
 * Supabase client that can manage logins, the secret key stays on the server
 */
const loginAdmin = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.admin;

/**
 * creates the login first, then saves the manager
 */
export async function addManager(formData: FormData): Promise<ActionResult> {
  await requireMaster();
  if (!usesSupabase()) return NEEDS_SUPABASE;
  const parsed = parseForm(
    z.object({
      name: textField(100).min(1, "Enter a name."),
      email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email.")),
      password: newPassword,
    }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  const { name, email, password } = parsed.data;
  if (isMasterEmail(email)) return { error: "This is the master email." };
  const { data, error } = await loginAdmin().createUser({ email, password, email_confirm: true });
  if (error?.code === "email_exists") return { error: "This email already has a login." };
  if (error) return { error: `The login was not created: ${error.message}` };
  try {
    await sql`insert into managers ${sql({ user_id: data.user.id, email, name })}`;
  } catch (databaseError) {
    // removes the new login so the same email can be tried again
    await loginAdmin().deleteUser(data.user.id);
    throw databaseError;
  }
  revalidatePath("/admin/team");
  return { ok: "Manager added" };
}

/**
 * sets a new password for one manager
 */
export async function resetManagerPassword(formData: FormData): Promise<ActionResult> {
  await requireMaster();
  if (!usesSupabase()) return NEEDS_SUPABASE;
  const parsed = parseForm(z.object({ user_id: managerId, password: newPassword }), formData);
  if (!parsed.success) return showProblem(parsed.error);
  // only logins in the managers table can be changed here
  const [manager] = await sql`select 1 from managers where user_id = ${parsed.data.user_id}`;
  if (!manager) return { error: "This manager was not found." };
  const { error } = await loginAdmin().updateUserById(parsed.data.user_id, {
    password: parsed.data.password,
  });
  return error
    ? { error: `The password was not changed: ${error.message}` }
    : { ok: "Password changed" };
}

/**
 * turns access on or off, the login itself is kept
 */
export async function setManagerAccess(formData: FormData): Promise<ActionResult> {
  await requireMaster();
  const parsed = parseForm(
    z.object({ user_id: managerId, active: z.enum(["true", "false"]) }),
    formData,
  );
  if (!parsed.success) return showProblem(parsed.error);
  await sql`update managers set active = ${parsed.data.active === "true"} where user_id = ${parsed.data.user_id}`;
  revalidatePath("/admin/team");
  return { ok: "Saved" };
}
