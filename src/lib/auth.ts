/**
 * login and access checks for the back office
 * uses Supabase Auth, or a local password in trial mode
 */

import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { sql } from "./db";

/**
 * master can edit everything, manager runs the daily work
 */
export type Staff = { email: string; role: "master" | "manager" };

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
 * trial logins that have a password set
 */
const localLogins = () =>
  [
    { role: "master" as const, password: process.env.LOCAL_ADMIN_PASSWORD },
    { role: "manager" as const, password: process.env.LOCAL_MANAGER_PASSWORD },
  ].flatMap(({ role, password }) => (password ? [{ role, password }] : []));
/**
 * value stored in the trial login cookie, made from the role and password
 */
const localToken = (login: { role: string; password: string }) =>
  createHmac("sha256", login.password).update(`nth-local-login:${login.role}`).digest("hex");
/**
 * compares two secrets in constant time
 * hides how many characters matched
 */
const isSameText = (firstText: string, secondText: string) => {
  const hash = (value: string) => createHmac("sha256", "compare").update(value).digest();
  return timingSafeEqual(hash(firstText), hash(secondText));
};
/**
 * there is only one master, set in the configuration so the app cannot change it
 */
export const isMasterEmail = (email: string) =>
  Boolean(process.env.MASTER_EMAIL) &&
  email.trim().toLowerCase() === process.env.MASTER_EMAIL!.trim().toLowerCase();

/**
 * finds the role of a Supabase login
 * read from the database every time, so turning off a manager works right away
 */
async function findStaff(user: User | null): Promise<Staff | null> {
  if (!user?.email || !user.email_confirmed_at) return null;
  if (isMasterEmail(user.email)) return { email: user.email, role: "master" };
  const [manager] = await sql<
    { email: string }[]
  >`select email from managers where user_id = ${user.id} and active`;
  return manager ? { email: manager.email, role: "manager" } : null;
}

/**
 * returns the signed-in person, or null when signed out
 */
async function currentStaff(): Promise<Staff | null> {
  if (usesSupabase()) {
    const { data } = await (await supabaseAuth()).auth.getUser();
    return findStaff(data.user);
  }
  if (!localMode()) return null;
  const savedToken = (await cookies()).get(LOCAL_COOKIE)?.value ?? "";
  const login = localLogins().find((localLogin) => isSameText(savedToken, localToken(localLogin)));
  return login ? { email: `local ${login.role}`, role: login.role } : null;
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
 * called first by back office pages and actions that managers may use
 * sends signed-out visitors to the login page
 */
export async function requireStaff() {
  await requireTailnet();
  return (await currentStaff()) ?? redirect("/login");
}

/**
 * called first by pages and actions that only the master may use
 * managers see a not found page
 */
export async function requireMaster() {
  const staff = await requireStaff();
  if (staff.role !== "master") notFound();
  return staff;
}

/**
 * checks the login details and saves the session cookie
 * returns false when the details are wrong or the login has no role
 */
export async function signIn(email: string, password: string) {
  if (usesSupabase()) {
    const { auth } = await supabaseAuth();
    const { data, error } = await auth.signInWithPassword({ email, password });
    if (error) return false;
    if (await findStaff(data.user)) return true;
    await auth.signOut({ scope: "local" });
    return false;
  }
  const login =
    localMode() && localLogins().find((localLogin) => isSameText(password, localLogin.password));
  if (!login) return false;
  (await cookies()).set(LOCAL_COOKIE, localToken(login), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return true;
}

/**
 * ends the current session
 */
export async function signOut() {
  if (usesSupabase()) await (await supabaseAuth()).auth.signOut();
  else (await cookies()).delete(LOCAL_COOKIE);
}
