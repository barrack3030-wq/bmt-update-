#!/usr/bin/env python3
"""Menampilkan tabel Ringkasan Keuangan di Beranda dari content/ringkasan-keuangan.json.
Hasilnya ditulis di antara penanda RINGKASAN-KEUANGAN di index.html.
Selama semua angka masih kosong (null), bagian ini tidak ditampilkan.
Jalankan dari mana saja: python3 tools/buat_ringkasan_keuangan.py"""
import datetime, html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / 'content' / 'ringkasan-keuangan.json'
INDEX = ROOT / 'index.html'
MULAI, SELESAI = '<!-- RINGKASAN-KEUANGAN:MULAI -->', '<!-- RINGKASAN-KEUANGAN:SELESAI -->'
BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
         'Agustus', 'September', 'Oktober', 'November', 'Desember']

def e(teks):
    return html.escape(str(teks), quote=True)

def gagal(pesan):
    sys.exit('GAGAL: ' + pesan)

def tanggal(teks, nama):
    try:
        d = datetime.date.fromisoformat(teks)
    except ValueError:
        gagal(f'"{nama}" harus berformat YYYY-MM-DD, misalnya 2026-10-31 (isinya: "{teks}").')
    return d, f'{d.day} {BULAN[d.month - 1]} {d.year}'

def ribuan(n):
    return f'{n:,}'.replace(',', '.')

def format_nilai(n, jenis):
    if n is None:
        return 'Rp <span class="nw">-,-</span>' if jenis == 'rupiah' else '-'
    if isinstance(n, bool) or not isinstance(n, int) or n < 0:
        gagal(f'nilai "{n}" harus bilangan bulat tanpa titik dan tidak negatif.')
    # "Rp" boleh turun ke baris sendiri, angkanya tidak pernah terpotong
    return f'Rp <span class="nw">{ribuan(n)},-</span>' if jenis == 'rupiah' else ribuan(n)

def bangun(data):
    kolom, baris = data['kolom'], data['baris']
    if not kolom or not baris:
        gagal('"kolom" dan "baris" tidak boleh kosong.')
    for k in kolom:
        if k.get('jenis') not in ('rupiah', 'angka'):
            gagal(f'jenis kolom "{k.get("judul")}" harus "rupiah" atau "angka".')
    for b in baris:
        if len(b['nilai']) != len(kolom):
            gagal(f'baris "{b["nama"]}" harus punya {len(kolom)} nilai, bukan {len(b["nilai"])}.')
    if not any(n is not None for b in baris for n in b['nilai']):
        return ''  # belum ada angka: jangan tampilkan apa pun

    if not data.get('posisiPer') or not data.get('diperbarui'):
        gagal('angka sudah diisi, tetapi "posisiPer" dan "diperbarui" masih kosong.')
    d_posisi, t_posisi = tanggal(data['posisiPer'], 'posisiPer')
    d_ubah, t_ubah = tanggal(data['diperbarui'], 'diperbarui')
    if d_ubah < d_posisi:
        gagal('"diperbarui" tidak boleh lebih awal dari "posisiPer".')

    kepala = ''.join(f'<th scope="col">{e(k["judul"])}</th>' for k in kolom)
    isi = ''
    for b in baris:
        sel = ''.join(f'<td>{format_nilai(n, k["jenis"])}</td>' for n, k in zip(b['nilai'], kolom))
        isi += f'            <tr><th scope="row">{e(b["nama"])}</th>{sel}</tr>\n'

    contoh = '<span class="keu-sum__contoh">Data contoh sementara</span>' if data.get('contoh') else ''

    return f'''<section class="keu-sum" id="ringkasan-keuangan" aria-labelledby="keuSumJudul">
      <div class="container">
        <div class="keu-sum__card">
          <div class="keu-sum__bar">
            <h2 class="keu-sum__title" id="keuSumJudul"><small>Ringkasan Keuangan</small>Posisi per <time datetime="{d_posisi.isoformat()}">{t_posisi}</time></h2>
            <a class="keu-sum__more" href="laporan-keuangan.html"><span>Selengkapnya</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></a>
          </div>
          <div class="keu-sum__scroll" tabindex="0" role="region" aria-label="Tabel ringkasan keuangan, geser ke samping bila terpotong">
            <table class="keu-sum__table">
              <thead><tr><th scope="col"><span class="sr-only">Lembaga</span></th>{kepala}</tr></thead>
              <tbody>
{isi}              </tbody>
            </table>
          </div>
          <p class="keu-sum__foot"><span>Terakhir diperbarui: <time datetime="{d_ubah.isoformat()}">{t_ubah}</time></span>{contoh}</p>
        </div>
      </div>
    </section>
'''

def main():
    data = json.loads(DATA.read_text(encoding='utf-8'))
    isi = bangun(data)
    teks = INDEX.read_text(encoding='utf-8')
    pola = re.compile(re.escape(MULAI) + r'.*?' + re.escape(SELESAI), re.S)
    if not pola.search(teks):
        gagal('penanda RINGKASAN-KEUANGAN tidak ditemukan di index.html.')
    baru = pola.sub(lambda _: f'{MULAI}\n{isi}{SELESAI}', teks, count=1)
    if baru != teks:
        INDEX.write_text(baru, encoding='utf-8')
    print('Ringkasan keuangan ditampilkan di Beranda.' if isi else
          'Belum ada angka di content/ringkasan-keuangan.json, bagian ini disembunyikan.')

if __name__ == '__main__':
    main()
