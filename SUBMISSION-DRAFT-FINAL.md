# Edgeveil submission final draft, NOT SUBMITTED

Status: local draft only, awaiting approval. The earlier Edgeveil submission was withdrawn by the user because it went out without approval and from the wrong account. This redo must not repeat that.

Track: AnomaPay, Onchain Privacy Made Easy, BNB Privacy Hackathon.

## Approval gate, all required before submitting

1. Platform named explicitly, with the submission account confirmed as the user main account for that platform, matched against the account actually logged in at submit time. If they do not match, stop.
2. Every field below shown to the user exactly as it will be entered, and approved as is. Any edit needs fresh approval.
3. Separate explicit submit approval. Approval to post on X, deploy the website or push code is not approval to submit, and the reverse also holds.
4. Links filled only after their own approvals, replacing every [SESUDAH APPROVAL] placeholder below.

## One line

AnomaPay hides the middle of a payment. Edgeveil shows the public edges, explains who can infer what, and lets a freelancer and client co sign proof of one private invoice without exposing wallet history.

## Problem

Private payments fail at the edges. Users shield funds without understanding that deposit and withdrawal activity can remain public, that unique amounts and timing can correlate entry and exit, and that current proving services still receive witness data. After payment, freelancers face the opposite problem. A client or accountant needs proof of one invoice, but a wallet link exposes balances, other clients and full history. A receipt signed by a fresh key proves nothing, and a receipt carrying its commitment salts lets anyone brute force hidden low entropy fields.

## Solution

Edgeveil is one linear flow. See exposure. Pay privately. Prove selectively.

First, a live read only BNB Smart Chain lookup explains public balance, address reuse, contract status, shielding edge visibility and correlation risk, with findings driven by the actual account state. Second, the freelancer builds one invoice and the recipient Pay Address is decoded into its four real SDK parts, authority, discovery and encryption keys plus nullifier commitment, each shown by fingerprint, beside five observer views. Third, they choose which fields to reveal. Hidden fields become salted commitments whose salts stay in a private opening file, so one field can be opened later without revealing the rest. The receipt is signed by a persistent issuer identity whose fingerprint clients pin out of band, optionally bound to a BSC payment edge transaction hash that verifiers can check live, and countersigned by the client over the exact receipt hash. Verification works by paste, file upload or share link, renders receipt content as inert text only, and rejects receipts that carry a salt. Attestation is refused in core logic until the Pay Address and amount pass validation. A one click guided demo runs rejection, validation, attestation, tamper failure, countersignature, pinned verification and selective opening.

Validation is proven against public keys from the Anoma App SDK test data, encoded exactly as the SDK source encodes. During the rebuild we found the docs describe Base64URL while the SDK source encodes Base58. Edgeveil follows the source and documents the evidence in the repo.

## Trust honesty and limits

The receipt proves the pinned issuer signed the disclosed fields, the client countersigned the same hash when present, hidden fields match commitments when opened, and an anchored edge transaction exists when checked live. It is not a zero knowledge settlement proof and is never presented as one. A live shield, transfer or burn inside Edgeveil needs AnomaPay backend, indexer and Envio credentials from Heliax plus real funds for the first mint, with no BSC testnet in the SDK chain list. That access is not in hand and no outreach has been made, so the blocked layer is labelled in the product instead of mocked. Honest internal score: 7.5 of 10, held down by exactly this blocked live SDK layer. 14 of 14 dependency free tests pass.

## Links, fill only after approvals

Codebase: [SESUDAH APPROVAL]. The previous public repo edgeveil-anomapay holds v1 from the withdrawn submission and must not be linked as this v2 redo.
Website: [SESUDAH APPROVAL]
X post: [SESUDAH APPROVAL]
Video pitch: video/edgeveil-pitch.mp4, 63 second slide pitch, not a screen recording. Hosted URL [SESUDAH APPROVAL]. A real screen recording script is in DEMO-SCRIPT.md if the user prefers that instead.

## Pre submit checklist

- User approves product quality after seeing the local build and video.
- Website deploy approved separately, live URL verified, placeholder replaced.
- Codebase push approved separately, repo URL verified, placeholder replaced.
- X platform, main handle matched to logged in account, exact text approved, post verified, placeholder replaced.
- Submission platform and account confirmed, exact fields shown, separate explicit submit approval given.
