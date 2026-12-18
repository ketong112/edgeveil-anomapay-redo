# APPROVAL FINAL, AnomaPay Edgeveil redo

Paket lokal lengkap, belum push, deploy, posting, atau submit. Menunggu approval user satu per satu seperti track sebelumnya.

## Produk dan fungsi

Edgeveil menunjukkan siapa bisa lihat apa di pembayaran privat AnomaPay. Scan wallet BSC read only, validasi Pay Address sesuai format SDK asli, invoice dengan selective disclosure, salt tidak masuk receipt, identitas issuer persisten, countersignature klien, anchor transaksi edge BSC opsional, verifier paste, upload, atau share link.

Track: AnomaPay, Onchain Privacy Made Easy, BNB Privacy Hackathon.

## Bukti

- Test 14/14 lulus, dijalankan ulang 18 Des 2026: node --test test/*.test.js.
- Validasi Pay Address lawan public key test data Anoma App SDK. Docs bilang Base64URL, source SDK encode Base58, Edgeveil ikut source, bukti di docs/PAY-ADDRESS-VECTORS.md.
- Guided demo live di UI: alamat checksum rusak ditolak, vektor SDK asli lolos, amount nol ditolak, receipt tanpa field salt, tamper gagal, countersignature terverifikasi dengan fingerprint terpin, hidden field dibuka selektif.
- Skor jujur 7,5/10, naik dari 4,5/10 versi pertama.
- Secret scan pola 0 temuan.

## Limit jujur, wajib tetap di semua teks

- Aksi SDK live blocked: shield, transfer, burn di dalam Edgeveil butuh kredensial backend, indexer, dan Envio dari Heliax, belum di tangan, belum ada outreach.
- Mint pertama butuh dana ERC20 asli plus approval Permit2, tidak ada BSC testnet di daftar chain SDK.
- Signed receipt bukan bukti settlement shielded dan tidak diklaim begitu.
- Repo dan website lama edgeveil-anomapay adalah v1 dari submit lama yang dicabut user. Redo ini tidak boleh dilink sebagai v2 ke sana. Push harus repo baru kecuali user perintahkan persis lain.

## Paket file

- Video screen recording 45 detik 1280x720: video/edgeveil-demo-screenrec.mp4
- Logo 1024x1024: logo.png
- Empat images HackQuest 1280x720 dari UI asli dengan interaksi sungguhan: images/edgeveil-1-hero.png, images/edgeveil-2-guided-demo.png, images/edgeveil-3-invoice.png, images/edgeveil-4-trust.png
- Website lokal: index.html, style.css, app.js, core.js, tanpa dependency, tanpa build step.
- Draft submit: SUBMISSION-DRAFT-FINAL.md. Manifest: CODEBASE-MANIFEST.md.

## Draft X persis, 273 dari 280, placeholder link dihitung 23

AnomaPay hides the middle of a payment. Edgeveil shows the edges. It scans a BSC wallet, validates a Pay Address, and selectively proves one invoice. Signed receipts do not prove settlement. Built for the BNB Privacy Hackathon, AnomaPay track. Demo: [link]

## Field HackQuest siap

Ecosystem BNB Smart Chain, Mainnet read only karena tidak ada kontrak deploy dan scan BSC mainnet, Team Intro ardi ketong solo builder, wallet connect Wallet HackQuest Ketong yang sama dengan track lain, kalau tidak langsung terkonek dibiarkan user yang konekin, target skor 90 tanpa wallet dan 100 dengan wallet.

## Urutan sesudah approval

Push repo baru, deploy website, upload video, posting X lewat Chrome user akun login apa adanya, submit HackQuest lengkap logo dan empat images. Catatan, batas entry per orang belum tertulis resmi.
