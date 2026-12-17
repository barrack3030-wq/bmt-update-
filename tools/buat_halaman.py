#!/usr/bin/env python3
"""Membuat satu halaman untuk tiap isi content/berita.json (berita/ dan artikel/),
lalu menampilkan 3 berita dan 3 artikel terbaru di index.html.
Jalankan dari mana saja: python3 tools/buat_halaman.py"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://bmtalmuhajirin.co.id/'
JENIS = {'berita': ('Laporan Kegiatan', 'berita.html', 'Berita'),
         'artikel': ('Artikel & Edukasi', 'artikel.html', 'Artikel')}

def e(teks):
    return html.escape(teks, quote=True)

def relatif(src):
    return src if src.startswith('http') else '../' + src

def rekomendasi(semua, ini):
    hasil = ''
    for jenis, judul in (('artikel', 'Baca Artikel Lainnya'), ('berita', 'Baca Berita Lainnya')):
        links = ''.join(
            f'<a class="recommendation-link" href="../{x["jenis"]}/{x["slug"]}.html"><small>{e(x["category"])}</small><strong>{e(x["title"])}</strong></a>'
            for x in semua if x['jenis'] == jenis and x is not ini)
        links = links or '<p class="recommendation-empty">Belum ada bacaan lainnya.</p>'
        hasil += f'      <section class="recommendation-group"><h2 class="recommendation-heading">{judul}</h2><div class="recommendation-list">{links}</div></section>\n'
    return hasil

def terbaru(semua, jenis, jumlah=3):
    """Urut menurut "terbit" (YYYY-MM-DD); yang belum bertanggal di belakang."""
    return sorted((x for x in semua if x['jenis'] == jenis),
                  key=lambda x: x.get('terbit', ''), reverse=True)[:jumlah]

def keterangan(x):
    # tanggal hanya ditampilkan bila sudah diisi
    tanggal = f' &middot; {e(x["date"])}' if x.get('terbit') else ''
    return e(x['category']) + tanggal

def kartu_berita(i, x):
    utama = ' program-tile--lead' if i == 0 else ''
    ringkasan = f'<p>{e(x["ringkasan"])}</p>' if i == 0 and x.get('ringkasan') else ''
    return (f'          <a class="program-tile{utama}" href="berita/{x["slug"]}.html">\n'
            f'            <img width="800" height="{900 if i == 0 else 450}" loading="lazy" alt="{e(x["alt"])}" src="{e(x["image"])}" />\n'
            f'            <div class="program-tile__body"><div class="program-tile__meta">{keterangan(x)}</div>'
            f'<h3>{e(x.get("judulSingkat") or x["title"])}</h3>{ringkasan}</div>\n'
            f'          </a>\n')

def kartu_artikel(i, x):
    return (f'          <a class="home-article" href="artikel/{x["slug"]}.html">\n'
            f'            <img width="600" height="450" loading="lazy" alt="{e(x["alt"])}" src="{e(x["image"])}" />\n'
            f'            <div class="home-article__body"><div class="home-article__meta">{keterangan(x)}</div>'
            f'<h3>{e(x["title"])}</h3></div>\n'
            f'          </a>\n')

def perbarui_beranda(semua):
    berkas = ROOT / 'index.html'
    isi = berkas.read_bytes().decode('utf-8')
    for nama, jenis, kartu in (('BERITA-TERBARU', 'berita', kartu_berita),
                               ('ARTIKEL-TERBARU', 'artikel', kartu_artikel)):
        blok = ''.join(kartu(i, x) for i, x in enumerate(terbaru(semua, jenis)))
        pola = f'(<!-- {nama}:MULAI -->\\r?\\n).*?(<!-- {nama}:SELESAI -->)'
        isi, n = re.subn(pola, lambda m: m[1] + blok + m[2], isi, flags=re.S)
        assert n == 1, f'penanda {nama} tidak ditemukan di index.html'
    berkas.write_bytes(isi.encode('utf-8'))
    print('index.html')

KATEGORI_BAITUL_MAAL = ('Baitul Maal & Sosial', 'Sosial Umat')

def perbarui_baitul_maal(semua):
    """Berita utama, daftar berita, dan slider foto di baitul-maal.html (hanya berita Baitul Maal)."""
    pilihan = sorted((x for x in semua if x['jenis'] == 'berita'
                      and (x['category'] in KATEGORI_BAITUL_MAAL or x.get('baitulMaal'))),
                     key=lambda x: x.get('terbit', ''), reverse=True)
    if not pilihan:
        return
    u = pilihan[0]
    utama = (f'          <a class="bm-lead" href="berita/{u["slug"]}.html">\n'
             f'            <img width="800" height="500" alt="{e(u["alt"])}" src="{e(u["image"])}" />\n'
             f'            <div class="bm-lead__body"><div class="bm-meta">{keterangan(u)}</div><h2>{e(u["title"])}</h2></div>\n'
             f'          </a>\n')
    daftar = ''.join(
        f'            <li><a href="berita/{x["slug"]}.html"><img width="96" height="72" loading="lazy" alt="" src="{e(x["image"])}" />'
        f'<span><small class="bm-meta">{keterangan(x)}</small><strong>{e(x.get("judulSingkat") or x["title"])}</strong></span></a></li>\n'
        for x in pilihan[1:7])
    slide = ''.join(
        f'              <a class="bm-slide" href="berita/{x["slug"]}.html"><img loading="lazy" width="600" height="600" alt="{e(x["alt"])}" src="{e(x["image"])}" />'
        f'<span>{e(x.get("judulSingkat") or x["title"])}</span></a>\n'
        for x in pilihan[:5])
    berkas = ROOT / 'baitul-maal.html'
    isi = berkas.read_bytes().decode('utf-8')
    for nama, blok in (('BM-UTAMA', utama), ('BM-DAFTAR', daftar), ('BM-SLIDER', slide)):
        pola = f'(<!-- {nama}:MULAI -->\\r?\\n).*?([ \\t]*<!-- {nama}:SELESAI -->)'
        isi, n = re.subn(pola, lambda m: m[1] + blok + m[2], isi, flags=re.S)
        assert n == 1, f'penanda {nama} tidak ditemukan di baitul-maal.html'
    berkas.write_bytes(isi.encode('utf-8'))
    print('baitul-maal.html')

def buat_sitemap(semua):
    """Menulis sitemap.xml: semua halaman di akar, artikel/, dan berita/ yang tidak ber-noindex."""
    terbit = {f'{x["jenis"]}/{x["slug"]}.html': x['terbit'] for x in semua if x.get('terbit')}
    baris = []
    for berkas in sorted(ROOT.glob('*.html')) + sorted(ROOT.glob('artikel/*.html')) + sorted(ROOT.glob('berita/*.html')):
        isi = berkas.read_text(encoding='utf-8', errors='ignore')
        if re.search(r'<meta[^>]+name="robots"[^>]+noindex', isi, re.I):
            continue
        rel = berkas.relative_to(ROOT).as_posix()
        url = SITE if rel == 'index.html' else SITE + rel
        tgl = terbit.get(rel)
        if not tgl:
            m = re.search(r'(?:article:published_time" content="|"datePublished": ")(\d{4}-\d{2}-\d{2})', isi)
            tgl = m[1] if m else None
        lastmod = f'<lastmod>{tgl}</lastmod>' if tgl else ''
        baris.append(f'  <url><loc>{url}</loc>{lastmod}</url>')
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + '\n'.join(baris) + '\n</urlset>\n')
    (ROOT / 'sitemap.xml').write_text(xml, encoding='utf-8')
    print(f'sitemap.xml ({len(baris)} halaman)')

def main():
    semua = json.loads((ROOT / 'content/berita.json').read_text(encoding='utf-8'))
    template = (ROOT / 'tools/template-detail.html').read_text(encoding='utf-8')
    slugs = [(x['jenis'], x['slug']) for x in semua]
    assert len(slugs) == len(set(slugs)), 'slug ganda'
    for x in semua:
        assert re.fullmatch(r'[a-z0-9-]+', x['slug']), x['slug']
        jenis, daftar, nama = JENIS[x['jenis']]
        gambar = x['image']
        # isi "body" boleh memuat HTML sederhana (mis. <strong>)
        # judul bagian (<h2>/<h3>) tidak dibungkus <p>
        isi = ''.join(p if p.startswith(('<h2>', '<h3>', '<div')) else f'<p>{p}</p>' for p in x['body'])
        isi += ''.join(f'<figure><img src="{e(relatif(g["src"]))}" alt="{e(g["caption"])}" loading="lazy"><figcaption>{e(g["caption"])}</figcaption></figure>'
                       for g in x.get('gallery', []))
        ringkas = html.unescape(re.sub(r'<[^>]+>', '', x['body'][0]))
        if len(ringkas) > 160:
            ringkas = ringkas[:157].rsplit(' ', 1)[0] + '…'
        nilai = {
            'judul': e(x['title']), 'ringkas': e(x.get('metaDescription') or ringkas),
            'judul_seo': e(x.get('seoTitle') or f'{x["title"]} — BMT Al-Muhajirin'), 'url': f'{SITE}{x["jenis"]}/{x["slug"]}.html',
            'og_image': e(gambar if gambar.startswith('http') else SITE + gambar),
            'jenis': e(jenis), 'daftar': daftar, 'nama_daftar': nama,
            'kategori': e(x['category']), 'tanggal': e(x['date']),
            'gambar': e(relatif(gambar)), 'alt': e(x['alt']), 'isi': isi,
            'catatan': f'      <div class="notice">{e(x["notice"])}</div>\n' if x.get('notice') else '',
            'rekomendasi': rekomendasi(semua, x),
        }
        halaman = re.sub(r'\{\{(\w+)\}\}', lambda m: nilai[m[1]], template)
        tujuan = ROOT / x['jenis'] / f'{x["slug"]}.html'
        tujuan.parent.mkdir(exist_ok=True)
        tujuan.write_text(halaman, encoding='utf-8')
        print(tujuan.relative_to(ROOT))
    perbarui_beranda(semua)
    perbarui_baitul_maal(semua)
    buat_sitemap(semua)

if __name__ == '__main__':
    main()
