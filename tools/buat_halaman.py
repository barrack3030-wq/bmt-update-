#!/usr/bin/env python3
"""Membuat satu halaman untuk tiap isi content/berita.json (berita/ dan artikel/).
Jalankan dari mana saja: python3 tools/buat_halaman.py"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://barrack3030-wq.github.io/bmt-update-/'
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
        isi = ''.join(f'<p>{p}</p>' for p in x['body'])
        isi += ''.join(f'<figure><img src="{e(relatif(g["src"]))}" alt="{e(g["caption"])}" loading="lazy"><figcaption>{e(g["caption"])}</figcaption></figure>'
                       for g in x.get('gallery', []))
        ringkas = html.unescape(re.sub(r'<[^>]+>', '', x['body'][0]))
        if len(ringkas) > 160:
            ringkas = ringkas[:157].rsplit(' ', 1)[0] + '…'
        nilai = {
            'judul': e(x['title']), 'ringkas': e(ringkas), 'url': f'{SITE}{x["jenis"]}/{x["slug"]}.html',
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

if __name__ == '__main__':
    main()
