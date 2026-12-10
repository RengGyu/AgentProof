// The report screen never hashes; this only lets server-side helpers that share a module load in the browser.
const unavailable = () => { throw new Error("node:crypto is not available in the report screen harness"); };
export const createHash = unavailable, createHmac = unavailable, timingSafeEqual = unavailable, randomUUID = () => globalThis.crypto.randomUUID();
export default { createHash, createHmac, timingSafeEqual, randomUUID };
