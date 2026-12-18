# Pay Address format, evidence and test vector

Checked 18 Dec 2026, read only. The SDK was not installed and its code was not run.

## Sources

- Anoma docs, Getting Started and Key Management, docs.anoma.net. Both describe a Pay Address as a 180 character Base64URL string over 135 bytes: authority public key 33, discovery public key 33, encryption public key 33, nullifier key commitment 32, CRC32 checksum 4. CRC covers the first 131 bytes.
- Anoma App SDK source, github.com/anoma/anoma-app-sdk, src/keys/payAddress.ts, commit 7358d3a0f41797b9e732872fd4b86e54166dd270. The encoder concatenates the same four parts, appends CRC32 as big endian uint32, and encodes with the bs58 package. That is Base58, not Base64URL. A 135 byte payload encodes to about 184 Base58 characters.
- SDK test data, src/keys/tests/data.json. Zero seed keyring public keys, used below. Private keys from that file are deliberately not reproduced here.

## Discrepancy verdict

Docs and source disagree on the outer encoding. Source wins for validation, because the live app and SDK consumers must agree with the encoder that produced real addresses. Edgeveil validates Base58, rejects Base64 characters with an explanatory error, and additionally requires compressed secp256k1 prefixes 02 or 03 on the three 33 byte keys, which real keys always carry and the SDK decoder does not check. If Anoma ships the Base64URL form later, the validator is one function to change and the test vector will catch the drift.

## Vector

Public parts from SDK test data:

- authority 03206be06042ee804781f514890dc184c704c7d0d5dcf479cf6e85180bf48b35ba
- discovery 02c3bfd65ec376165103c80aa1030e4ed78c1074ed3a5808563cc8ec485ee04960
- encryption 0374af1f74c134cae7f2c0dfba7b6dc05bc601880574f0adb17e9ffb8f5c505f70
- nullifier commitment 060291d07e149a38a9b6fd3fd5373aa8d66cf267a31037c39dabaabaa1e9a056

CRC32 of the 131 key bytes is 0xd33c3bf8, appended big endian. Base58 encoding of the 135 bytes:

472c4WKAGAKxGec9zT4wEyJpo7y58SkSSNmmicYz5fKuK3aAyWTaEGKmJtfS1b2uwWjwtUMJRkic552v3WdprKSUqvvEFAVKACtg6UKQEn761SfQQvzDNgjSmda29ooHouTctLHRQJHCUXdsnKQp26o1QLhMSpJp5uMFHdNDTystnUE3Rub5fSP9

The expected string was computed independently in Python with binascii.crc32 and a hand rolled Base58 encoder, then asserted against the JavaScript implementation in test/core.test.js. Mutating the last character, truncating, or swapping a key prefix while keeping a valid checksum all fail validation in tests.
