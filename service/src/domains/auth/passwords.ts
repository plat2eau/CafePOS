import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const keyLength = 64

export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const salt = randomBytes(16).toString('base64url')
  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer

  return {
    hash: derivedKey.toString('base64url'),
    salt
  }
}

export async function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): Promise<boolean> {
  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer
  const expectedKey = Buffer.from(expectedHash, 'base64url')

  if (derivedKey.length !== expectedKey.length) {
    return false
  }

  return timingSafeEqual(derivedKey, expectedKey)
}
