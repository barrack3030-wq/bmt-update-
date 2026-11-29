# Berita dan artikel
- Data tiap tulisan ada di `content/berita.json` (`jenis`: `berita` atau `artikel`; `slug` unik).
- Setelah mengubah data, jalankan `python3 tools/buat_halaman.py`. Jangan menyunting `berita/*.html` dan `artikel/*.html` langsung.
- Tulisan baru juga perlu kartu di daftarnya: `berita.html` (berita) atau `artikel.html` (artikel).
- `detail-berita.html` hanya mengalihkan link lama; tidak perlu ditambah untuk tulisan baru.
