'use client';

/**
 * Device-bound Biometric Authentication (Fingerprint / Face Lock / Windows Hello)
 * using WebAuthn Platform Authenticator + Web Crypto AES-GCM encryption.
 *
 * Works on HTTPS (production) and localhost. Active login sessions remain in
 * sessionStorage so closing the app/tab requires unlocking again with 1 tap.
 */

const BIOMETRIC_VAULT_KEY = 'dokan_biometric_vault_v1';
const BIOMETRIC_MODE_KEY = 'dokan_biometric_mode_v1';

export type BiometricMode = 'fingerprint' | 'face';

export interface BiometricProfileInfo {
  identifier: string;
  label?: string;
  createdAt: number;
}

export function getBiometricMode(): BiometricMode {
  if (typeof window === 'undefined') return 'fingerprint';
  try {
    const saved = localStorage.getItem(BIOMETRIC_MODE_KEY);
    return saved === 'face' ? 'face' : 'fingerprint';
  } catch {
    return 'fingerprint';
  }
}

export function setBiometricMode(mode: BiometricMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BIOMETRIC_MODE_KEY, mode);
  } catch {}
}

interface StoredBiometricVault {
  credentialId: string; // base64url
  identifier: string;
  label?: string;
  iv: string; // base64url
  salt: string; // base64url
  ciphertext: string; // base64url
  createdAt: number;
}

function bufferToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveVaultKey(credentialId: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(`dokan-bio::${credentialId}::${window.location.host}`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function isBiometricSupported(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!window.isSecureContext) return false;
  if (!window.PublicKeyCredential || !navigator.credentials || !window.crypto?.subtle) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getBiometricProfileInfo(): BiometricProfileInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(BIOMETRIC_VAULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredBiometricVault;
    if (!parsed?.credentialId || !parsed?.identifier || !parsed?.ciphertext) return null;
    return {
      identifier: parsed.identifier,
      label: parsed.label,
      createdAt: parsed.createdAt || Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearBiometricProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(BIOMETRIC_VAULT_KEY);
  } catch {}
}

export async function registerBiometricLogin(
  identifier: string,
  password: string,
  label?: string
): Promise<boolean> {
  const supported = await isBiometricSupported();
  if (!supported) {
    throw new Error('এই ডিভাইস বা ব্রাউজারে ফিঙ্গারপ্রিন্ট / ফেস লক সাপোর্ট করে না।');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const userId = new Uint8Array(16);
  crypto.getRandomValues(userId);

  const rpId = window.location.hostname;

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'মেসার্স দেলোয়ার এন্ড ব্রাদার্স ERP',
        ...(rpId && rpId !== '' ? { id: rpId } : {}),
      },
      user: {
        id: userId,
        name: identifier,
        displayName: label || identifier,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' }, // ES256
        { alg: -257, type: 'public-key' }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'discouraged',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('ফিঙ্গারপ্রিন্ট / ফেস লক সেটআপ বাতিল করা হয়েছে।');
  }

  const credentialId = bufferToBase64Url(credential.rawId);
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const key = await deriveVaultKey(credentialId, salt);
  const payload = JSON.stringify({ identifier, password });
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(payload)
  );

  const vault: StoredBiometricVault = {
    credentialId,
    identifier,
    label: label || identifier,
    iv: bufferToBase64Url(iv),
    salt: bufferToBase64Url(salt),
    ciphertext: bufferToBase64Url(encrypted),
    createdAt: Date.now(),
  };

  localStorage.setItem(BIOMETRIC_VAULT_KEY, JSON.stringify(vault));
  return true;
}

export async function authenticateWithBiometric(): Promise<{
  identifier: string;
  password: string;
}> {
  const supported = await isBiometricSupported();
  if (!supported) {
    throw new Error('এই ডিভাইস বা ব্রাউজারে ফিঙ্গারপ্রিন্ট / ফেস লক সাপোর্ট করে না।');
  }

  const raw = localStorage.getItem(BIOMETRIC_VAULT_KEY);
  if (!raw) {
    throw new Error('কোনো ফিঙ্গারপ্রিন্ট / ফেস লক সেটআপ করা নেই। আগে পাসওয়ার্ড দিয়ে লগইন করে চালু করুন।');
  }

  const vault = JSON.parse(raw) as StoredBiometricVault;
  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const credIdBytes = base64UrlToBuffer(vault.credentialId);
  const rpId = window.location.hostname;

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge,
      ...(rpId && rpId !== '' ? { rpId } : {}),
      allowCredentials: [
        {
          id: credIdBytes.buffer as ArrayBuffer,
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('বায়োমেট্রিক যাচাইকরণ সম্পন্ন হয়নি।');
  }

  const salt = base64UrlToBuffer(vault.salt);
  const iv = base64UrlToBuffer(vault.iv);
  const ciphertext = base64UrlToBuffer(vault.ciphertext);
  const key = await deriveVaultKey(vault.credentialId, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    ciphertext.buffer as ArrayBuffer
  );

  const parsed = JSON.parse(new TextDecoder().decode(decrypted)) as {
    identifier: string;
    password: string;
  };

  if (!parsed?.identifier || !parsed?.password) {
    throw new Error('সংরক্ষিত লগইন তথ্য পাওয়া যায়নি। পাসওয়ার্ড দিয়ে পুনরায় লগইন করুন।');
  }

  return parsed;
}
