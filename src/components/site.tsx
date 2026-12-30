/**
 * shared parts of the public pages
 */

import Image from "next/image";
import Link from "next/link";
import logo from "@/images/logo.svg";
import { FACEBOOK_URL, INSTAGRAM_URL, MESSENGER_URL } from "@/lib/contact";

/**
 * logo and quote button at the top of public pages
 */
export function SiteHeader({ showQuoteButton = true }: { showQuoteButton?: boolean }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <Link href="/">
        <Image src={logo} alt="nth prints" loading="eager" className="w-40" />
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
 * opens a chat with the page in a new tab
 */
export function MessageLink({
  children,
  className = "font-semibold underline",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a href={MESSENGER_URL} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}

/**
 * contact links at the end of public pages
 * stays at the bottom of the screen when the page is short
 */
export function SiteFooter() {
  const footerLinks = [
    ["Messenger", MESSENGER_URL],
    ["Facebook", FACEBOOK_URL],
    ["Instagram", INSTAGRAM_URL],
  ];
  return (
    <footer className="sticky top-full bg-graphite text-cream">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 py-6">
        <p>Questions? Message us.</p>
        <ul className="flex flex-wrap gap-x-6">
          {footerLinks.map(([label, url]) => (
            <li key={label}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center font-semibold underline focus-visible:outline-cream"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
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
