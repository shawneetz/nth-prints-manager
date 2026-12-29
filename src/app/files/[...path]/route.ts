/**
 * serves files from private storage
 */

import { requirePartner } from "@/lib/auth";
import { getExtension, loadFile, PHOTO_TYPES } from "@/lib/storage";

/**
 * photos are public
 * client files need a partner login and always download
 */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  const isPhoto = path.startsWith("photos/") && PHOTO_TYPES.includes(getExtension(path));
  if (!isPhoto) await requirePartner();
  const content = await loadFile(path);
  if (!content) return new Response("Not found", { status: 404 });
  const fileExtension = getExtension(path);
  return new Response(content, {
    headers: isPhoto
      ? {
          "Content-Type": `image/${fileExtension === "jpg" ? "jpeg" : fileExtension}`,
          "Cache-Control": "public, max-age=31536000, immutable",
        }
      : {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": "attachment",
          "Cache-Control": "private, no-store",
        },
  });
}
