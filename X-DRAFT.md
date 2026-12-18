# X post draft, not posted

Status: draft only. Posting needs explicit user approval naming platform, main account handle verified against the logged in account, and this exact text.

## Main post

AnomaPay hides the middle of a payment. Edgeveil shows the edges.

Scan what a public BSC wallet reveals, validate a recipient Pay Address against the real SDK format, then prove one private invoice selectively. Persistent issuer identity, client countersignature, BSC payment edge anchor, salts never leave the issuer.

Built for the BNB Privacy Hackathon, AnomaPay track. Demo link in reply.

## Reply 1, the honest part

What Edgeveil does not claim: a signed receipt is not a zero knowledge settlement proof. It proves the pinned issuer signed these fields, the client countersigned the same hash, and an anchored edge transaction exists. A live shield needs Heliax backend credentials, so that layer is labelled blocked, not faked.

## Reply 2, builder detail

Fun find while rebuilding: Anoma docs describe Pay Addresses as Base64URL, the SDK source encodes Base58. Edgeveil follows the source and proves validation against the SDK test keys. 14 dependency free tests, including salt absence and no innerHTML rendering of receipt content.

## Attachments to prepare before approval

- Demo video from DEMO-SCRIPT.md, real screen recording.
- Live website link after deploy approval.
- Codebase link after push approval.
