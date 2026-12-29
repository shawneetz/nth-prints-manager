/**
 * shared parts of the public pages
 */

import Link from "next/link";

/**
 * logo and quote button at the top of public pages
 */
export function SiteHeader({ showQuoteButton = true }: { showQuoteButton?: boolean }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <Link href="/" className="font-display text-xl font-bold tracking-tight">
        nth prints
      </Link>
      {showQuoteButton && (
        <Link href="/quote" className="btn-order">
          Get a quote
        </Link>
      )}
    </header>
  );
}

/**
 * stacked bars from the brand kit
 * widths are in percent, from top to bottom
 */
export function LayerLines({
  widths,
  bar = "bg-cream",
  className = "",
}: {
  widths: number[];
  bar?: string;
  className?: string;
}) {
  return (
    <div aria-hidden className={`flex flex-col gap-2 ${className}`}>
      {widths.map((width, layerIndex) => (
        <span
          key={layerIndex}
          className={`layer h-2 rounded-full ${bar}`}
          style={{ width: `${width}%`, animationDelay: `${(widths.length - layerIndex) * 45}ms` }}
        />
      ))}
    </div>
  );
}
