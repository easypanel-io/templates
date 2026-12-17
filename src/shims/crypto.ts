function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function wrapBytes(bytes: Uint8Array) {
  return {
    bytes,
    length: bytes.length,
    toString(encoding: string = "utf8"): string {
      if (encoding === "hex") return bytesToHex(bytes);
      if (encoding === "base64") return bytesToBase64(bytes);
      if (encoding === "base64url") return bytesToBase64Url(bytes);
      return new TextDecoder().decode(bytes);
    },
  };
}

export function randomBytes(size: number) {
  const bytes = new Uint8Array(size);
  globalThis.crypto.getRandomValues(bytes);
  return wrapBytes(bytes);
}

export function createECDH(_curve: string) {
  let priv = randomBytes(32);
  let pub = randomBytes(65);
  return {
    generateKeys() {
      priv = randomBytes(32);
      pub = randomBytes(65);
      return pub;
    },
    getPrivateKey(encoding?: string) {
      return encoding ? priv.toString(encoding) : priv;
    },
    getPublicKey(encoding?: string) {
      return encoding ? pub.toString(encoding) : pub;
    },
  };
}

// Synchronous SHA-256 (FIPS 180-4), for createHmac below. Web Crypto's
// subtle.sign is async, and generate() is synchronous.
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const padded = new Uint8Array(((data.length + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bits = data.length * 8;
  view.setUint32(padded.length - 8, Math.floor(bits / 0x100000000));
  view.setUint32(padded.length - 4, bits >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const t1 = (hh + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] += a;
    h[1] += b;
    h[2] += c;
    h[3] += d;
    h[4] += e;
    h[5] += f;
    h[6] += g;
    h[7] += hh;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, h[i]);
  return out;
}

type BytesLike = string | Uint8Array | { bytes: Uint8Array };

function toBytes(input: BytesLike): Uint8Array {
  if (typeof input === "string") return new TextEncoder().encode(input);
  if (input instanceof Uint8Array) return input;
  return input.bytes;
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
}

export function createHmac(algorithm: string, key: BytesLike) {
  if (algorithm.toLowerCase() !== "sha256") {
    throw new Error(
      `createHmac("${algorithm}") is not supported in the browser playground`
    );
  }
  let k = toBytes(key);
  if (k.length > 64) k = sha256(k);
  const block = new Uint8Array(64);
  block.set(k);
  const ipad = block.map((x) => x ^ 0x36);
  const opad = block.map((x) => x ^ 0x5c);
  let message: Uint8Array = new Uint8Array(0);
  return {
    update(data: BytesLike) {
      message = concat(message, toBytes(data));
      return this;
    },
    digest(encoding?: string) {
      const mac = sha256(concat(opad, sha256(concat(ipad, message))));
      const wrapped = wrapBytes(mac);
      return encoding ? wrapped.toString(encoding) : wrapped;
    },
  };
}

const cryptoShim = {
  randomBytes,
  createECDH,
  createHmac,
};

export default cryptoShim;

/**
 * Install minimal global shims (`require("crypto")` and `Buffer.from`)
 * for the few templates that use Node globals directly inside `generate()`.
 */
export function installBrowserShims() {
  const g = globalThis as any;

  if (typeof g.require !== "function") {
    g.require = (id: string) => {
      if (id === "crypto" || id === "node:crypto") return cryptoShim;
      throw new Error(`Unsupported require("${id}") in browser playground`);
    };
  }

  if (typeof g.Buffer === "undefined") {
    g.Buffer = {
      from(input: string | Uint8Array | number[]) {
        if (typeof input === "string") {
          return wrapBytes(new TextEncoder().encode(input));
        }
        return wrapBytes(new Uint8Array(input));
      },
    };
  }
}
