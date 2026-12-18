# Edgeveil codebase manifest, ready to push, not pushed

Status: local only. Nothing has been pushed. Push needs explicit user approval naming the destination repo and account.

## Files

App, static, no dependencies, no build step:

- index.html, page shell, strict Content Security Policy
- style.css
- app.js, UI, imports ./core.js, renders receipt content via textContent only
- core.js, validation, attestation, countersignature, verifier logic

Tests and evidence:

- test/core.test.js, 14 tests, run with node --test test/*.test.js
- docs/PAY-ADDRESS-VECTORS.md, SDK test vector and docs versus source Base64URL versus Base58 evidence

Docs and drafts:

- README.md, install, test, demo, trust model, blocked layer
- SCORE.md, honest score 7.5 of 10 and why it stops there
- DEMO-SCRIPT.md, real screen recording script for after approval
- WEBSITE.md, local run and deploy file list
- X-DRAFT.md and X-DRAFT-FINAL.md, not posted
- SUBMISSION-DRAFT.md and SUBMISSION-DRAFT-FINAL.md, not submitted
- APPROVAL.md, one page approval sheet
- CODEBASE-MANIFEST.md, this file
- .gitignore, env files, credentials, keys, node_modules, generated slides

Video:

- render-video.py, PIL slides plus ffmpeg renderer
- video/edgeveil-pitch.mp4, 1280x720, 63 seconds, h264 plus aac, slide pitch, not a screen recording
- video/slides/, generated slide images, gitignored

## Secret scan

Run locally over this folder, patterns only, no values printed: private key blocks, AWS style keys, GitHub tokens, generic secret assignments, bearer tokens, seed phrase assignments, env files. Result: 0 hits in every category. The only key material in the repo is public keys from the Anoma App SDK test data in docs/PAY-ADDRESS-VECTORS.md, with private keys deliberately not reproduced.

## Push checklist, after approval only

1. User approves destination repo, account and visibility explicitly.
2. Re run node --test test/*.test.js and the secret scan.
3. Confirm the old public edgeveil-anomapay v1 repo is not overwritten or linked as v2 unless the user orders exactly that.
4. Push, then record the repo URL in SUBMISSION-DRAFT-FINAL.md replacing its placeholder.
