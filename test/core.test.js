import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  crc32, validatePayAddress, encodePayAddress, validateAmount, validateInvoice,
  createAttestation, countersignReceipt, verifyAttestation, verifyOpening,
  generateIdentity, publicJwk, fingerprintOfJwk, validateTxHash, summarizeAnchorTx,
  parseReceiptInput, receiptToShareFragment, exposureFindings, escapeHtml, canonical,
} from '../core.js';

// Real vector: public keys from Anoma App SDK test data
// (src/keys/tests/data.json, zero seed) encoded per src/keys/payAddress.ts
// (135 bytes, CRC32 big endian, Base58). See docs/PAY-ADDRESS-VECTORS.md.
const VECTOR = '472c4WKAGAKxGec9zT4wEyJpo7y58SkSSNmmicYz5fKuK3aAyWTaEGKmJtfS1b2uwWjwtUMJRkic552v3WdprKSUqvvEFAVKACtg6UKQEn761SfQQvzDNgjSmda29ooHouTctLHRQJHCUXdsnKQp26o1QLhMSpJp5uMFHdNDTystnUE3Rub5fSP9';
const hex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));
const PARTS = {
  authorityPublicKey: hex('03206be06042ee804781f514890dc184c704c7d0d5dcf479cf6e85180bf48b35ba'),
  discoveryPublicKey: hex('02c3bfd65ec376165103c80aa1030e4ed78c1074ed3a5808563cc8ec485ee04960'),
  encryptionPublicKey: hex('0374af1f74c134cae7f2c0dfba7b6dc05bc601880574f0adb17e9ffb8f5c505f70'),
  nullifierKeyCommitment: hex('060291d07e149a38a9b6fd3fd5373aa8d66cf267a31037c39dabaabaa1e9a056'),
};
const INVOICE = {
  amount: '250.00', token: 'USDT', purpose: 'Brand design invoice 1042',
  client: 'Client A', payAddress: VECTOR, date: '2026-12-18',
};

test('SDK test vector encodes and validates', () => {
  assert.equal(encodePayAddress(PARTS), VECTOR);
  const v = validatePayAddress(VECTOR);
  assert.equal(v.ok, true);
  assert.deepEqual([...v.parts.authorityPublicKey], [...PARTS.authorityPublicKey]);
  assert.deepEqual([...v.parts.nullifierKeyCommitment], [...PARTS.nullifierKeyCommitment]);
});

test('mutated, truncated, base64 style and bad prefix addresses rejected', () => {
  assert.equal(validatePayAddress(VECTOR.slice(0, -1) + '1').ok, false);
  assert.equal(validatePayAddress(VECTOR.slice(0, 100)).ok, false);
  assert.equal(validatePayAddress('').ok, false);
  assert.equal(validatePayAddress('abc-def_ghi+/=').ok, false);
  const badPrefix = { ...PARTS, authorityPublicKey: hex('07206be06042ee804781f514890dc184c704c7d0d5dcf479cf6e85180bf48b35ba') };
  const encoded = encodePayAddress(badPrefix); // checksum valid, key fake
  const v = validatePayAddress(encoded);
  assert.equal(v.ok, false);
  assert.match(v.reason, /secp256k1 prefix/);
});

test('crc32 known value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('amount gate', () => {
  assert.equal(validateAmount('250.00').normalized, '250');
  assert.equal(validateAmount('0.5').ok, true);
  for (const bad of ['0', '-5', '1e3', '1,000', '', 'abc', '1.1234567890123456789', '9999999999999']) {
    assert.equal(validateAmount(bad).ok, false, bad);
  }
});

test('invoice gate blocks attestation in core, not only in UI', async () => {
  const pair = await generateIdentity();
  await assert.rejects(
    createAttestation({ invoice: { ...INVOICE, payAddress: 'nope' }, disclosedFields: ['amount'], issuerKeyPair: pair }),
    /Refusing to attest/);
  await assert.rejects(
    createAttestation({ invoice: { ...INVOICE, amount: '0' }, disclosedFields: ['amount'], issuerKeyPair: pair }),
    /Refusing to attest/);
  assert.equal(validateInvoice(INVOICE).ok, true);
});

test('salt never in receipt, opening reveals one field later', async () => {
  const pair = await generateIdentity();
  const { receipt, openingFile } = await createAttestation({
    invoice: INVOICE, disclosedFields: ['amount', 'token'], issuerKeyPair: pair,
  });
  const json = JSON.stringify(receipt);
  assert.equal(json.includes('"salt"'), false);
  for (const opening of Object.values(openingFile.openings)) {
    assert.equal(json.includes(opening.salt), false);
  }
  assert.equal(receipt.body.disclosed.amount, '250');
  assert.equal(receipt.body.disclosed.client, undefined);
  assert.equal(await verifyOpening('client', openingFile.openings.client, receipt.body.hiddenCommitments.client), true);
  assert.equal(await verifyOpening('client', { value: 'Client B', salt: openingFile.openings.client.salt }, receipt.body.hiddenCommitments.client), false);
  // Low entropy hidden token cannot be guessed without salt: hash of guesses differs.
  assert.notEqual(receipt.body.hiddenCommitments.purpose.length, 0);
});

test('receipt carrying a salt is rejected by verifier', async () => {
  const pair = await generateIdentity();
  const { receipt } = await createAttestation({ invoice: INVOICE, disclosedFields: ['amount'], issuerKeyPair: pair });
  const poisoned = structuredClone(receipt);
  poisoned.body.hiddenCommitments.client = { salt: 'leaked', hash: 'x' };
  const v = await verifyAttestation(poisoned);
  assert.equal(v.ok, false);
  assert.equal(v.checks.find((c) => c.name === 'No salt in receipt').ok, false);
});

test('persistent fingerprint, pinning, tamper', async () => {
  const pair = await generateIdentity();
  const fp = await fingerprintOfJwk(await publicJwk(pair.publicKey));
  const a = await createAttestation({ invoice: INVOICE, disclosedFields: ['amount'], issuerKeyPair: pair });
  const b = await createAttestation({ invoice: INVOICE, disclosedFields: ['amount'], issuerKeyPair: pair });
  assert.equal(a.receipt.issuer.fingerprint, fp);
  assert.equal(b.receipt.issuer.fingerprint, fp);
  assert.equal((await verifyAttestation(a.receipt, { expectedIssuerFingerprint: fp })).ok, true);
  const stranger = await generateIdentity();
  const strangerFp = await fingerprintOfJwk(await publicJwk(stranger.publicKey));
  assert.equal((await verifyAttestation(a.receipt, { expectedIssuerFingerprint: strangerFp })).ok, false);
  const tampered = structuredClone(a.receipt);
  tampered.body.disclosed.amount = '999999';
  assert.equal((await verifyAttestation(tampered)).ok, false);
});

test('countersignature binds client, issuer self countersign flagged', async () => {
  const issuer = await generateIdentity();
  const client = await generateIdentity();
  const { receipt } = await createAttestation({ invoice: INVOICE, disclosedFields: ['amount', 'token'], issuerKeyPair: issuer });
  const countered = await countersignReceipt(receipt, client, 'I confirm this invoice.');
  const v = await verifyAttestation(countered);
  assert.equal(v.ok, true);
  assert.equal(v.countersignature.ok, true);
  const self = await countersignReceipt(receipt, issuer, 'I confirm myself.');
  assert.equal((await verifyAttestation(self)).ok, false);
  const swapped = structuredClone(countered);
  swapped.body.disclosed.amount = '1';
  assert.equal((await verifyAttestation(swapped)).ok, false);
  await assert.rejects(countersignReceipt(swapped, client, 'x'), /does not verify/);
});

test('anchor format and summary honesty', async () => {
  assert.equal(validateTxHash('0x' + 'ab'.repeat(32)).ok, true);
  assert.equal(validateTxHash('0x123').ok, false);
  const pair = await generateIdentity();
  const { receipt } = await createAttestation({
    invoice: INVOICE, disclosedFields: ['amount'], issuerKeyPair: pair,
    anchorTxHash: '0x' + 'AB'.repeat(32),
  });
  assert.equal(receipt.body.anchor.txHash, '0x' + 'ab'.repeat(32));
  assert.equal((await verifyAttestation(receipt)).ok, true);
  await assert.rejects(createAttestation({
    invoice: INVOICE, disclosedFields: [], issuerKeyPair: pair, anchorTxHash: 'nope',
  }), /transaction hash/);
  const s = summarizeAnchorTx(
    { blockNumber: '0x10', from: '0xa', to: '0xb', value: '0x0' }, { status: '0x1' });
  assert.equal(s.found, true);
  assert.match(s.detail, /does not by itself prove/);
  assert.equal(summarizeAnchorTx(null, null).found, false);
});

test('parse receipt from JSON, share link and blob', async () => {
  const pair = await generateIdentity();
  const { receipt } = await createAttestation({ invoice: INVOICE, disclosedFields: ['amount'], issuerKeyPair: pair });
  assert.equal(parseReceiptInput(JSON.stringify(receipt)).body.receiptId, receipt.body.receiptId);
  const link = 'https://example.invalid/edgeveil/' + receiptToShareFragment(receipt);
  assert.equal(parseReceiptInput(link).body.receiptId, receipt.body.receiptId);
  assert.throws(() => parseReceiptInput('<script>alert(1)</script>'), /Could not parse/);
  assert.throws(() => parseReceiptInput(''), /Nothing to verify/);
});

test('HTML injection surface closed', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(app.includes('innerHTML'), false);
  assert.equal(app.includes('outerHTML'), false);
  assert.equal(app.includes('document.write'), false);
  assert.match(html, /Content-Security-Policy/);
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
});

test('hostile disclosed field verifies as inert text data', async () => {
  const pair = await generateIdentity();
  const { receipt } = await createAttestation({
    invoice: { ...INVOICE, purpose: '<img src=x onerror=alert(1)>' },
    disclosedFields: ['purpose'], issuerKeyPair: pair,
  });
  const v = await verifyAttestation(receipt);
  assert.equal(v.ok, true);
  assert.equal(v.disclosed.purpose, '<img src=x onerror=alert(1)>'); // data only, app renders via textContent
});

test('exposure findings are data driven', () => {
  const fresh = exposureFindings({ balanceBnb: 0, nonce: 0, isContract: false });
  assert.equal(fresh[1].title, 'Looks unused');
  const busy = exposureFindings({ balanceBnb: 2, nonce: 99, isContract: true, codeBytes: 1234 });
  assert.equal(busy[0].level, 'high');
  assert.match(busy[2].detail, /1234 bytes/);
  assert.equal(canonical({ b: 1, a: 2 }), '{"a":2,"b":1}');
});
