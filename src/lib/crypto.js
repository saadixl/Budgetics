// Every record is encrypted in the browser with AES-GCM before it is written. The AES key is derived
// from the user's uid (PBKDF2-SHA-256, the same scheme Tradeviser Lite uses for API keys), so the same
// account decrypts it on any device and the database only holds { iv, data }.
//
// What this protects: amounts, names and notes are unreadable to anyone browsing the Firebase console,
// an export or a backup. What it doesn't: the uid isn't a secret, so someone who has the raw data and
// knows this scheme can rebuild the key. Privacy still rests on the database rules (owner-only access).
//
// Plain ES module with no browser-only APIs beyond Web Crypto, so the migration script and
// Citadel's Java port can use the exact same parameters.

export const SALT = "budgetics:data:v1";
export const ITERATIONS = 150000;

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const keyCache = new Map();
export function deriveKey(uid) {
  if (!keyCache.has(uid)) {
    keyCache.set(
      uid,
      (async () => {
        const base = await crypto.subtle.importKey("raw", enc.encode(uid), "PBKDF2", false, ["deriveKey"]);
        return crypto.subtle.deriveKey(
          { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(SALT), iterations: ITERATIONS },
          base,
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt", "decrypt"],
        );
      })(),
    );
  }
  return keyCache.get(uid);
}

export const isEncrypted = (v) => !!v && typeof v === "object" && typeof v.iv === "string" && typeof v.data === "string";

export async function encryptJSON(uid, value) {
  const key = await deriveKey(uid);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(value)));
  return { iv: toB64(iv), data: toB64(data) };
}

// Returns the decrypted value; plaintext (pre-encryption) records pass through unchanged.
export async function decryptJSON(uid, record) {
  if (!isEncrypted(record)) return record;
  const key = await deriveKey(uid);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(record.iv) }, key, fromB64(record.data));
  return JSON.parse(dec.decode(plain));
}
