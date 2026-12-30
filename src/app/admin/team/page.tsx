/**
 * team page of the back office
 */

import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { requireMaster, usesSupabase } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addManager, resetManagerPassword, setManagerAccess } from "./actions";

export const metadata: Metadata = { title: "Team" };

type Manager = { user_id: string; email: string; name: string; active: boolean };

/**
 * password is shown while typing so the master can copy it for the manager
 */
const PasswordField = () => (
  <label className="label">
    Temporary password <span className="hint">10 characters or more</span>
    <input
      name="password"
      required
      minLength={10}
      maxLength={72}
      autoComplete="off"
      className="field mt-1.5 font-normal"
    />
  </label>
);

/**
 * adds managers, changes their password and turns their access on or off
 */
export default async function TeamPage() {
  await requireMaster();
  const managers = await sql<
    Manager[]
  >`select user_id, email, name, active from managers order by active desc, name`;
  return (
    <div className="max-w-4xl">
      <h1 className="mb-2 text-3xl">Team</h1>
      <p className="mb-6 text-muted">
        Managers handle requests, orders, quotes, payments and products. They can see the filaments,
        but only you can edit them. Settings, refunds and prices below the minimum also stay with
        you.
      </p>
      <section className="card mb-6">
        <h2 className="mb-4 text-lg">Add a manager</h2>
        {usesSupabase() ? (
          <ActionForm action={addManager} submit="Add manager" reset>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="label">
                Name
                <input name="name" required className="field mt-1.5 font-normal" />
              </label>
              <label className="label">
                Email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="off"
                  className="field mt-1.5 font-normal"
                />
              </label>
              <PasswordField />
            </div>
          </ActionForm>
        ) : (
          <p>Manager logins need Supabase. Connect it first.</p>
        )}
      </section>
      <h2 className="mb-3 text-lg">
        Managers <span className="spec">{managers.length}</span>
      </h2>
      {!managers.length && <p className="card">No managers yet.</p>}
      <ul className="space-y-2">
        {managers.map((manager) => (
          <li key={manager.user_id}>
            <details className="card !p-4">
              <summary className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold">{manager.name}</span>
                <span className="min-w-0 flex-1 break-all text-muted">{manager.email}</span>
                <span
                  className={`tag ${manager.active ? "bg-mint text-mint-ink" : "border-2 border-graphite/40"}`}
                >
                  {manager.active ? "Can sign in" : "Access off"}
                </span>
              </summary>
              <div className="mt-5 grid items-start gap-6 sm:grid-cols-2">
                <ActionForm action={resetManagerPassword} submit="Change password" reset>
                  <input type="hidden" name="user_id" value={manager.user_id} />
                  <PasswordField />
                </ActionForm>
                <ActionForm
                  action={setManagerAccess}
                  submit={manager.active ? "Turn off access" : "Turn on access"}
                  quiet
                  confirm={
                    manager.active ? `Stop ${manager.name} from using the back office?` : undefined
                  }
                >
                  <input type="hidden" name="user_id" value={manager.user_id} />
                  <input type="hidden" name="active" value={String(!manager.active)} />
                  <p className="text-sm">
                    {manager.active
                      ? "Turning off access works right away. You can turn it on again."
                      : "This manager cannot open the back office now."}
                  </p>
                </ActionForm>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
