/**
 * reusable form with saving, error and success states
 */

"use client";
import { useRef, useState, useTransition } from "react";

/**
 * message returned by a server action
 */
export type ActionResult = { error?: string; ok?: string } | undefined;

/**
 * form wrapper for server actions
 * keeps the typed values when there is an error
 * reset clears the form after saving
 * confirm asks the partner before sending
 */
export function ActionForm({
  action,
  submit,
  children,
  className = "",
  reset = false,
  quiet = false,
  confirm,
  disabled,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  submit: string;
  children?: React.ReactNode;
  className?: string;
  reset?: boolean;
  quiet?: boolean;
  confirm?: string;
  disabled?: boolean;
}) {
  const [result, setResult] = useState<ActionResult>();
  const [isSaving, startSaving] = useTransition();
  const formReference = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={formReference}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const formData = new FormData(event.currentTarget);
        startSaving(async () => {
          const actionResult = await action(formData);
          setResult(actionResult);
          if (reset && actionResult?.ok) formReference.current?.reset();
        });
      }}
    >
      {children}
      {result?.error && (
        <p role="alert" className="error mt-3">
          {result.error}
        </p>
      )}
      <div className="mt-4 flex items-center gap-3">
        <button className={quiet ? "btn-quiet" : "btn"} disabled={isSaving || disabled}>
          {isSaving ? "Saving…" : submit}
        </button>
        {result?.ok && !isSaving && (
          <span role="status" className="tag bg-mint text-mint-ink">
            {result.ok}
          </span>
        )}
      </div>
    </form>
  );
}
