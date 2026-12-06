import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * AES-256-GCM encryption for users' own API keys. The 32-byte key is derived
 * from API_KEY_ENCRYPTION_SECRET with SHA-256. Format: "v1:<iv>:<tag>:<data>" (base64).
 */

function keyFrom(secret: string): Buffer {
  if (secret.length < 16) throw new Error("API_KEY_ENCRYPTION_SECRET must be at least 16 characters");
  return createHash("sha256").update(secret, "utf8").digest();
}

export function encryptSecret(plaintext: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

/** Returns null if the value was tampered with or the secret changed. */
export function decryptSecret(boxed: string, secret: string): string | null {
  const [version, iv, tag, data] = boxed.split(":");
  if (version !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Last 4 characters, to show which key is saved without revealing it. */
export function keyHint(apiKey: string): string {
  return apiKey.trim().slice(-4);
}
