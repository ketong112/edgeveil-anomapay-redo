# Honest score, Edgeveil v2 redo

Before: 4.5 of 10, internal audit 18 Dec 2026.
Now: 7.5 of 10.

Why it moved: every P0 is fixed and test proven. Salt stays with the issuer and openings reveal one field at a time. Receipt rendering has no HTML injection surface and a test guards it. Attestation refuses invalid Pay Address or amount in core logic. Issuer identity persists with a pinnable fingerprint. The client countersigns the exact receipt hash. A BSC payment edge anchor binds into the signed body and checks live. Pay Address validation is proven against SDK test keys, and the docs versus source encoding discrepancy is documented with evidence. Guided demo runs the full story in one click. Verifier accepts paste, upload and share link. 14 of 14 tests pass, no dependencies.

Why it stops at 7.5: there is still no live AnomaPay SDK action. No shield, transfer, burn or balance inside Edgeveil, because backend, indexer and Envio credentials are gated by Heliax and the first mint needs real funds with no BSC testnet path. That is marked BLOCKED in the product, README and submission draft. No outreach was made. A competitor receipt concept exists in the same track, so differentiation rests on the edges and observer framing, the two sided signature flow, and the trust honesty. Video is a script, not yet a recording. Nothing is deployed, pushed, posted or submitted.

Path to 8.5: Heliax credentials granted, one real mint or transfer anchored end to end, video recorded from the live app. None of that is claimed today.
