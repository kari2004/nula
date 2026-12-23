import type { PinConfig } from '../types/nula'

const PIN_RE = /^\d{4}$/

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

export function isValidPinFormat(pin: string): boolean {
  return PIN_RE.test(pin)
}

async function digestPinWithSalt(pin: string, saltHex: string): Promise<string> {
  const payload = new TextEncoder().encode(`nula-vault-pin:${saltHex}:${pin}`)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', payload)
  return bytesToHex(new Uint8Array(digest))
}

export async function createPinConfig(pin: string): Promise<PinConfig> {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN must be exactly 4 digits.')
  }
  const saltBytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(saltBytes)
  const saltHex = bytesToHex(saltBytes)
  const hashHex = await digestPinWithSalt(pin, saltHex)
  return {
    hashHex,
    saltHex,
    updatedAt: new Date().toISOString(),
  }
}

export async function verifyPin(pin: string, config: PinConfig): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false
  if (!config.hashHex || !config.saltHex) return false
  const candidate = await digestPinWithSalt(pin, config.saltHex)
  return timingSafeEqualHex(candidate, config.hashHex)
}
