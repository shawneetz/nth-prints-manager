/**
 * copy box for the private client link
 */

"use client";
import { useState } from "react";

/**
 * shows the private client link with copy and preview buttons
 */
export function CopyLink({ url }: { url: string }) {
  const [isCopied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        readOnly
        value={url}
        aria-label="Private client link"
        className="field min-w-0 flex-1 basis-60 !text-sm"
        onFocus={(event) => event.target.select()}
      />
      <button
        type="button"
        className="btn"
        onClick={() =>
          navigator.clipboard.writeText(url).then(
            () => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            },
            () => {},
          )
        }
      >
        {isCopied ? "Copied" : "Copy link"}
      </button>
      <a className="btn-quiet" href={url} target="_blank" rel="noreferrer">
        Preview
      </a>
    </div>
  );
}
