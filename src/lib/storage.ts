/**
 * saves and loads product photos and client files
 */

import "server-only";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

// photos folder is shown on the site
// uploads folder is for partners only
const BUCKET = "nth-prints";
/**
 * returns null in trial mode, where files are saved in the .data folder
 */
const getStorageClient = () =>
  process.env.SUPABASE_URL
    ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY!, {
        auth: { persistSession: false },
      })
    : null;

export const PHOTO_TYPES = ["jpg", "jpeg", "png", "webp"];
export const UPLOAD_TYPES = [...PHOTO_TYPES, "stl", "3mf", "step", "stp", "obj", "pdf", "zip"];
/**
 * file type from the name, in lowercase
 */
export const getExtension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
/**
 * only accepts paths made by saveFile, blocks access to other files
 */
const VALID_PATH = /^(photos|uploads)\/[0-9a-f-]{36}\.[a-z0-9]{2,4}$/;

/**
 * saves a file under a random name and returns its path
 */
export async function saveFile(folder: "photos" | "uploads", file: File) {
  const path = `${folder}/${randomUUID()}.${getExtension(file.name)}`;
  const content = Buffer.from(await file.arrayBuffer());
  const supabase = getStorageClient();
  if (supabase) {
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, content, { contentType: "application/octet-stream" });
    if (error) throw new Error(`Upload failed: ${error.message}`);
  } else {
    const fullPath = join(process.cwd(), ".data", path);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, content);
  }
  return path;
}

/**
 * returns the file content, or null when it does not exist
 */
export async function loadFile(path: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!VALID_PATH.test(path)) return null;
  const supabase = getStorageClient();
  if (supabase) {
    const { data } = await supabase.storage.from(BUCKET).download(path);
    return data ? new Uint8Array(await data.arrayBuffer()) : null;
  }
  return readFile(join(process.cwd(), ".data", path)).then(
    (bytes) => new Uint8Array(bytes),
    () => null,
  );
}
