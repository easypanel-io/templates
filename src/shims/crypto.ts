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

const cryptoShim = {
  randomBytes,
  createECDH,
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
