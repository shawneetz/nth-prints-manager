/**
 * back office layout
 */

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import logoReversed from "@/images/logo-reversed.svg";
import { requireStaff, signOut } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Back office", template: "%s · Back office" },
  robots: { index: false },
};

/**
 * signs out and returns to the login page
 */
async function logout() {
  "use server";
  await signOut();
  redirect("/login");
}

/**
 * navigation shown on every back office page
 * settings and team are only for the master
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const isMaster = (await requireStaff()).role === "master";
  return (
    <>
      <header className="bg-graphite text-cream">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-5 py-2">
          <Link href="/admin" className="py-2">
            <Image src={logoReversed} alt="nth prints" loading="eager" className="w-32" />
          </Link>
          <nav
            className="order-last -mx-3 flex w-full overflow-x-auto text-sm font-semibold sm:order-none sm:w-auto"
            aria-label="Back office"
          >
            {[
              ["/admin", "Today"],
              ["/admin/orders", "Orders"],
              ["/admin/products", "Products"],
              ["/admin/filaments", "Filaments"],
              ...(isMaster
                ? [
                    ["/admin/settings", "Settings"],
                    ["/admin/team", "Team"],
                  ]
                : []),
            ].map(([href, label]) => (
              <Link key={href} href={href} className="rounded-full px-3 py-3 hover:underline">
                {label}
              </Link>
            ))}
          </nav>
          <form action={logout} className="ml-auto">
            <button className="py-3 text-sm underline">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-20 pt-8">{children}</main>
    </>
  );
}
