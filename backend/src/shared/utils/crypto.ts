import crypto from "crypto";

import { PBKDF2_ITERATIONS, PBKDF2_KEYLEN } from "../constants/platformRates";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, "sha256");
  return `${salt}$${derived.toString("hex")}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const separatorIdx = storedHash.indexOf("$");
  if (separatorIdx <= 0) {
    return false;
  }
  const salt = storedHash.slice(0, separatorIdx);
  const expectedHex = storedHash.slice(separatorIdx + 1);
  if (!salt || !expectedHex) {
    return false;
  }
  const derived = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, "sha256");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function generateShortHex(bytes: number = 3): string {
  return crypto.randomBytes(bytes).toString("hex");
}

