// Password recovery vault (admin-only).
// New signups' {username, password} are encrypted with THIS public key and stored in Firebase.
// Only the matching private key (kept off the site, by the admin) can read them, via the Recover panel.
// The public key is safe to be here; it can only encrypt, never decrypt.
window.VVault = (() => {
  const subtle = crypto.subtle;
  const PUB = {"key_ops":["encrypt"],"ext":true,"alg":"RSA-OAEP-256","kty":"RSA","n":"yEJrv4SExtGmaHENPTFUTI7C9MZPqMx81sVmlMxiZ4EymvJBQIg66spdkC6Uya71NxHplHyZ8nRrrYDcqiT01v5SqadzEf46cyZocbsnHM4YlaBVA3NpTm6C-1zPq7VRuNojXJRYg8dFHXXmiwuUNXTlvolAfnshdlgFZ6Bym1oCmDteEW_Jfa9QEDeungUZTLZvghH_EIpWV4tUWa2BiByRb7gI9xxZ0b6v7EW5Tf1Lj1seZrlDCsUQNDPzWwHsmTU-Fy3ZSD7sIn7y0q1AdYOLdpyLNY4-Sn5asKG_pykUzOcRRhHstaK3Bwae8jcWV58qkbW2m2WHdLvPDXE3Tw","e":"AQAB"};
  const b64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); };
  const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let pub = null;
  const getPub = async () => pub || (pub = await subtle.importKey('jwk', PUB, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']));
  async function encrypt(obj) {
    const data = new TextEncoder().encode(JSON.stringify(obj));
    const aes = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, aes, data);
    const wk = await subtle.encrypt({ name: 'RSA-OAEP' }, await getPub(), await subtle.exportKey('raw', aes));
    return { v: 1, wk: b64(wk), iv: b64(iv), ct: b64(ct) };
  }
  async function decrypt(privJwk, blob) {
    const pk = await subtle.importKey('jwk', privJwk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
    const raw = await subtle.decrypt({ name: 'RSA-OAEP' }, pk, ub64(blob.wk));
    const aes = await subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
    const data = await subtle.decrypt({ name: 'AES-GCM', iv: ub64(blob.iv) }, aes, ub64(blob.ct));
    return JSON.parse(new TextDecoder().decode(data));
  }
  return { encrypt, decrypt };
})();
