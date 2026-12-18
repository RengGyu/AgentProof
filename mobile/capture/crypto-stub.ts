// Browser stand-in for Node's crypto in the capture harness only; nothing on the captured screens calls these.
const unavailable = (): never => { throw new Error('crypto is not available in the capture harness'); };
export const createHash = unavailable, createHmac = unavailable, timingSafeEqual = unavailable, randomBytes = unavailable,
  createCipheriv = unavailable, createDecipheriv = unavailable, createPrivateKey = unavailable, createPublicKey = unavailable,
  createSign = unavailable, sign = unavailable, verify = unavailable, generateKeyPairSync = unavailable;
export const randomUUID = () => globalThis.crypto.randomUUID();
export type KeyObject = unknown;
export default { createHash, createHmac, timingSafeEqual, randomBytes, createCipheriv, createDecipheriv, createPrivateKey, createPublicKey, createSign, sign, verify, generateKeyPairSync, randomUUID };
