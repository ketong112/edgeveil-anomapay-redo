# APPROVAL, Edgeveil for AnomaPay, redo lokal

Satu halaman. Paket ini lokal saja. Belum ada posting, submit, push, deploy, atau outreach apa pun dari redo ini, dan tidak ada akun user yang dipakai.

## Produk

Edgeveil menunjukkan siapa bisa lihat apa di pembayaran privat AnomaPay. Scan wallet BSC read only, validasi Pay Address sesuai format SDK asli, invoice dengan selective disclosure, salt tidak masuk receipt, identitas issuer persisten yang fingerprintnya bisa di pin, countersignature klien, anchor transaksi edge BSC opsional, verifier paste, upload, atau share link.

## Kenapa track AnomaPay

AnomaPay menyembunyikan tengah pembayaran, tapi edge publik dan batas trust tetap membingungkan user. Edgeveil mengisi lapisan itu: exposure sebelum shield, penjelasan lima observer view, dan bukti satu invoice sesudah bayar tanpa membuka riwayat wallet. Itu langsung menyentuh tema track, onchain privacy made easy, dari sisi yang bisa dikerjakan hari ini tanpa dana dan tanpa akun.

## Bukti

- Test 14/14 lulus, tanpa dependency, dijalankan ulang saat paket ini dilengkapi: node --test test/*.test.js.
- Validasi Pay Address terbukti lawan public key dari test data Anoma App SDK. Docs bilang Base64URL, source SDK encode Base58, Edgeveil ikut source, bukti di docs/PAY-ADDRESS-VECTORS.md.
- Salt tidak pernah masuk receipt dan verifier menolak receipt yang membawa salt, terbukti test. Satu field bisa dibuka belakangan tanpa membuka sisanya.
- Countersignature mengikat hash receipt yang persis sama, self countersignature ditandai.
- Skor jujur 7,5/10, naik dari 4,5/10 versi pertama, alasan berhenti di 7,5 ada di SCORE.md.
- Video video/edgeveil-pitch.mp4, 1280x720, 63 detik, h264 plus aac, slide pitch dari render-video.py. Bukan screen recording dan tidak diklaim begitu. Script rekaman asli ada di DEMO-SCRIPT.md.
- Website lokal utuh: index.html merujuk style.css dan app.js, app.js import core.js, semua ada. Cara jalan lokal dan daftar file deploy di WEBSITE.md.
- Codebase siap push tanpa push: .gitignore, CODEBASE-MANIFEST.md, secret scan pola saja tanpa mencetak nilai, hasil 0 temuan di semua kategori.

## Limit, apa adanya

- Aksi SDK live blocked: shield, transfer, burn di dalam Edgeveil butuh kredensial backend, indexer, dan Envio dari Heliax, belum di tangan, belum ada outreach.
- Mint pertama butuh dana ERC20 asli plus approval Permit2, dan tidak ada BSC testnet di daftar chain SDK.
- Attestation bukan ZK settlement proof. Receipt plus anchor plus countersignature adalah bukti edge dan sosial, bukan bukti settlement shielded.
- Repo dan website lama edgeveil-anomapay pernah publik dari submit lama yang user cabut karena tanpa approval dan posting akun salah. Status itu apa adanya: yang publik itu v1, bukan redo ini, tidak boleh dilink sebagai v2, dan paket ini tidak mengupdate, push, atau redeploy apa pun ke sana.

## Checklist paket

- [x] README, SCORE, DEMO-SCRIPT dibaca dan jadi sumber angka, tidak ada angka karangan
- [x] Video slide 45 sampai 75 detik, limit blocked Heliax dan bukan ZK proof tampil di slide, ffprobe dan frame dicek visual
- [x] Website referensi lokal dicek, WEBSITE.md ada, URL placeholder [SESUDAH APPROVAL]
- [x] .gitignore, CODEBASE-MANIFEST.md, secret scan bersih, README install, test, demo
- [x] X-DRAFT-FINAL.md dan SUBMISSION-DRAFT-FINAL.md, placeholder [SESUDAH APPROVAL], gerbang izin eksplisit, limit tetap
- [x] Test dijalankan, hasil dicatat apa adanya

## Butuh izin eksplisit user, satu per satu

1. Deploy website: platform dan akun disebut, URL hasil dicek, baru placeholder diganti.
2. Push codebase: repo tujuan, akun, dan visibility disebut. Repo lama v1 tidak ditimpa atau dilink sebagai v2 kecuali user perintahkan persis itu.
3. Posting X: platform X, handle akun utama disebut user dan dicocokkan dengan akun yang sedang login, isi persis di X-DRAFT-FINAL.md disetujui apa adanya. Akun tidak cocok, stop.
4. Submit hackathon: platform dan akun submission dikonfirmasi akun utama user, semua field persis ditunjukkan, izin submit terpisah. Izin posting bukan izin submit, dan sebaliknya.
5. Outreach ke Heliax soal kredensial: belum dilakukan, hanya kalau user perintahkan.

Izin mengerjakan paket bukan izin posting, submit, push, deploy, outreach, atau memakai akun mana pun yang sedang login.

## Keputusan user

- [ ] Setuju lanjut, sebut langkah mana saja yang diizinkan dari daftar di atas
- [ ] Minta revisi, sebut bagian mana
- [ ] Parkir atau skip track ini
