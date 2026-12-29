/**
 * login and access checks for the back office
 * uses Supabase Auth, or a local password in trial mode
 */

import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

/**
 * true when a Supabase project is connected
 */
export const usesSupabase = () => Boolean(process.env.SUPABASE_URL);
/**
 * trial login without a Supabase account
 * never available in production
 */
export const localMode = () =>
  !usesSupabase() &&
  process.env.NODE_ENV !== "production" &&
  Boolean(process.env.LOCAL_ADMIN_PASSWORD);

/**
 * supabase client that reads the login from the visitor cookies
 */
export async function supabaseAuth() {
  const cookieStore = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (newCookies) => {
        try {
          for (const cookie of newCookies)
            cookieStore.set(cookie.name, cookie.value, cookie.options);
        } catch {
          // pages cannot set cookies, proxy.ts handles it
        }
      },
    },
  });
}

const LOCAL_COOKIE = "nth_local";
/**
 * value stored in the trial login cookie, made from the password
 */
const localToken = () =>
  createHmac("sha256", process.env.LOCAL_ADMIN_PASSWORD!).update("nth-local-login").digest("hex");
/**
 * compares two secrets in constant time
 * hides how many characters matched
 */
const isSameText = (firstText: string, secondText: string) => {
  const hash = (value: string) => createHmac("sha256", "compare").update(value).digest();
  return timingSafeEqual(hash(firstText), hash(secondText));
};
/**
 * only emails listed in ADMIN_EMAILS can open the back office
 */
const isAdminEmail = (email: string) =>
  (process.env.ADMIN_EMAILS ?? "")
    .toLowerCase()
    .split(",")
    .map((adminEmail) => adminEmail.trim())
    .filter(Boolean)
    .includes(email.toLowerCase());

/**
 * returns the signed-in partner, or null when signed out
 */
async function currentPartner(): Promise<string | null> {
  if (usesSupabase()) {
    const { data } = await (await supabaseAuth()).auth.getUser();
    return data.user?.email && isAdminEmail(data.user.email) ? data.user.email : null;
  }
  if (!localMode()) return null;
  return isSameText((await cookies()).get(LOCAL_COOKIE)?.value ?? "", localToken())
    ? "local partner"
    : null;
}

/**
 * hides the back office from people outside the tailscale network
 * tailscale adds the header itself and removes faked ones
 */
export async function requireTailnet() {
  await connection(); // keeps back office pages from being built as static pages
  if (process.env.ADMIN_TAILNET_ONLY === "1" && !(await headers()).get("tailscale-user-login"))
    notFound();
}

/**
 * called first by every back office page and action
 * sends signed-out visitors to the login page
 */
export async function requirePartner() {
  await requireTailnet();
  return (await currentPartner()) ?? redirect("/login");
}

/**
 * checks the login details and saves the session cookie
 * returns false when the details are wrong
 */
export async function signIn(email: string, password: string) {
  if (usesSupabase()) {
    if (!isAdminEmail(email)) return false;
    return !(await (await supabaseAuth()).auth.signInWithPassword({ email, password })).error;
  }
  if (!localMode() || !isSameText(password, process.env.LOCAL_ADMIN_PASSWORD!)) return false;
  (await cookies()).set(LOCAL_COOKIE, localToken(), { httpOnly: true, sameSite: "lax", path: "/" });
  return true;
}

/**
 * ends the current session
 */
export async function signOut() {
  if (usesSupabase()) await (await supabaseAuth()).auth.signOut();
  else (await cookies()).delete(LOCAL_COOKIE);
}
