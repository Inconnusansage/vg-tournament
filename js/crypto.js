// Encryption helpers (Web Crypto, AES-256-GCM).
// Progress is encrypted with a key made from the player's password, so only the player can read it.
window.VCrypto = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b64big = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

  async function sha256hex(str) {
    const h = await crypto.subtle.digest('SHA-256', enc.encode(str));
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function deriveKey(password, saltB64) {
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(saltB64), iterations: 250000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  }
  const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
  async function encryptJSON(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: b64(iv), ct: b64big(ct) };
  }
  async function decryptJSON(key, box) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
    return JSON.parse(dec.decode(pt));
  }
  const importRaw = raw64 => crypto.subtle.importKey('raw', unb64(raw64), 'AES-GCM', true, ['encrypt', 'decrypt']);
  const exportRaw = async key => b64(await crypto.subtle.exportKey('raw', key));
  // HMAC of a duel's songs with the bracket key: the same id for every player, meaningless without the key
  let hk = null;
  async function duelId(raw64, text) {
    if (!hk) hk = await crypto.subtle.importKey('raw', unb64(raw64), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', hk, enc.encode('duel:' + text));
    return [...new Uint8Array(sig)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return { duelId, sha256hex, deriveKey, newSalt, encryptJSON, decryptJSON, importRaw, exportRaw };
})();
