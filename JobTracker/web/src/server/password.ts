import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) reject(error);
      else resolve(key as Buffer);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function verifyPassword(password: string, encoded: string | null): Promise<boolean> {
  if (!encoded) {
    await derive(password, Buffer.alloc(16));
    return false;
  }
  const [algorithm, saltValue, hashValue, extra] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltValue || !hashValue || extra !== undefined) {
    await derive(password, Buffer.alloc(16));
    return false;
  }
  const salt = Buffer.from(saltValue, "base64url");
  const expected = Buffer.from(hashValue, "base64url");
  if (salt.length !== 16 || expected.length !== KEY_LENGTH) {
    await derive(password, Buffer.alloc(16));
    return false;
  }
  const actual = await derive(password, salt);
  return timingSafeEqual(actual, expected);
}
