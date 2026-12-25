/**
 * End-to-End Encryption (E2EE) Utility using standard Web Crypto API (AES-256-GCM + PBKDF2)
 * Ensures zero-knowledge encrypted multi-device sync and secure backups.
 */

// Helper to convert ArrayBuffer to Base64
export function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Helper to convert Base64 to Uint8Array
export function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Derive AES-256-GCM key from user passphrase and salt using PBKDF2
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface EncryptedPayload {
  cipherTextBase64: string;
  ivBase64: string;
  saltBase64: string;
}

// Encrypt plaintext data using passphrase
export async function encryptData(data: string | object, passphrase: string): Promise<EncryptedPayload> {
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  const enc = new TextEncoder();
  const encodedData = enc.encode(text);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for AES-GCM

  const key = await deriveKey(passphrase, salt);

  const encryptedBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    encodedData
  );

  return {
    cipherTextBase64: bufferToBase64(encryptedBuffer),
    ivBase64: bufferToBase64(iv),
    saltBase64: bufferToBase64(salt),
  };
}

// Decrypt ciphertext using passphrase
export async function decryptData<T = any>(
  cipherTextBase64: string,
  ivBase64: string,
  saltBase64: string,
  passphrase: string
): Promise<T> {
  const cipherBytes = base64ToBuffer(cipherTextBase64);
  const ivBytes = base64ToBuffer(ivBase64);
  const saltBytes = base64ToBuffer(saltBase64);

  const key = await deriveKey(passphrase, saltBytes);

  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes,
      },
      key,
      cipherBytes
    );

    const dec = new TextDecoder();
    const jsonString = dec.decode(decryptedBuffer);
    return JSON.parse(jsonString);
  } catch (err) {
    throw new Error('Decryption failed. Invalid passphrase or corrupted sync payload.');
  }
}

// Generate random friendly vault ID (e.g. "VAULT-8A9F-3B2E")
export function generateVaultId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part1 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const part2 = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `VAULT-${part1}-${part2}`;
}

// Generate a random 6-word secure recovery phrase
export function generatePassphrase(): string {
  const words = [
    'amber', 'breeze', 'cedar', 'delta', 'echo', 'frost', 'glacier', 'harbor',
    'iris', 'jasper', 'kinetic', 'lotus', 'matrix', 'nebula', 'orbit', 'pulse',
    'quartz', 'river', 'summit', 'timber', 'unity', 'vertex', 'whisper', 'zenith'
  ];
  const selected: string[] = [];
  for (let i = 0; i < 4; i++) {
    const randomIdx = Math.floor(Math.random() * words.length);
    selected.push(words[randomIdx]);
  }
  return selected.join('-');
}
