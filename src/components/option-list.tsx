/**
 * customization lines of a quote item
 * used on the client page and in the back office
 */

import { Fragment } from "react";
import type { ItemOption } from "@/lib/pricing";

/**
 * marks what is different from the previous quote
 */
export const ChangeTag = ({ children }: { children: string }) => (
  <>
    {" "}
    <span className="tag bg-mint !py-0.5 text-mint-ink">{children}</span>
  </>
);

/**
 * shows nothing when the item has no customization
 */
export function OptionList({
  options = [],
  changedOptions = [],
}: {
  options?: ItemOption[];
  changedOptions?: ItemOption[];
}) {
  if (!options.length) return null;
  return (
    <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-x-4 gap-y-1.5 text-sm">
      {options.map((option, optionIndex) => (
        <Fragment key={optionIndex}>
          <dt className="break-words text-muted">{option.label}</dt>
          <dd className="min-w-0 break-words font-medium">
            {option.value}
            {changedOptions.includes(option) && <ChangeTag>changed</ChangeTag>}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}
