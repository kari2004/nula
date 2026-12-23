import { describe, expect, it } from 'vitest'
import { createPinConfig, isValidPinFormat, verifyPin } from '../pin'

describe('local PIN hashing', () => {
  it('validates 4-digit format strictly', () => {
    expect(isValidPinFormat('1234')).toBe(true)
    expect(isValidPinFormat('0000')).toBe(true)
    expect(isValidPinFormat('123')).toBe(false)
    expect(isValidPinFormat('12345')).toBe(false)
    expect(isValidPinFormat('12ab')).toBe(false)
  })

  it('creates uniquely salted SHA-256 hashes and verifies matching PINs', async () => {
    const a = await createPinConfig('2468')
    const b = await createPinConfig('2468')
    expect(a.saltHex).not.toBe(b.saltHex)
    expect(a.hashHex).not.toBe(b.hashHex)
    expect(a.hashHex).toHaveLength(64)

    expect(await verifyPin('2468', a)).toBe(true)
    expect(await verifyPin('2468', b)).toBe(true)
    expect(await verifyPin('1357', a)).toBe(false)
    expect(await verifyPin('24', a)).toBe(false)
  })

  it('rejects invalid PIN format on creation', async () => {
    await expect(createPinConfig('abcd')).rejects.toThrow(/4 digits/i)
  })
})
