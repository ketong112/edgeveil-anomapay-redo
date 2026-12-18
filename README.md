# Edgeveil for AnomaPay, v2 redo

See exposure. Pay privately. Prove selectively.

Edgeveil is a BNB Privacy Hackathon prototype for the AnomaPay track. AnomaPay hides the middle of a payment. Edgeveil makes the public edges and trust boundaries understandable before a freelancer shields an invoice, then lets both sides sign one selective disclosure receipt without exposing wallet history.

## What changed in the redo

The first version scored an honest 4.5 of 10 in internal audit. Every P0 from that audit is fixed and covered by tests.

1. Salt leak closed. Hidden fields are salted SHA 256 commitments and the salt never enters the receipt. Salts live in a private opening file the issuer keeps. One field can be opened later without revealing the rest. The verifier rejects any receipt that carries a salt.
2. HTML injection closed. Receipt and user content renders through textContent only. There is no innerHTML in the app, a test enforces it, and the page ships a strict Content Security Policy.
3. Attestation gate enforced. Core logic refuses to sign unless the recipient Pay Address passes the real SDK format check and the amount is a sane positive decimal. The button state is only a mirror of the core gate.
4. Persistent issuer identity. One keypair per browser, stored in IndexedDB, same fingerprint on every receipt. Verifiers can pin the fingerprint received out of band, so a stranger signing their own receipt is visibly a stranger.
5. Client countersignature. The client signs the exact receipt hash with their own persistent identity. Self countersignature by the issuer is flagged as adding no trust.
6. Payment edge anchor. An optional BSC transaction hash is bound into the signed body and can be checked live against a public RPC. The anchor proves a public edge transaction exists. It does not prove shielded settlement, and the UI says so.
7. Real Pay Address test vector. Validation is proven against public keys from the Anoma App SDK test data, encoded exactly as the SDK source encodes. See docs/PAY-ADDRESS-VECTORS.md, including a docs versus source discrepancy we found.
8. Guided demo and full verifier. One click runs rejection, validation, attestation, tamper failure, countersignature, pinned verification and selective opening. The verifier accepts paste, file upload and share links.

## Flow

1. Scan a public BNB Smart Chain address through a read only public RPC. Findings are data driven: balance, reuse, contract status, shielding edge, correlation.
2. Build one freelancer invoice. The recipient Pay Address is decoded into its four real parts, authority, discovery and encryption keys plus nullifier commitment, each shown by fingerprint.
3. Compare five observer views: public observer, client, accountant, exchange at an edge, AnomaPay services.
4. Choose which invoice fields to reveal. Hidden fields become commitments, salts stay private.
5. Sign with the persistent issuer identity. Optionally bind a BSC payment edge anchor.
6. The client countersigns. Anyone verifies by paste, upload or link, with optional fingerprint pinning and one field opening.

## Trust shift, stated plainly

What Edgeveil proves: the disclosed fields match what the pinned issuer identity signed, the client countersigned the same receipt hash if present, hidden fields match their commitments when opened, and an anchored BSC transaction exists if the live check passes.

What Edgeveil does not prove: that a shielded AnomaPay transfer settled. A receipt plus anchor plus countersignature is strong social and edge evidence. It is not a zero knowledge settlement proof, and nothing in the product claims otherwise.

Who still sees what: public observers see shielding and unshielding edges. Current AnomaPay proving and transaction services receive witness data to generate proofs and relay transactions. They cannot steal funds, but metadata trust exists. The RPC provider sees exposure scan and anchor queries. Exact amount, date and purpose can correlate a payment even when other fields stay hidden.

## Blocked, not faked

A live shield, transfer or burn inside Edgeveil needs AnomaPay backend, indexer and Envio credentials. The official build guide says to contact Heliax for credentials. That access is not in hand and no outreach has been made. The first mint also needs real ERC20 funds plus Permit2 approval on a supported mainnet, and there is no BSC testnet in the SDK chain list. Edgeveil therefore does the layer that works today with zero funds and zero accounts, and labels the blocked layer instead of mocking it.

## Run locally

```bash
python3 -m http.server 4173
```

Open http://localhost:4173

## Test

```bash
node --test test/*.test.js
```

14 tests, no dependencies. They cover the SDK vector, checksum and prefix rejection, amount and invoice gates, salt absence, opening verification, fingerprint pinning, countersignature binding, anchor format, receipt parsing, and the no innerHTML rule.

## Safety

No seed phrase. No private key import. No password. No funds. No account. No upload. Wallet lookup is read only and the RPC provider can see the query. The demo Pay Address is structurally valid random keys. Never send funds to it.

## Install

No install step and no dependencies. The app is plain HTML, CSS and JavaScript modules. Node is only needed for the tests, Python 3 with Pillow plus ffmpeg only for re-rendering the pitch video.

## Demo

Run the local server above, open the page, click Run the guided demo. One click runs rejection, validation, attestation, tamper failure, countersignature, pinned verification and selective opening with throwaway demo keys.

Demo video: video/edgeveil-demo-screenrec.mp4, a 45 second screen recording of the real UI.

## Status

Live demo: https://ketong112.github.io/edgeveil-anomapay-redo/ . Built for the BNB Privacy Hackathon, AnomaPay track.
