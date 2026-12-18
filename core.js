// Edgeveil core v2. Pure logic, no DOM. Runs in browser and Node tests.
//
// Pay Address format, verified against Anoma App SDK source
// (github.com/anoma/anoma-app-sdk, src/keys/payAddress.ts, read only):
//   authorityPublicKey 33 | discoveryPublicKey 33 | encryptionPublicKey 33
//   | nullifierKeyCommitment 32 | CRC32 big endian 4  = 135 bytes, Base58.
// Note: docs.anoma.net says Base64URL 180 chars. The SDK source encodes
// with bs58. Source wins; see docs/PAY-ADDRESS-VECTORS.md.

export const PAY_ADDRESS_BYTES = 135;
export const TOKENS = ['USDT', 'USDC', 'BNB', 'WBTC'];
export const INVOICE_FIELDS = ['amount', 'token', 'purpose', 'client', 'date', 'payAddressFingerprint'];
export const MAX_RECEIPT_BYTES = 65536;

// ---------- CRC32 (IEEE, same polynomial as crc-32 package used by SDK) ----------
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ---------- Base58 ----------
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function base58ToBytes(s) {
  s = String(s).trim();
  if (!s) throw new Error('empty');
  let n = 0n;
  for (const c of s) {
    const i = B58.indexOf(c);
    if (i < 0) throw new Error('base58 charset');
    n = n * 58n + BigInt(i);
  }
  let zeros = 0;
  while (zeros < s.length && s[zeros] === '1') zeros++;
  let body = new Uint8Array(0);
  if (n > 0n) {
    let hex = n.toString(16);
    if (hex.length % 2) hex = '0' + hex;
    body = Uint8Array.from(hex.match(/../g).map((x) => parseInt(x, 16)));
  }
  const out = new Uint8Array(zeros + body.length);
  out.set(body, zeros);
  return out;
}
export function bytesToBase58(b) {
  let zeros = 0;
  while (zeros < b.length && b[zeros] === 0) zeros++;
  let n = 0n;
  for (const x of b) n = n * 256n + BigInt(x);
  let s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  return '1'.repeat(zeros) + s;
}

// ---------- Base64URL ----------
export function bytesToBase64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function base64UrlToBytes(s) {
  s = String(s).trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('base64 charset');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

// ---------- Pay Address ----------
export function encodePayAddress(parts) {
  const keyBytes = new Uint8Array([
    ...parts.authorityPublicKey, ...parts.discoveryPublicKey,
    ...parts.encryptionPublicKey, ...parts.nullifierKeyCommitment,
  ]);
  if (keyBytes.length !== 131) throw new Error('pay address parts must total 131 bytes');
  const out = new Uint8Array(135);
  out.set(keyBytes, 0);
  new DataView(out.buffer).setUint32(131, crc32(keyBytes), false); // big endian, as SDK
  return bytesToBase58(out);
}

export function decodePayAddress(s) {
  const v = validatePayAddress(s);
  if (!v.ok) throw new Error(v.reason);
  return v.parts;
}

export function validatePayAddress(input) {
  const s = typeof input === 'string' ? input.trim() : '';
  if (!s) return { ok: false, reason: 'Pay Address is empty.' };
  if (s.length > 220) return { ok: false, reason: 'Pay Address is too long.' };
  if (/[-_+/=]/.test(s)) {
    return { ok: false, reason: 'Contains Base64 characters. The SDK encodes Pay Addresses in Base58, check for a copy error.' };
  }
  let b;
  try { b = base58ToBytes(s); } catch { return { ok: false, reason: 'Not valid Base58.' }; }
  if (b.length !== PAY_ADDRESS_BYTES) {
    return { ok: false, reason: `Expected 135 bytes, got ${b.length}. A real Pay Address is about 184 Base58 characters.` };
  }
  const stored = new DataView(b.buffer, b.byteOffset + 131, 4).getUint32(0, false);
  if (stored !== crc32(b.slice(0, 131))) {
    return { ok: false, reason: 'CRC32 checksum mismatch. A character was probably mistyped.' };
  }
  const parts = {
    authorityPublicKey: b.slice(0, 33),
    discoveryPublicKey: b.slice(33, 66),
    encryptionPublicKey: b.slice(66, 99),
    nullifierKeyCommitment: b.slice(99, 131),
  };
  // Stricter than the SDK decoder: real keys are compressed secp256k1 points.
  for (const [name, key] of Object.entries(parts)) {
    if (name !== 'nullifierKeyCommitment' && key[0] !== 0x02 && key[0] !== 0x03) {
      return { ok: false, reason: `${name} does not start with a compressed secp256k1 prefix (02 or 03). Checksum passes but this is not a real key.` };
    }
  }
  return { ok: true, bytes: 135, checksum: 'valid', parts };
}

export async function payAddressFingerprint(s) {
  return (await sha256Hex('edgeveil-pay-address:' + String(s).trim())).slice(0, 32);
}
export async function partFingerprints(parts) {
  const out = {};
  for (const [name, bytes] of Object.entries(parts)) {
    out[name] = (await sha256Hex(bytesToBase64Url(bytes))).slice(0, 16);
  }
  return out;
}

// ---------- Invoice validation (the gate the old version lacked) ----------
export function validateAmount(raw) {
  const s = typeof raw === 'string' ? raw.trim() : String(raw ?? '');
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, reason: 'Amount must be a plain decimal number, no exponent, sign or commas.' };
  const [whole, frac = ''] = s.split('.');
  if (frac.length > 18) return { ok: false, reason: 'Amount has more than 18 decimal places.' };
  if (whole.replace(/^0+/, '').length > 12) return { ok: false, reason: 'Amount is implausibly large.' };
  const value = Number(s);
  if (!(value > 0)) return { ok: false, reason: 'Amount must be greater than zero.' };
  const normalized = (whole.replace(/^0+(?=\d)/, '')) + (frac.replace(/0+$/, '') ? '.' + frac.replace(/0+$/, '') : '');
  return { ok: true, value, normalized };
}

function cleanText(v, max) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(v);
}

export function validateInvoice(inv) {
  const errors = [];
  if (!inv || typeof inv !== 'object') return { ok: false, errors: ['Invoice is missing.'] };
  const amount = validateAmount(inv.amount);
  if (!amount.ok) errors.push(amount.reason);
  if (!TOKENS.includes(inv.token)) errors.push(`Token must be one of ${TOKENS.join(', ')}.`);
  if (!cleanText(inv.purpose, 140)) errors.push('Purpose is required, 140 characters max, no control characters.');
  if (!cleanText(inv.client, 80)) errors.push('Client label is required, 80 characters max, no control characters.');
  const pa = validatePayAddress(inv.payAddress);
  if (!pa.ok) errors.push('Recipient Pay Address: ' + pa.reason);
  if (inv.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(inv.date)) errors.push('Date must be YYYY-MM-DD.');
  return { ok: errors.length === 0, errors, amount: amount.ok ? amount.normalized : null };
}

// ---------- Canonical JSON + hashing ----------
export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}
export async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export function randomId(bytes = 12) {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

// ---------- Identity ----------
export async function generateIdentity() {
  return crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
}
export async function publicJwk(publicKey) {
  const jwk = await crypto.subtle.exportKey('jwk', publicKey);
  return { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
}
export async function fingerprintOfJwk(jwk) {
  const h = await sha256Hex(canonical({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y }));
  return h.slice(0, 32).replace(/(.{4})(?=.)/g, '$1 ').toUpperCase();
}
export function normalizeFingerprint(s) {
  return String(s ?? '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
}

// ---------- Commitments: salt NEVER leaves the issuer ----------
// Receipt carries only hash = SHA256(salt : field : value). The opening
// (value + salt) lives in a separate file the issuer keeps and may reveal
// later, one field at a time. Without the salt, low entropy fields such
// as token or a round amount cannot be brute forced from the receipt.
export async function commitmentFor(field, value, salt) {
  return sha256Hex(`${salt}:${field}:${value}`);
}
export async function verifyOpening(field, opening, expectedHash) {
  if (!opening || typeof opening.value !== 'string' || typeof opening.salt !== 'string') return false;
  return (await commitmentFor(field, opening.value, opening.salt)) === expectedHash;
}

// ---------- Payment edge anchor ----------
export function validateTxHash(s) {
  const v = typeof s === 'string' ? s.trim() : '';
  return /^0x[0-9a-fA-F]{64}$/.test(v)
    ? { ok: true, txHash: v.toLowerCase() }
    : { ok: false, reason: 'Anchor must be a BSC transaction hash: 0x plus 64 hex characters.' };
}
export function summarizeAnchorTx(tx, receipt) {
  if (!tx) return { found: false, detail: 'Transaction not found on BSC. The anchor proves nothing yet.' };
  const status = receipt ? (receipt.status === '0x1' ? 'success' : 'reverted') : 'pending';
  return {
    found: true,
    status,
    blockNumber: tx.blockNumber ? Number(BigInt(tx.blockNumber)) : null,
    from: tx.from ?? null,
    to: tx.to ?? null,
    valueBnb: tx.value ? Number(BigInt(tx.value)) / 1e18 : 0,
    detail: 'Anchor proves this public edge transaction exists on BSC. It does not by itself prove the shielded middle settled to the Pay Address.',
  };
}

// ---------- Attestation ----------
export async function createAttestation({ invoice, disclosedFields, issuerKeyPair, anchorTxHash = null, issuedAt = new Date().toISOString() }) {
  const gate = validateInvoice(invoice);
  if (!gate.ok) throw new Error('Refusing to attest an invalid invoice: ' + gate.errors.join(' '));
  const shown = new Set(disclosedFields ?? []);
  for (const f of shown) if (!INVOICE_FIELDS.includes(f)) throw new Error('Unknown field: ' + f);

  const fields = {
    amount: gate.amount,
    token: invoice.token,
    purpose: invoice.purpose.trim(),
    client: invoice.client.trim(),
    date: invoice.date ?? issuedAt.slice(0, 10),
    payAddressFingerprint: await payAddressFingerprint(invoice.payAddress),
  };
  const disclosed = {};
  const hiddenCommitments = {};
  const openings = {};
  for (const f of INVOICE_FIELDS) {
    if (shown.has(f)) {
      disclosed[f] = fields[f];
    } else {
      const salt = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(24)));
      hiddenCommitments[f] = await commitmentFor(f, fields[f], salt);
      openings[f] = { value: fields[f], salt };
    }
  }

  let anchor = null;
  if (anchorTxHash) {
    const a = validateTxHash(anchorTxHash);
    if (!a.ok) throw new Error(a.reason);
    anchor = { chain: 'BNB Smart Chain', chainId: 56, txHash: a.txHash, meaning: 'Public payment edge only. Not proof of shielded settlement.' };
  }

  const issuerJwk = await publicJwk(issuerKeyPair.publicKey);
  const issuerFingerprint = await fingerprintOfJwk(issuerJwk);
  const body = {
    type: 'edgeveil-anomapay-attestation',
    version: 2,
    receiptId: randomId(),
    issuedAt,
    network: 'BNB Smart Chain',
    payAddressFingerprint: fields.payAddressFingerprint,
    disclosed,
    hiddenCommitments,
    anchor,
    issuerFingerprint,
    trust: 'Signed by the issuer identity named by issuerFingerprint. Hidden fields are salted commitments, salts stay with the issuer. This is not a zero knowledge proof that a shielded transfer settled.',
  };
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' }, issuerKeyPair.privateKey,
    new TextEncoder().encode(canonical(body)),
  );
  const receipt = { body, issuer: { publicKey: issuerJwk, fingerprint: issuerFingerprint }, signature: bytesToBase64Url(new Uint8Array(sig)), countersignature: null };
  const openingFile = { type: 'edgeveil-opening', version: 2, receiptId: body.receiptId, warning: 'Keep private. Reveal one field at a time. Anyone with an opening can prove that field value.', openings };
  return { receipt, openingFile };
}

export async function receiptHash(receipt) {
  return sha256Hex(canonical(receipt.body) + ':' + receipt.signature);
}

export async function countersignReceipt(receipt, clientKeyPair, statement, signedAt = new Date().toISOString()) {
  const check = await verifyAttestation(receipt);
  if (!check.ok) throw new Error('Refusing to countersign a receipt that does not verify.');
  if (!cleanText(statement, 280)) throw new Error('Countersignature statement is required, 280 characters max.');
  const jwk = await publicJwk(clientKeyPair.publicKey);
  const payload = { receiptHash: await receiptHash(receipt), statement: statement.trim(), signedAt };
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' }, clientKeyPair.privateKey,
    new TextEncoder().encode(canonical(payload)),
  );
  return {
    ...receipt,
    countersignature: {
      ...payload,
      publicKey: jwk,
      fingerprint: await fingerprintOfJwk(jwk),
      signature: bytesToBase64Url(new Uint8Array(sig)),
    },
  };
}

function containsSaltKey(v) {
  if (Array.isArray(v)) return v.some(containsSaltKey);
  if (v && typeof v === 'object') {
    return Object.entries(v).some(([k, val]) => k.toLowerCase() === 'salt' || containsSaltKey(val));
  }
  return false;
}

export async function verifyAttestation(receipt, { expectedIssuerFingerprint = '' } = {}) {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });
  try {
    if (!receipt || typeof receipt !== 'object') throw new Error('Receipt is not an object.');
    if (JSON.stringify(receipt).length > MAX_RECEIPT_BYTES) throw new Error('Receipt is too large.');
    const { body } = receipt;
    add('Structure', body && body.type === 'edgeveil-anomapay-attestation' && body.version === 2,
      body ? `type ${body.type ?? '?'}, version ${body.version ?? '?'}` : 'missing body');
    add('No salt in receipt', !containsSaltKey(receipt),
      'Hidden field salts must stay with the issuer. A receipt carrying a salt is rejected.');
    const disclosed = body?.disclosed ?? {};
    const hidden = body?.hiddenCommitments ?? {};
    const overlap = Object.keys(disclosed).filter((f) => f in hidden);
    add('Field partition', overlap.length === 0 && [...Object.keys(disclosed), ...Object.keys(hidden)].every((f) => INVOICE_FIELDS.includes(f)),
      overlap.length ? `Fields both disclosed and hidden: ${overlap.join(', ')}` : `${Object.keys(disclosed).length} disclosed, ${Object.keys(hidden).length} hidden`);
    if (disclosed.amount !== undefined) {
      const a = validateAmount(disclosed.amount);
      add('Disclosed amount sane', a.ok, a.ok ? `${a.normalized} ${disclosed.token ?? ''}` : a.reason);
    }
    add('Pay Address binding', /^[0-9a-f]{32}$/.test(body?.payAddressFingerprint ?? ''),
      'Receipt is bound to one recipient Pay Address fingerprint without publishing the address.');

    const jwk = receipt.issuer?.publicKey;
    const fp = jwk ? await fingerprintOfJwk(jwk) : '';
    add('Issuer fingerprint matches key', !!jwk && normalizeFingerprint(fp) === normalizeFingerprint(receipt.issuer.fingerprint)
      && normalizeFingerprint(fp) === normalizeFingerprint(body.issuerFingerprint), fp || 'missing issuer key');
    if (expectedIssuerFingerprint) {
      add('Issuer is the pinned identity', normalizeFingerprint(fp) === normalizeFingerprint(expectedIssuerFingerprint),
        normalizeFingerprint(fp) === normalizeFingerprint(expectedIssuerFingerprint)
          ? 'Matches the fingerprint you pinned out of band.'
          : 'Different issuer than pinned. A valid signature from a stranger proves nothing about your freelancer.');
    }
    let sigOk = false;
    try {
      const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
      sigOk = await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' }, key,
        base64UrlToBytes(receipt.signature),
        new TextEncoder().encode(canonical(body)),
      );
    } catch { sigOk = false; }
    add('Issuer signature', sigOk, sigOk ? 'Disclosed fields and commitments match what the issuer signed.' : 'Signature invalid. Something changed after signing.');

    if (body?.anchor) {
      const a = validateTxHash(body.anchor.txHash);
      add('Payment edge anchor format', a.ok && body.anchor.chainId === 56,
        a.ok ? `BSC tx ${a.txHash}. Existence can be checked live; settlement of the shielded middle is not proven by the anchor.` : a.reason);
    } else {
      add('Payment edge anchor', true, 'None attached. Optional, and never a settlement proof on its own.');
    }

    let counter = null;
    if (receipt.countersignature) {
      const c = receipt.countersignature;
      let cOk = false;
      try {
        const key = await crypto.subtle.importKey('jwk', c.publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
        cOk = c.receiptHash === (await receiptHash(receipt)) && await crypto.subtle.verify(
          { name: 'ECDSA', hash: 'SHA-256' }, key, base64UrlToBytes(c.signature),
          new TextEncoder().encode(canonical({ receiptHash: c.receiptHash, statement: c.statement, signedAt: c.signedAt })),
        );
      } catch { cOk = false; }
      const cFp = c.publicKey ? await fingerprintOfJwk(c.publicKey) : '';
      const sameAsIssuer = normalizeFingerprint(cFp) === normalizeFingerprint(fp);
      add('Client countersignature', cOk && !sameAsIssuer,
        !cOk ? 'Countersignature invalid or bound to a different receipt.'
          : sameAsIssuer ? 'Countersigner is the issuer. That adds no independent trust.'
          : `Countersigned by ${cFp}: "${c.statement}"`);
      counter = { ok: cOk && !sameAsIssuer, fingerprint: cFp, statement: c.statement, signedAt: c.signedAt };
    } else {
      add('Client countersignature', true, 'None yet. The client can countersign after checking the invoice.');
    }

    return {
      ok: checks.every((c) => c.ok),
      checks,
      disclosed,
      hiddenFields: Object.keys(hidden),
      anchor: body?.anchor ?? null,
      issuerFingerprint: fp,
      countersignature: counter,
      receiptId: body?.receiptId ?? null,
      issuedAt: body?.issuedAt ?? null,
    };
  } catch (e) {
    add('Parse', false, e.message);
    return { ok: false, checks, disclosed: {}, hiddenFields: [], anchor: null, issuerFingerprint: '', countersignature: null };
  }
}

// ---------- Receipt input: JSON, share link, or base64url blob ----------
export function parseReceiptInput(text) {
  const raw = String(text ?? '').trim();
  if (!raw) throw new Error('Nothing to verify. Paste a receipt, a share link, or upload the JSON file.');
  if (raw.length > MAX_RECEIPT_BYTES * 2) throw new Error('Input is too large.');
  const frag = raw.includes('#verify=') ? raw.slice(raw.indexOf('#verify=') + 8) : null;
  const candidate = frag ?? raw;
  try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch { /* fall through to base64url */ }
  try {
    return JSON.parse(new TextDecoder().decode(base64UrlToBytes(candidate)));
  } catch {
    throw new Error('Could not parse receipt as JSON or as an Edgeveil share link.');
  }
}
export function receiptToShareFragment(receipt) {
  return '#verify=' + bytesToBase64Url(new TextEncoder().encode(JSON.stringify(receipt)));
}

// ---------- Exposure findings, data driven ----------
export function exposureFindings({ balanceBnb, nonce, isContract, codeBytes = 0 }) {
  const f = [];
  const fresh = balanceBnb === 0 && nonce === 0 && !isContract;
  f.push({
    level: balanceBnb > 0 ? 'high' : 'low',
    title: 'Balance is public',
    detail: balanceBnb > 0
      ? `Anyone can see ${balanceBnb.toFixed(6)} BNB at this address right now, and watch it change.`
      : 'No BNB balance is visible at this address right now. Token balances would still be public.',
  });
  f.push({
    level: nonce > 50 ? 'high' : nonce > 5 ? 'medium' : 'low',
    title: fresh ? 'Looks unused' : 'Address reuse leaves a trail',
    detail: fresh
      ? 'Zero balance and zero outgoing transactions. A fresh address leaks the least, until it is reused.'
      : `${nonce} outgoing transactions link activity to one public identity. Reuse across clients joins those histories.`,
  });
  f.push({
    level: isContract ? 'medium' : 'low',
    title: isContract ? 'Contract address' : 'Externally owned account',
    detail: isContract
      ? `Contract code (${codeBytes} bytes) and every call to it are public.`
      : 'No contract code at this address. It behaves like a normal wallet.',
  });
  f.push({
    level: 'high',
    title: 'Shielding edge stays public',
    detail: 'Deposit address, token, amount and timing can remain visible when entering a shielded pool. AnomaPay hides the middle, not the doorway.',
  });
  f.push({
    level: nonce > 5 || balanceBnb > 0 ? 'medium' : 'low',
    title: 'Correlation risk',
    detail: 'A unique amount plus a short time gap can link the public entry and exit edges, even when the middle is shielded. Round amounts and delays weaken the link.',
  });
  return f;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
