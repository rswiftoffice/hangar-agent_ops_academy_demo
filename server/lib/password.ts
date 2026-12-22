// Salted scrypt hashes (IM8 as-6): a random 16-byte salt per account.
import { randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';

const SALT_BYTES = 16;
const KEY_BYTES = 64;
const ONE_OFF_GROUPS = 4;
const ONE_OFF_GROUP_CHARS = 4;
// No look-alike characters (0/O, 1/l/I) so the admin can read it out.
const ONE_OFF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_BYTES, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt);
  return { hash: key.toString('hex'), salt: salt.toString('hex') };
}

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  const key = await derive(password, Buffer.from(salt, 'hex'));
  const expected = Buffer.from(hash, 'hex');
  return expected.length === key.length && timingSafeEqual(key, expected);
}

// Stand-in for an unknown user name, made from random bytes at start-up, so the
// sign-in takes the same time whether or not the account exists.
const standIn = hashPassword(randomBytes(32).toString('hex'));

export async function spendVerificationTime(password: string): Promise<void> {
  const { hash, salt } = await standIn;
  await verifyPassword(password, hash, salt);
}

/** A random one-off password such as `Hk7p-Qm3x-Zt9c-Wd4n`: 19 characters with a dash, so it meets the password rule. */
export function generateOneOffPassword(): string {
  const groups: string[] = [];
  for (let g = 0; g < ONE_OFF_GROUPS; g += 1) {
    let group = '';
    for (let i = 0; i < ONE_OFF_GROUP_CHARS; i += 1) group += ONE_OFF_ALPHABET[randomInt(ONE_OFF_ALPHABET.length)];
    groups.push(group);
  }
  return groups.join('-');
}
