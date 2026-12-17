# Berita dan artikel
- Data tiap tulisan ada di `content/berita.json` (`jenis`: `berita` atau `artikel`; `slug` unik).
- Setelah mengubah data, jalankan `python3 tools/buat_halaman.py`. Jangan menyunting `berita/*.html` dan `artikel/*.html` langsung.
- Tulisan baru juga perlu kartu di daftarnya: `berita.html` (berita) atau `artikel.html` (artikel).
- Di `artikel.html`, artikel baru menjadi kartu utama (`article-lead`); kartu utama lama pindah ke urutan pertama `articles-stack` (`article-item`), dan kartu ke-4 di situ pindah ke awal `articles-more__grid` (tanpa kelas `js-reveal-right`/`js-clip-reveal`).
- `detail-berita.html` hanya mengalihkan link lama; tidak perlu ditambah untuk tulisan baru.
- Isi `terbit` (YYYY-MM-DD) pada tulisan baru: Beranda otomatis menampilkan 3 berita dan 3 artikel terbaru. Opsional: `judulSingkat`, `ringkasan` untuk kartu.
- Jangan menyunting isi di antara penanda `...-TERBARU` pada `index.html`.
- `baitul-maal.html` otomatis menampilkan berita berkategori `Baitul Maal & Sosial` atau `Sosial Umat`, atau yang diberi `"baitulMaal": true`. Jangan menyunting isi di antara penanda `BM-...`.
