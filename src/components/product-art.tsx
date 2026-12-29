/**
 * product picture used in the catalog and the back office
 */

import type { Product } from "@/lib/cache";

// one layer is a list of [start, width] pairs in percent
type Layer = [number, number][];
/**
 * layers placed in the middle, one width per layer
 */
const centered = (...widths: number[]): Layer[] => widths.map((width) => [[50 - width / 2, width]]);
/**
 * layer with only its left and right edges, used for frames
 */
const outline = (outerWidth: number, thickness: number): Layer => [
  [50 - outerWidth / 2, thickness],
  [50 + outerWidth / 2 - thickness, thickness],
];
/**
 * drawing for each product slug, from top to bottom
 */
const SHAPES: Record<string, Layer[]> = {
  "clover-keychain": [
    [
      [24, 20],
      [56, 20],
    ],
    [
      [18, 30],
      [52, 30],
    ],
    [[20, 60]],
    [[32, 36]],
    [[20, 60]],
    [
      [18, 30],
      [52, 30],
    ],
    [
      [24, 20],
      [56, 20],
    ],
    [[48, 5]],
    [[50, 6]],
  ],
  "name-keychain": [
    [[14, 8]],
    [
      [10, 5],
      [20, 5],
    ],
    [[14, 72]],
    [[10, 80]],
    [[10, 80]],
    [[14, 72]],
  ],
  clicker: centered(30, 44, 30, 60, 68, 72, 72, 68),
  holder: [
    [
      [22, 22],
      [56, 22],
    ],
    [
      [16, 32],
      [52, 32],
    ],
    [[16, 68]],
    [[20, 60]],
    [[28, 44]],
    [[36, 28]],
    [[44, 12]],
  ],
  "spotify-frame": [
    [[18, 64]],
    outline(64, 8),
    outline(64, 8),
    outline(64, 8),
    outline(64, 8),
    [[18, 64]],
    [
      [24, 8],
      [36, 28],
      [68, 8],
    ],
    [[18, 64]],
  ],
  "photo-frame": [
    [[30, 40]],
    outline(40, 6),
    outline(40, 6),
    [[30, 40]],
    outline(40, 6),
    outline(40, 6),
    [[30, 40]],
    outline(40, 6),
    [[30, 40]],
  ],
  "spotify-keychain": [
    [[12, 6]],
    [[12, 76]],
    [
      [12, 14],
      [32, 5],
      [41, 5],
      [50, 5],
      [59, 5],
      [68, 5],
      [77, 11],
    ],
    [[12, 76]],
  ],
  keycap: centered(40, 44, 50, 56, 62, 68, 72),
  "laptop-stand": [
    [[66, 12]],
    [[56, 20]],
    [[46, 28]],
    [[36, 38]],
    [
      [26, 14],
      [60, 14],
    ],
    [
      [16, 14],
      [60, 14],
    ],
    [[14, 70]],
  ],
  "tissue-box": [
    [[40, 20]],
    [[36, 28]],
    [
      [14, 24],
      [62, 24],
    ],
    [[14, 72]],
    [[14, 72]],
    [[14, 72]],
    [[14, 72]],
    [[14, 72]],
  ],
  nametag: [
    [[46, 8]],
    [[14, 72]],
    [
      [14, 10],
      [32, 36],
      [76, 10],
    ],
    [
      [14, 10],
      [38, 24],
      [76, 10],
    ],
    [[14, 72]],
  ],
};
/**
 * background and bar colours for each product family
 */
const COLOURS = {
  cute: ["bg-blush", "bg-blush-ink"],
  frames: ["bg-cream border-2 border-graphite", "bg-graphite"],
  desk: ["bg-graphite", "bg-cream"],
  custom: ["bg-cream", "bg-graphite"],
} as const;

/**
 * shows the photo, or a layer line drawing when there is none
 */
export function ProductArt({
  product: product,
}: {
  product: Pick<Product, "slug" | "family" | "photo" | "name">;
}) {
  if (product.photo)
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={`/files/${product.photo}`}
        alt={product.name}
        loading="lazy"
        className="aspect-square w-full rounded-card bg-deep object-cover"
      />
    );
  const [backgroundColour, barColour] = COLOURS[product.family];
  return (
    <div
      aria-hidden
      className={`flex aspect-square w-full flex-col justify-center gap-[3%] rounded-card p-[8%] ${backgroundColour}`}
    >
      {(SHAPES[product.slug] ?? centered(24, 40, 56, 64, 64, 64)).map((layer, layerIndex) => (
        <div key={layerIndex} className="relative h-[6%]">
          {layer.map(([start, width], barIndex) => (
            <span
              key={barIndex}
              className={`absolute inset-y-0 rounded-full ${barColour}`}
              style={{ left: `${start}%`, width: `${width}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
