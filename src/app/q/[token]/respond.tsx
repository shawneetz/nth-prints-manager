/**
 * approve and ask for changes buttons
 */

"use client";
import { useState, useTransition } from "react";
import { clientApprove, clientRequestChanges } from "./actions";

/**
 * switches between the two buttons and the changes message box
 */
export function Respond({ token, quoteId }: { token: string; quoteId: number }) {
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
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            className="btn-order"
            disabled={isSending}
            onClick={() => runAction(() => clientApprove(token, quoteId))}
          >
            {isSending ? "Approving…" : "Approve quote"}
          </button>
          <button className="btn-quiet" disabled={isSending} onClick={() => setAsking(true)}>
            Ask for changes
          </button>
        </div>
      )}
    </div>
  );
}
