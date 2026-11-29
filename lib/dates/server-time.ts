import "server-only";
import { connection } from "next/server";

/** Current server time in ms. Marks the render as per-request so the value isn't prerendered. */
export async function serverNow(): Promise<number> {
  await connection();
  return Date.now();
}
