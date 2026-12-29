/**
 * partner sign in page
 */

import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ActionForm, type ActionResult } from "@/components/action-form";
import { localMode, requireTailnet, signIn } from "@/lib/auth";
import { underLimit } from "@/lib/cache";
import logo from "@/images/logo.svg";

export const metadata: Metadata = { title: "Partner sign in", robots: { index: false } };

/**
 * limits tries per email, then signs in
 */
async function login(formData: FormData): Promise<ActionResult> {
  "use server";
  await requireTailnet();
  const email = String(formData.get("email") ?? "").trim();
  if (!(await underLimit(`login:${email.toLowerCase()}`, 10, 900)))
    return { error: "Too many tries. Wait 15 minutes." };
  if (!(await signIn(email, String(formData.get("password") ?? ""))))
    return { error: "That sign-in did not work. Check your details and try again." };
  redirect("/admin");
}

/**
 * email is hidden in trial mode because only a password is used
 */
export default async function Login() {
  await requireTailnet();
  return (
    <main className="mx-auto max-w-sm px-5 py-20">
      <Image src={logo} alt="nth prints" loading="eager" className="w-40" />
      <h1 className="mb-6 mt-10 text-3xl">Partner sign in</h1>
      <ActionForm action={login} submit="Sign in">
        <div className="space-y-4">
          {!localMode() && (
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="username"
                className="field"
              />
            </div>
          )}
          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="field"
            />
          </div>
        </div>
      </ActionForm>
    </main>
  );
}
