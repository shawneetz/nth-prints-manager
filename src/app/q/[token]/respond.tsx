/**
 * approve and ask for changes buttons
 */

"use client";
import { useState, useTransition } from "react";
import { formatPeso } from "@/lib/format";
import { clientApprove, clientRequestChanges } from "./actions";

/**
 * moves the focus to the question so screen readers read it
 */
const focusOnShow = (element: HTMLElement | null) => element?.focus();

/**
 * switches between the two buttons, the approve question and the changes message box
 * amountToStart is what is left of the down payment
 */
export function Respond({
  token,
  quoteId,
  amount,
  amountToStart,
}: {
  token: string;
  quoteId: number;
  amount: number;
  amountToStart: number;
}) {
  const [isConfirming, setConfirming] = useState(false);
  const [isAskingForChanges, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSending, startSending] = useTransition();
  // runs an action and shows its error if there is one
  const runAction = (action: () => Promise<{ error?: string }>) =>
    startSending(async () =>
      setError(
        (await action().catch(() => ({ error: "No connection. Please try again." }))).error ?? "",
      ),
    );
  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {isAskingForChanges ? (
        <>
          <label className="label" htmlFor="message">
            What should we change?
          </label>
          <textarea
            id="message"
            autoFocus
            rows={3}
            className="field"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            <button
              className="btn"
              disabled={isSending}
              onClick={() => runAction(() => clientRequestChanges(token, quoteId, message))}
            >
              Send changes
            </button>
            <button
              className="btn-quiet"
              disabled={isSending}
              onClick={() => {
                setAsking(false);
                setError("");
              }}
            >
              Back
            </button>
          </div>
        </>
      ) : isConfirming ? (
        <div className="card" role="group" aria-labelledby="confirm">
          <p id="confirm" ref={focusOnShow} tabIndex={-1} className="outline-none">
            <strong className="block text-lg">Approve {formatPeso(amount)}?</strong>
            {amountToStart > 0
              ? `You will pay ${formatPeso(amountToStart)} to start.`
              : "No down payment is needed now."}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              className="btn-order"
              disabled={isSending}
              onClick={() => runAction(() => clientApprove(token, quoteId))}
            >
              {isSending ? "Approving…" : "Yes, approve"}
            </button>
            <button
              className="btn-quiet"
              disabled={isSending}
              onClick={() => {
                setConfirming(false);
                setError("");
              }}
            >
              Back
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button className="btn-order" onClick={() => setConfirming(true)}>
            Approve quote
          </button>
          <button className="btn-quiet" onClick={() => setAsking(true)}>
            Ask for changes
          </button>
        </div>
      )}
    </div>
  );
}
