import { AuthSession } from '../types/inspection';
import {
  registerFirebaseEmail,
  signInFirebaseEmail,
  signOutUser,
} from '../firebase';

const LOCAL_ACCOUNTS_KEY = 'nfl_qc_local_accounts_v1';
const REMEMBERED_USER_ID_KEY = 'nfl_qc_remembered_user_id_v1';
const ACTIVE_SESSION_KEY = 'nfl_qc_active_session_v1';

export interface ValidationResult {
  valid: boolean;
  errorEn?: string;
  errorBn?: string;
}

interface StoredLocalAccount {
  userId: string;
  displayName: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

/**
 * Validates Northern Fashions Ltd. numeric Employee / User ID (e.g. 1006260).
 * Accepts 5 to 12 digits (no letters or spaces).
 */
export function validateUserId(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      errorEn: 'Please enter your numeric User ID (e.g. 1006260).',
      errorBn: 'আপনার ডিজিট ইউজার আইডি লিখুন (যেমন: 1006260)।',
    };
  }
  if (!/^\d{5,12}$/.test(trimmed)) {
    return {
      valid: false,
      errorEn: 'User ID must be 5–12 digits only (example: 1006260).',
      errorBn: 'ইউজার আইডি শুধুমাত্র ৫–১২ সংখ্যার ডিজিট হতে হবে (যেমন: 1006260)।',
    };
  }
  return { valid: true };
}

/**
 * Validates Password policy:
 * Minimum 6 characters containing at least:
 *  - 1 letter (A-Z / a-z)
 *  - 1 digit (0-9)
 *  - 1 special character (!@#$%^&*...)
 */
export function validatePassword(raw: string): ValidationResult {
  if (!raw || raw.length < 6) {
    return {
      valid: false,
      errorEn: 'Password must be at least 6 characters (Letter + Number + Special character).',
      errorBn: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে (অক্ষর + সংখ্যা + স্পেশাল চিহ্ন)।',
    };
  }
  const hasLetter = /[A-Za-z]/.test(raw);
  const hasDigit = /\d/.test(raw);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(raw);
  if (!hasLetter || !hasDigit || !hasSpecial) {
    return {
      valid: false,
      errorEn: 'Password must include a letter, a number, and a special character (e.g. @, #, $, !).',
      errorBn: 'পাসওয়ার্ডে অবশ্যই অক্ষর, সংখ্যা এবং স্পেশাল চিহ্ন (যেমন: @, #, $, !) থাকতে হবে।',
    };
  }
  return { valid: true };
}

export function toNflFirebaseEmail(userId: string): string {
  return `${userId.trim()}@nfl-inspection.local`;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function derivePasswordHash(
  password: string,
  saltHex: string
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

function loadLocalAccounts(): Record<string, StoredLocalAccount> {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalAccounts(accounts: Record<string, StoredLocalAccount>): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRememberedUserId(): string {
  try {
    return localStorage.getItem(REMEMBERED_USER_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function setRememberedUserId(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(REMEMBERED_USER_ID_KEY, userId.trim());
    } else {
      localStorage.removeItem(REMEMBERED_USER_ID_KEY);
    }
  } catch {
    // Ignore
  }
}

export function loadActiveSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && typeof parsed.userId === 'string' && parsed.mode) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: AuthSession | null): void {
  try {
    if (session) {
      sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  } catch {
    // Ignore
  }
}

function isFirebaseEmailProviderUnavailable(code: string): boolean {
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/configuration-not-found' ||
    code === 'auth/unauthorized-domain' ||
    code === 'auth/network-request-failed'
  );
}

export async function registerUserAccount(
  userIdRaw: string,
  password: string,
  displayNameRaw?: string
): Promise<{
  ok: boolean;
  session?: AuthSession;
  errorEn?: string;
  errorBn?: string;
}> {
  const idCheck = validateUserId(userIdRaw);
  if (!idCheck.valid) return { ok: false, errorEn: idCheck.errorEn, errorBn: idCheck.errorBn };

  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) return { ok: false, errorEn: pwCheck.errorEn, errorBn: pwCheck.errorBn };

  const userId = userIdRaw.trim();
  const displayName = displayNameRaw?.trim() || `QI ${userId}`;
  const email = toNflFirebaseEmail(userId);

  try {
    await registerFirebaseEmail(email, password, displayName);
    const session: AuthSession = {
      userId,
      displayName,
      mode: 'authenticated',
      provider: 'firebase',
      signedInAt: new Date().toISOString(),
    };
    saveActiveSession(session);
    return { ok: true, session };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    if (code === 'auth/email-already-in-use') {
      return {
        ok: false,
        errorEn: `User ID ${userId} is already registered. Please switch to Sign In.`,
        errorBn: `ইউজার আইডি ${userId} ইতিমধ্যে রেজিস্টার্ড আছে। অনুগ্রহ করে সাইন ইন করুন।`,
      };
    }

    if (!isFirebaseEmailProviderUnavailable(code)) {
      return {
        ok: false,
        errorEn: 'Could not register account. Please verify your User ID and password.',
        errorBn: 'অ্যাকাউন্ট তৈরি করা যায়নি। আপনার ইউজার আইডি ও পাসওয়ার্ড যাচাই করুন।',
      };
    }

    // Secure local PBKDF2-SHA256 fallback when Firebase Email/Password provider is not enabled yet
    const accounts = loadLocalAccounts();
    if (accounts[userId]) {
      return {
        ok: false,
        errorEn: `User ID ${userId} is already registered on this device. Please Sign In.`,
        errorBn: `ইউজার আইডি ${userId} ইতিমধ্যে রেজিস্টার্ড আছে। অনুগ্রহ করে সাইন ইন করুন।`,
      };
    }

    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    const saltHex = bytesToHex(salt);
    const hashHex = await derivePasswordHash(password, saltHex);

    accounts[userId] = {
      userId,
      displayName,
      saltHex,
      hashHex,
      createdAt: new Date().toISOString(),
    };
    saveLocalAccounts(accounts);

    const session: AuthSession = {
      userId,
      displayName,
      mode: 'authenticated',
      provider: 'local-pbkdf2',
      signedInAt: new Date().toISOString(),
    };
    saveActiveSession(session);
    return { ok: true, session };
  }
}

export async function signInUserAccount(
  userIdRaw: string,
  password: string
): Promise<{
  ok: boolean;
  session?: AuthSession;
  errorEn?: string;
  errorBn?: string;
}> {
  const idCheck = validateUserId(userIdRaw);
  if (!idCheck.valid) return { ok: false, errorEn: idCheck.errorEn, errorBn: idCheck.errorBn };

  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) return { ok: false, errorEn: pwCheck.errorEn, errorBn: pwCheck.errorBn };

  const userId = userIdRaw.trim();
  const email = toNflFirebaseEmail(userId);

  try {
    const fbUser = await signInFirebaseEmail(email, password);
    const session: AuthSession = {
      userId,
      displayName: fbUser.displayName || `QI ${userId}`,
      mode: 'authenticated',
      provider: 'firebase',
      signedInAt: new Date().toISOString(),
    };
    saveActiveSession(session);
    return { ok: true, session };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    // Check local PBKDF2 account store if Firebase provider is unavailable or account was created locally
    const accounts = loadLocalAccounts();
    const localAcc = accounts[userId];
    if (localAcc) {
      const candidateHash = await derivePasswordHash(password, localAcc.saltHex);
      if (candidateHash === localAcc.hashHex) {
        const session: AuthSession = {
          userId,
          displayName: localAcc.displayName,
          mode: 'authenticated',
          provider: 'local-pbkdf2',
          signedInAt: new Date().toISOString(),
        };
        saveActiveSession(session);
        return { ok: true, session };
      }
      return {
        ok: false,
        errorEn: 'Incorrect password for this User ID.',
        errorBn: 'এই ইউজার আইডি-র পাসওয়ার্ডটি সঠিক নয়।',
      };
    }

    if (
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      isFirebaseEmailProviderUnavailable(code)
    ) {
      return {
        ok: false,
        errorEn: `User ID ${userId} is not registered yet or password is incorrect. Use "Register (New Account)" first.`,
        errorBn: `ইউজার আইডি ${userId} এখনো রেজিস্টার করা হয়নি বা পাসওয়ার্ড ভুল। নতুন অ্যাকাউন্ট করতে "Register (New Account)" ব্যবহার করুন।`,
      };
    }

    return {
      ok: false,
      errorEn: 'Sign in failed. Please check your User ID and password.',
      errorBn: 'লগইন ব্যর্থ হয়েছে। ইউজার আইডি ও পাসওয়ার্ড যাচাই করুন।',
    };
  }
}

export async function signOutAccount(): Promise<void> {
  saveActiveSession(null);
  await signOutUser();
}
