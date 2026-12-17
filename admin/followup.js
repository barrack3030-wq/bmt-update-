// Rekap follow up anggota. Data hanya disimpan di localStorage perangkat ini,
// tidak pernah dikirim ke server atau repo (situs ini publik).
(function () {
  'use strict';
  var KEY = 'bmt-followup-v1';
  var $ = function (id) { return document.getElementById(id); };
  var data = [], editId = null, stored = true;

  try { data = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { stored = false; }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); stored = true; }
    catch (e) { stored = false; }
  }
  function today() {
    var d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function say(text, bad) {
    $('fu-status').textContent = text;
    $('fu-status').className = 'status' + (bad ? ' bad' : '');
  }
  function ofDay() {
    return data.filter(function (x) { return x.tanggal === $('fu-date').value; });
  }
  function clean(v) { return v.replace(/\s+/g, ' ').trim(); }

  function report() {
    var rows = ofDay();
    if (!rows.length) return '';
    var tanggal = new Date($('fu-date').value + 'T00:00:00').toLocaleDateString('id-ID',
      { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    var out = ['*REKAP FOLLOW UP ANGGOTA*', 'BMT Al-Muhajirin', tanggal, 'Total: ' + rows.length + ' orang', ''];
    rows.forEach(function (x, i) {
      out.push('*' + (i + 1) + '. ' + x.nama + '*',
        'Alamat: ' + x.alamat,
        'No. HP: ' + x.hp,
        'Pembiayaan: ' + x.pembiayaan,
        '');
    });
    return out.join('\n').trim();
  }

  function el(tag, text) {
    var n = document.createElement(tag);
    if (text) n.textContent = text;
    return n;
  }
  function button(text, fn) {
    var b = el('button', text);
    b.type = 'button';
    b.className = 'secondary';
    b.addEventListener('click', fn);
    return b;
  }

  function render() {
    var rows = ofDay(), list = $('fu-list');
    list.textContent = '';
    rows.forEach(function (x, i) {
      var li = el('li'), info = el('div');
      li.className = 'item';
      info.appendChild(el('strong', (i + 1) + '. ' + x.nama));
      info.appendChild(el('small', x.alamat + ' · ' + x.hp + ' · ' + x.pembiayaan));
      li.appendChild(info);
      li.appendChild(button('Ubah', function () { edit(x); }));
      li.appendChild(button('Hapus', function () {
        if (!confirm('Hapus data ' + x.nama + '?')) return;
        data = data.filter(function (y) { return y !== x; });
        if (editId === x.id) reset();
        save(); render();
      }));
      list.appendChild(li);
    });
    $('fu-count').textContent = rows.length ? rows.length + ' orang pada tanggal ini.' : 'Belum ada data pada tanggal ini.';
    $('fu-output').value = report();
    ['fu-copy', 'fu-wa', 'fu-download', 'fu-clear'].forEach(function (id) { $(id).disabled = !rows.length; });
    if (!stored) say('Browser ini tidak mengizinkan penyimpanan. Data hilang jika halaman ditutup.', true);
  }

  function toggleCustom() {
    var custom = $('fu-type').value === 'Custom';
    $('fu-custom-wrap').hidden = !custom;
    $('fu-custom').required = custom;
  }
  function reset() {
    editId = null;
    var day = $('fu-date').value; // tanggal rekap tidak ikut dikosongkan
    $('fu-form').reset();
    $('fu-date').value = day;
    $('fu-save').textContent = 'Simpan';
    $('fu-cancel').hidden = true;
    toggleCustom();
  }
  function edit(x) {
    editId = x.id;
    $('fu-name').value = x.nama;
    $('fu-address').value = x.alamat;
    $('fu-phone').value = x.hp;
    var custom = x.pembiayaan.indexOf('Custom: ') === 0;
    $('fu-type').value = custom ? 'Custom' : x.pembiayaan;
    $('fu-custom').value = custom ? x.pembiayaan.slice(8) : '';
    toggleCustom();
    $('fu-save').textContent = 'Simpan perubahan';
    $('fu-cancel').hidden = false;
    $('fu-name').focus();
  }

  $('fu-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var type = $('fu-type').value;
    var row = {
      nama: clean($('fu-name').value),
      alamat: clean($('fu-address').value),
      hp: clean($('fu-phone').value),
      pembiayaan: type === 'Custom' ? 'Custom: ' + clean($('fu-custom').value) : type
    };
    if (!row.nama || !row.alamat || !row.hp || (type === 'Custom' && !clean($('fu-custom').value))) {
      return say('Lengkapi semua isian.', true);
    }
    var old = data.filter(function (x) { return x.id === editId; })[0];
    if (old) Object.assign(old, row);
    else {
      row.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      row.tanggal = $('fu-date').value;
      data.push(row);
    }
    save(); reset(); say('Tersimpan: ' + row.nama); render();
  });
  $('fu-cancel').addEventListener('click', reset);
  $('fu-type').addEventListener('change', toggleCustom);
  $('fu-date').addEventListener('change', function () {
    if (!$('fu-date').value) $('fu-date').value = today();
    reset(); say(''); render();
  });

  $('fu-copy').addEventListener('click', function () {
    var fallback = function () { $('fu-output').select(); say('Salin manual teks yang sudah terpilih.', true); };
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(report()).then(function () { say('Teks rekap disalin.'); }, fallback);
  });
  $('fu-wa').addEventListener('click', function () {
    window.open('https://wa.me/?text=' + encodeURIComponent(report()), '_blank', 'noopener');
  });
  $('fu-download').addEventListener('click', function () {
    var a = el('a');
    a.href = URL.createObjectURL(new Blob([report()], { type: 'text/plain;charset=utf-8' }));
    a.download = 'rekap-follow-up-' + $('fu-date').value + '.txt';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $('fu-clear').addEventListener('click', function () {
    if (!confirm('Hapus semua data pada tanggal ini?')) return;
    var day = $('fu-date').value;
    data = data.filter(function (x) { return x.tanggal !== day; });
    save(); reset(); say('Data tanggal ini dihapus.'); render();
  });

  $('fu-date').value = today();
  toggleCustom();
  render();
})();
