// Edgeveil app v2. Rendering rule: receipt and user content is only ever
// inserted with textContent / createElement. No HTML string injection
// anywhere in this file, enforced by test.
import {
  validatePayAddress, validateAmount, validateInvoice, exposureFindings,
  createAttestation, countersignReceipt, verifyAttestation, verifyOpening,
  parseReceiptInput, receiptToShareFragment, encodePayAddress, partFingerprints,
  generateIdentity, publicJwk, fingerprintOfJwk, validateTxHash, summarizeAnchorTx,
  INVOICE_FIELDS,
} from './core.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const setStatus = (id, text, ok) => {
  const n = $(id);
  n.textContent = text;
  n.className = 'status' + (ok === true ? ' ok' : ok === false ? ' bad' : '');
};
function downloadJson(name, obj) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- Persistent identity in IndexedDB (non extractable key) ----------
const DB_NAME = 'edgeveil-v2';
function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('keys');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbGet(key) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('keys').objectStore('keys').get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}
async function idbSet(key, value) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('keys', 'readwrite');
    tx.objectStore('keys').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
async function loadIdentity(slot) {
  try {
    const saved = await idbGet(slot);
    if (saved?.privateKey && saved?.publicKey) return { pair: saved, persistent: true };
    // Extractable so the public half can ride in receipts. The private
    // half is never exported by this app. Same origin scripts could read
    // IndexedDB, which is why the page ships a strict CSP and renders
    // receipt content as text only.
    const pair = await generateIdentity();
    await idbSet(slot, pair);
    return { pair, persistent: true };
  } catch {
    return { pair: await generateIdentity(), persistent: false };
  }
}

let issuer = null;
let client = null;
let issuerFingerprint = '';
let clientFingerprint = '';

async function initIdentities() {
  issuer = await loadIdentity('issuer');
  client = await loadIdentity('client');
  issuerFingerprint = await fingerprintOfJwk(await publicJwk(issuer.pair.publicKey));
  clientFingerprint = await fingerprintOfJwk(await publicJwk(client.pair.publicKey));
  $('issuerFingerprint').textContent = issuerFingerprint;
  $('clientFingerprint').textContent = clientFingerprint;
  setStatus('identityStatus', issuer.persistent
    ? 'Identity stored in this browser. Same fingerprint on every receipt from this browser.'
    : 'IndexedDB unavailable. Identity is ephemeral for this session only.', issuer.persistent);
}

// ---------- Observers (static, still text only) ----------
const OBSERVERS = [
  ['Public observer', 'Shield and unshield edges, timing, public balances', 'Sender, receiver and amount inside the shielded transfer'],
  ['Client', 'Invoice amount, purpose and fields you disclose', 'Your other clients, balance and full history'],
  ['Accountant', 'Only the attestation fields you choose', 'Wallet history unless you reveal it'],
  ['Exchange at an edge', 'Deposit or withdrawal identity checks and edge amount', 'The private middle, unless correlation links the edges'],
  ['AnomaPay services', 'Witness data needed for current proving and relay flow', 'They cannot move funds without a valid proof'],
];
for (const [name, sees, hides] of OBSERVERS) {
  const row = el('div', undefined, 'observer');
  row.append(el('b', name), el('span', 'Sees: ' + sees), el('span', 'Does not see: ' + hides));
  $('observers').append(row);
}

// ---------- Exposure scan ----------
async function rpc(method, params) {
  const r = await fetch('https://bsc-dataseed.bnbchain.org/', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message);
  return j.result;
}
$('scan').onclick = async () => {
  const a = $('wallet').value.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) {
    setStatus('scanStatus', 'Enter a valid 42 character BSC address.', false);
    return;
  }
  setStatus('scanStatus', 'Reading live BSC state...');
  try {
    const [bal, nonce, code, block] = await Promise.all([
      rpc('eth_getBalance', [a, 'latest']),
      rpc('eth_getTransactionCount', [a, 'latest']),
      rpc('eth_getCode', [a, 'latest']),
      rpc('eth_blockNumber', []),
    ]);
    const balanceBnb = Number(BigInt(bal)) / 1e18;
    const n = Number(BigInt(nonce));
    const findings = exposureFindings({
      balanceBnb, nonce: n, isContract: code !== '0x',
      codeBytes: code === '0x' ? 0 : (code.length - 2) / 2,
    });
    const box = $('findings');
    box.replaceChildren();
    for (const f of findings) {
      const card = el('article');
      card.append(el('span', f.level + ' exposure', 'level ' + f.level), el('h3', f.title), el('p', f.detail));
      box.append(card);
    }
    setStatus('scanStatus',
      `Live at BSC block ${Number(BigInt(block)).toLocaleString()}. Balance ${balanceBnb.toFixed(6)} BNB. Outgoing transactions ${n}.`, true);
  } catch {
    setStatus('scanStatus', 'RPC lookup failed. Try again in a moment.', false);
  }
};

// ---------- Invoice gate ----------
const LABELS = {
  amount: 'Amount', token: 'Token', purpose: 'Purpose', client: 'Client label',
  date: 'Date', payAddressFingerprint: 'Recipient fingerprint',
};
const shown = new Set(['amount', 'token', 'purpose', 'date']);
let lastReceipt = null;
let lastOpening = null;
let lastCountersigned = null;
let lastVerifiedAnchor = null;

function currentInvoice() {
  return {
    amount: $('amount').value,
    token: $('token').value,
    purpose: $('purpose').value,
    client: $('client').value,
    payAddress: $('payAddress').value.trim(),
    date: new Date().toISOString().slice(0, 10),
  };
}

async function refreshGate() {
  const inv = currentInvoice();
  const pa = validatePayAddress(inv.payAddress);
  const gate = validateInvoice(inv);
  const anchorRaw = $('anchor').value.trim();
  const anchorOk = !anchorRaw || validateTxHash(anchorRaw).ok;

  if (!inv.payAddress) setStatus('addressStatus', 'No Pay Address yet. Attestation is locked.');
  else if (pa.ok) setStatus('addressStatus', 'Valid Pay Address. 135 bytes, Base58, CRC32 and key prefixes check out.', true);
  else setStatus('addressStatus', 'Invalid Pay Address. ' + pa.reason, false);

  const partsBox = $('payParts');
  partsBox.replaceChildren();
  if (pa.ok) {
    const fps = await partFingerprints(pa.parts);
    const names = {
      authorityPublicKey: 'Authority key 33B', discoveryPublicKey: 'Discovery key 33B',
      encryptionPublicKey: 'Encryption key 33B', nullifierKeyCommitment: 'Nullifier commitment 32B',
    };
    for (const [k, label] of Object.entries(names)) {
      const card = el('article');
      card.append(el('h3', label), el('p', 'fingerprint ' + fps[k]));
      partsBox.append(card);
    }
  }

  $('issue').disabled = !(gate.ok && anchorOk);
  if (!gate.ok && inv.payAddress) {
    setStatus('receiptStatus', 'Locked: ' + gate.errors.join(' '), false);
  } else if (!anchorOk) {
    setStatus('receiptStatus', 'Locked: ' + validateTxHash(anchorRaw).reason, false);
  } else if (gate.ok) {
    setStatus('receiptStatus', 'Invoice passes every gate. Ready to attest.', true);
  }
  renderPreview(inv);
}

function renderPreview(inv) {
  const amount = validateAmount(inv.amount);
  const values = {
    amount: amount.ok ? amount.normalized : '(invalid amount)',
    token: inv.token, purpose: inv.purpose, client: inv.client,
    date: inv.date, payAddressFingerprint: '(bound in receipt, address itself never published)',
  };
  const box = $('preview');
  box.replaceChildren();
  const ul = el('ul');
  for (const f of INVOICE_FIELDS) {
    const li = el('li', shown.has(f)
      ? `Verifier learns ${LABELS[f]}: ${values[f]}`
      : `Verifier does not learn ${LABELS[f]}. Salted commitment only, salt stays with you.`);
    ul.append(li);
  }
  box.append(ul, el('p', 'Exact amount, date and purpose can still correlate a payment. Reveal only what the verifier needs.'));
}

function renderToggles() {
  const box = $('toggles');
  box.replaceChildren();
  for (const f of INVOICE_FIELDS) {
    const b = el('button', (shown.has(f) ? 'Reveal ' : 'Hide ') + LABELS[f], 'toggle' + (shown.has(f) ? ' on' : ''));
    b.onclick = () => {
      if (shown.has(f)) shown.delete(f); else shown.add(f);
      renderToggles();
      refreshGate();
    };
    box.append(b);
  }
}

$('demoAddress').onclick = () => {
  const rnd = (n, prefix) => {
    const b = crypto.getRandomValues(new Uint8Array(n));
    if (prefix) b[0] = Math.random() < 0.5 ? 0x02 : 0x03;
    return b;
  };
  $('payAddress').value = encodePayAddress({
    authorityPublicKey: rnd(33, true), discoveryPublicKey: rnd(33, true),
    encryptionPublicKey: rnd(33, true), nullifierKeyCommitment: rnd(32, false),
  });
  refreshGate();
  setStatus('addressStatus', 'Demo format address generated locally. Structurally valid, not a real recipient. Never send funds to it.', true);
};

for (const id of ['amount', 'token', 'purpose', 'client', 'payAddress', 'anchor']) {
  $(id).addEventListener('input', refreshGate);
}

// ---------- Issue ----------
$('issue').onclick = async () => {
  try {
    const { receipt, openingFile } = await createAttestation({
      invoice: currentInvoice(),
      disclosedFields: [...shown],
      issuerKeyPair: issuer.pair,
      anchorTxHash: $('anchor').value.trim() || null,
    });
    lastReceipt = receipt;
    lastOpening = openingFile;
    $('share').value = location.origin + location.pathname + receiptToShareFragment(receipt);
    $('download').disabled = false;
    $('downloadOpening').disabled = false;
    $('tamper').disabled = false;
    $('counterInput').value = JSON.stringify(receipt);
    $('verifyInput').value = JSON.stringify(receipt);
    setStatus('receiptStatus',
      `Attestation signed by ${issuerFingerprint}. Hidden salts are only in your private opening file.`, true);
    await runVerify(receipt);
  } catch (e) {
    setStatus('receiptStatus', e.message, false);
  }
};
$('download').onclick = () => lastReceipt && downloadJson('edgeveil-receipt.json', lastReceipt);
$('downloadOpening').onclick = () => lastOpening && downloadJson('edgeveil-opening-PRIVATE.json', lastOpening);
$('tamper').onclick = async () => {
  if (!lastReceipt) return;
  const copy = structuredClone(lastReceipt);
  if (copy.body.disclosed.amount) copy.body.disclosed.amount = '999999';
  else copy.body.network = 'Tampered';
  $('verifyInput').value = JSON.stringify(copy);
  await runVerify(copy, 'Tamper test: amount changed after signing.');
};

// ---------- Countersign ----------
$('countersignBtn').onclick = async () => {
  try {
    const receipt = parseReceiptInput($('counterInput').value);
    lastCountersigned = await countersignReceipt(receipt, client.pair, $('counterStatement').value);
    $('downloadCounter').disabled = false;
    $('verifyInput').value = JSON.stringify(lastCountersigned);
    setStatus('counterStatus', `Countersigned by client ${clientFingerprint}. Verify it below.`, true);
    await runVerify(lastCountersigned);
  } catch (e) {
    setStatus('counterStatus', e.message, false);
  }
};
$('downloadCounter').onclick = () => lastCountersigned && downloadJson('edgeveil-receipt-countersigned.json', lastCountersigned);

// ---------- Verify (paste, upload, share link) ----------
async function runVerify(receipt, note = '') {
  const result = await verifyAttestation(receipt, {
    expectedIssuerFingerprint: $('pinFingerprint').value.trim(),
  });
  lastVerifiedAnchor = result.anchor;
  $('checkAnchor').disabled = !result.anchor;
  const box = $('verifyBox');
  box.replaceChildren();
  const card = el('div', undefined, 'preview');
  card.append(el('h3', result.ok ? 'Receipt verifies' : 'Receipt does not verify', result.ok ? 'ok' : 'bad'));
  if (note) card.append(el('p', note));
  const ul = el('ul');
  for (const c of result.checks) {
    ul.append(el('li', `${c.ok ? 'PASS' : 'FAIL'} · ${c.name}: ${c.detail}`));
  }
  card.append(ul);
  card.append(el('h3', 'Disclosed fields'));
  const dl = el('ul');
  const entries = Object.entries(result.disclosed);
  if (!entries.length) dl.append(el('li', 'Nothing disclosed.'));
  for (const [k, v] of entries) dl.append(el('li', `${LABELS[k] ?? k}: ${v}`));
  card.append(dl);
  if (result.hiddenFields.length) {
    card.append(el('p', 'Hidden, commitment only: ' + result.hiddenFields.map((f) => LABELS[f] ?? f).join(', ')));
  }
  if (result.anchor) {
    const p = el('p');
    p.append(document.createTextNode('Payment edge anchor: '));
    const a = el('a', result.anchor.txHash);
    a.href = 'https://bscscan.com/tx/' + result.anchor.txHash;
    a.target = '_blank';
    a.rel = 'noreferrer';
    p.append(a);
    card.append(p);
  }
  const openingRaw = $('openingInput').value.trim();
  if (openingRaw) {
    try {
      const opening = JSON.parse(openingRaw);
      const expected = receipt.body?.hiddenCommitments?.[opening.field];
      const ok = expected && await verifyOpening(opening.field, opening, expected);
      card.append(el('p', ok
        ? `Opening verified. Hidden ${LABELS[opening.field] ?? opening.field} is: ${opening.value}`
        : 'Opening does not match the commitment in this receipt.', ok ? 'ok' : 'bad'));
    } catch {
      card.append(el('p', 'Opening input is not valid JSON.', 'bad'));
    }
  }
  box.append(card);
  return result;
}
$('verifyBtn').onclick = async () => {
  try {
    await runVerify(parseReceiptInput($('verifyInput').value));
  } catch (e) {
    const box = $('verifyBox');
    box.replaceChildren(el('div', e.message, 'preview bad'));
  }
};
$('verifyFile').onchange = async () => {
  const file = $('verifyFile').files?.[0];
  if (!file) return;
  if (file.size > 262144) {
    $('verifyBox').replaceChildren(el('div', 'File too large for a receipt.', 'preview bad'));
    return;
  }
  $('verifyInput').value = await file.text();
  $('verifyBtn').click();
};
$('checkAnchor').onclick = async () => {
  if (!lastVerifiedAnchor) return;
  try {
    const [tx, rcpt] = await Promise.all([
      rpc('eth_getTransactionByHash', [lastVerifiedAnchor.txHash]),
      rpc('eth_getTransactionReceipt', [lastVerifiedAnchor.txHash]),
    ]);
    const s = summarizeAnchorTx(tx, rcpt);
    $('verifyBox').append(el('div',
      s.found
        ? `Anchor live check: ${s.status} at BSC block ${s.blockNumber}, from ${s.from}, to ${s.to}, value ${s.valueBnb} BNB. ${s.detail}`
        : 'Anchor live check: ' + s.detail, 'preview'));
  } catch {
    $('verifyBox').append(el('div', 'Anchor live check failed. RPC unreachable.', 'preview bad'));
  }
};

// ---------- Identity actions ----------
$('exportIdentity').onclick = async () => {
  downloadJson('edgeveil-identity-card.json', {
    type: 'edgeveil-identity-card', fingerprint: issuerFingerprint,
    publicKey: await publicJwk(issuer.pair.publicKey),
    note: 'Share the fingerprint out of band so clients can pin it in the verifier.',
  });
};
$('resetIdentity').onclick = async () => {
  if (!confirm('Reset issuer identity? Old receipts keep verifying, but new receipts get a new fingerprint and clients must re-pin it.')) return;
  const pair = await generateIdentity();
  try { await idbSet('issuer', pair); } catch { /* session only */ }
  issuer = { pair, persistent: true };
  issuerFingerprint = await fingerprintOfJwk(await publicJwk(pair.publicKey));
  $('issuerFingerprint').textContent = issuerFingerprint;
  setStatus('identityStatus', 'New issuer identity created: ' + issuerFingerprint, true);
};

// ---------- Guided demo ----------
async function runDemo() {
  const log = $('demoLog');
  log.replaceChildren();
  const step = (text, ok) => {
    const li = el('li', text, ok === false ? 'bad' : ok === true ? 'ok' : '');
    log.append(li);
    return li;
  };
  const pause = () => new Promise((r) => setTimeout(r, 450));
  setStatus('demoStatus', 'Running with throwaway demo keys...');
  document.getElementById('demo').scrollIntoView({ behavior: 'smooth' });

  step('1. A Pay Address with a broken checksum is rejected before anything is signed.');
  const bad = validatePayAddress('472c4WKAGAKxGec9zT4wEyJpo7y58SkSSNmmicYz5fKuK3aAyWTaEGKmJtfS1b2uwWjwtUMJRkic552v3WdprKSUqvvEFAVKACtg6UKQEn761SfQQvzDNgjSmda29ooHouTctLHRQJHCUXdsnKQp26o1QLhMSpJp5uMFHdNDTystnUE3Rub5fSP9'.slice(0, -1) + '1');
  step('   Rejected: ' + bad.reason, !bad.ok);
  await pause();

  step('2. The real SDK test vector passes: 135 bytes, Base58, CRC32, key prefixes.');
  const vector = '472c4WKAGAKxGec9zT4wEyJpo7y58SkSSNmmicYz5fKuK3aAyWTaEGKmJtfS1b2uwWjwtUMJRkic552v3WdprKSUqvvEFAVKACtg6UKQEn761SfQQvzDNgjSmda29ooHouTctLHRQJHCUXdsnKQp26o1QLhMSpJp5uMFHdNDTystnUE3Rub5fSP9';
  step('   Valid Pay Address from SDK test keys.', validatePayAddress(vector).ok);
  await pause();

  step('3. A zero or negative amount cannot be attested. The gate is in core logic, not just the button.');
  const demoIssuer = { pair: await generateIdentity() };
  const demoClient = { pair: await generateIdentity() };
  let refused = false;
  try {
    await createAttestation({
      invoice: { amount: '0', token: 'USDT', purpose: 'Demo', client: 'Demo Client', payAddress: vector },
      disclosedFields: ['amount'], issuerKeyPair: demoIssuer.pair,
    });
  } catch { refused = true; }
  step('   Zero amount refused.', refused);
  await pause();

  step('4. Valid invoice attested. Client label hidden, salt stays in the private opening file.');
  const { receipt, openingFile } = await createAttestation({
    invoice: { amount: '250', token: 'USDT', purpose: 'Brand design invoice 1042', client: 'Demo Client', payAddress: vector },
    disclosedFields: ['amount', 'token', 'purpose', 'date'],
    issuerKeyPair: demoIssuer.pair,
  });
  step('   Receipt JSON contains no salt field: ' + (!JSON.stringify(receipt).includes('"salt"')), !JSON.stringify(receipt).includes('"salt"'));
  await pause();

  step('5. Tampering with the amount breaks the signature.');
  const tampered = structuredClone(receipt);
  tampered.body.disclosed.amount = '999999';
  step('   Tampered receipt fails verification.', !(await verifyAttestation(tampered)).ok);
  await pause();

  step('6. The client countersigns the exact receipt hash with a different identity.');
  const countered = await countersignReceipt(receipt, demoClient.pair, 'I confirm this invoice and its disclosed fields.');
  const demoFp = await fingerprintOfJwk(await publicJwk(demoIssuer.pair.publicKey));
  const verified = await verifyAttestation(countered, { expectedIssuerFingerprint: demoFp });
  step('   Countersigned receipt verifies with pinned issuer fingerprint ' + demoFp, verified.ok);
  await pause();

  step('7. Later, one hidden field can be opened without revealing the rest.');
  const opened = await verifyOpening('client', openingFile.openings.client, receipt.body.hiddenCommitments.client);
  step('   Hidden client label opening verifies against its commitment.', opened);

  $('verifyInput').value = JSON.stringify(countered);
  $('pinFingerprint').value = demoFp;
  await runVerify(countered, 'Guided demo receipt. Scroll: every check should pass.');
  setStatus('demoStatus', 'Demo complete. Try the tamper button, or paste a receipt with HTML in a field and watch it render as inert text.', true);
}
$('runDemo').onclick = runDemo;
$('runDemoTop').onclick = runDemo;

// ---------- Boot ----------
renderToggles();
refreshGate();
initIdentities();
if (location.hash.startsWith('#verify=')) {
  try {
    const receipt = parseReceiptInput(location.hash);
    $('verifyInput').value = JSON.stringify(receipt);
    runVerify(receipt, 'Loaded from share link.');
    document.getElementById('verify').scrollIntoView();
  } catch {
    setStatus('receiptStatus', 'This verifier link is damaged.', false);
  }
}
