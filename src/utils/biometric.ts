const BIOMETRIC_STORAGE_KEY = 'kelolakeu_biometric_v1';

export interface SavedBiometricMeta {
  credentialId: string;
  uid: string;
  email: string;
  displayName: string;
  enabledAt: number;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLen);
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getSavedBiometric(expectedUid?: string): SavedBiometricMeta | null {
  try {
    const raw = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedBiometricMeta;
    if (!parsed || !parsed.credentialId || !parsed.uid) return null;
    if (expectedUid && parsed.uid !== expectedUid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedBiometric(): void {
  try {
    localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function mapBiometricError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') {
      return 'Verifikasi sidik jari dibatalkan atau waktu habis. Coba sentuh sensor lagi.';
    }
    if (error.name === 'SecurityError') {
      return 'Sidik jari dibatasi di halaman pratinjau/iframe. Fitur ini aktif penuh saat dibuka langsung di HTTPS (misal domain Vercel atau PWA HP).';
    }
    if (error.name === 'NotSupportedError' || error.name === 'InvalidStateError') {
      return 'Perangkat atau browser ini belum mendukung autentikasi sidik jari / Face ID.';
    }
  }
  return 'Gagal memverifikasi sidik jari pada perangkat ini.';
}

export async function registerBiometricForUser(user: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<SavedBiometricMeta> {
  if (typeof window === 'undefined' || !navigator.credentials || !window.PublicKeyCredential) {
    throw new Error('Browser ini belum mendukung login sidik jari / WebAuthn.');
  }

  const available = await isPlatformBiometricAvailable();
  if (!available) {
    throw new Error(
      'Sensor sidik jari / Face ID / Windows Hello tidak terdeteksi. Pastikan kunci layar perangkat sudah aktif.'
    );
  }

  const challenge = new Uint8Array(new ArrayBuffer(32));
  crypto.getRandomValues(challenge);
  const userIdBytes = new TextEncoder().encode(user.uid).slice(0, 64);

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'KelolaKeu',
          id: window.location.hostname,
        },
        user: {
          id: userIdBytes,
          name: user.email || user.uid,
          displayName: user.displayName || user.email || 'Pengguna KelolaKeu',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new Error('Pendaftaran sidik jari dibatalkan.');
    }

    const meta: SavedBiometricMeta = {
      credentialId: bytesToBase64Url(new Uint8Array(credential.rawId)),
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      enabledAt: Date.now(),
    };
    localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(meta));
    return meta;
  } catch (err) {
    if (err instanceof Error && !(err instanceof DOMException)) {
      throw err;
    }
    throw new Error(mapBiometricError(err));
  }
}

export async function verifyBiometric(saved: SavedBiometricMeta): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.credentials || !window.PublicKeyCredential) {
    throw new Error('Browser ini belum mendukung verifikasi sidik jari.');
  }

  const challenge = new Uint8Array(new ArrayBuffer(32));
  crypto.getRandomValues(challenge);

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToBytes(saved.credentialId),
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch (err) {
    throw new Error(mapBiometricError(err));
  }
}
