(function () {
  'use strict';
  var REPO = 'barrack3030-wq/bmt-update-';
  var BRANCH = 'main';
  var DIR = 'images/pustaka-foto';
  var INDEX = 'content/pustaka-foto.json';
  var PAGES = 'https://barrack3030-wq.github.io/bmt-update-/';
  var RAW = 'https://raw.githubusercontent.com/' + REPO + '/' + BRANCH + '/';
  var API = 'https://api.github.com/repos/' + REPO + '/';
  var KEY = 'bmt-upload-token';
  var IMAGE = /\.(jpe?g|png|webp|gif|avif)$/i;

  function $(id) { return document.getElementById(id); }
  var queue = [];   // {file, row, info, blob, ext}
  var latest = [];  // path foto dari upload terakhir
  var all = [];     // semua path foto di repo
  var busy = false;

  /* ---------- token ---------- */
  function store(value) {
    try { value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY); } catch (e) {}
  }
  try { $('token').value = localStorage.getItem(KEY) || ''; $('remember').checked = !!$('token').value; } catch (e) {}
  function saveToken() { store($('remember').checked ? $('token').value.trim() : ''); }
  $('token').addEventListener('change', saveToken);
  $('remember').addEventListener('change', saveToken);
  $('forget').addEventListener('click', function () { store(''); $('token').value = ''; $('remember').checked = false; });

  /* ---------- GitHub API ---------- */
  async function api(path, method, body) {
    var headers = { Accept: 'application/vnd.github+json' };
    var token = $('token').value.trim();
    if (token) headers.Authorization = 'Bearer ' + token;
    var res = await fetch(API + path, { method: method || 'GET', headers: headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) {
      var detail = '';
      try { detail = (await res.json()).message; } catch (e) {}
      var msg = res.status === 401 ? 'Token salah atau kedaluwarsa.'
        : res.status === 403 || res.status === 404 ? 'Akses ditolak. Pastikan token punya izin Contents: Read and write untuk repo ini (atau tunggu bila terkena batas GitHub).'
        : 'GitHub menolak permintaan.';
      var err = new Error(msg + ' (' + res.status + (detail ? ': ' + detail : '') + ')');
      err.status = res.status;
      throw err;
    }
    return res.json();
  }
  async function snapshot() {
    var ref = await api('git/ref/heads/' + BRANCH);
    var commit = await api('git/commits/' + ref.object.sha);
    var tree = await api('git/trees/' + commit.tree.sha + '?recursive=1');
    return { head: ref.object.sha, tree: commit.tree.sha, files: tree.tree };
  }
  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result.split(',')[1]); };
      reader.onerror = function () { reject(new Error('File tidak dapat dibaca.')); };
      reader.readAsDataURL(blob);
    });
  }
  function fromBase64(text) {
    var bin = atob(text.replace(/\s/g, ''));
    return new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); }));
  }

  /* ---------- kompres ---------- */
  function decode(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error(/\.hei[cf]$/i.test(file.name) ? 'Format HEIC tidak didukung browser ini. Ubah ke JPG dulu.' : 'Foto rusak atau formatnya tidak didukung.'));
      };
      img.src = url;
    });
  }
  function encode(canvas, type, q) {
    return new Promise(function (resolve) { canvas.toBlob(resolve, type, q); });
  }
  async function compress(file, maxSide, quality) {
    if (file.type === 'image/gif') {  // dibiarkan agar animasi tidak hilang
      if (file.size > 10485760) throw new Error('GIF lebih dari 10 MB.');
      return { blob: file, ext: 'gif' };
    }
    var img = await decode(file);     // orientasi EXIF diterapkan oleh browser
    var scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    var type = 'image/webp';
    var blob = await encode(canvas, type, quality);
    if (!blob || blob.type !== type) { // browser tanpa encoder WebP
      type = 'image/jpeg';
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      blob = await encode(canvas, type, quality);
    }
    canvas.width = canvas.height = 0;
    if (!blob) throw new Error('Foto gagal dikompres.');
    // Jangan memperbesar file. JPG selalu diproses ulang agar data lokasi (EXIF) terhapus.
    if (scale === 1 && blob.size >= file.size && /^image\/(png|webp)$/.test(file.type)) {
      return { blob: file, ext: file.type.split('/')[1] };
    }
    return { blob: blob, ext: type === 'image/webp' ? 'webp' : 'jpg' };
  }

  /* ---------- antrean ---------- */
  function kb(bytes) { return bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB'; }
  function setStatus(text, bad) { $('status').textContent = text; $('status').classList.toggle('bad', !!bad); }
  function controls() {
    $('upload').disabled = busy || !queue.length;
    $('upload').textContent = queue.length ? 'Upload ' + queue.length + ' foto' : 'Upload';
    $('clear').disabled = busy || !queue.length;
    ['files', 'size', 'quality', 'prefix', 'token'].forEach(function (id) { $(id).disabled = busy; });
  }
  function row(src, title, text) {
    var li = document.createElement('li'); li.className = 'item';
    var img = document.createElement('img'); img.src = src; img.alt = ''; img.loading = 'lazy';
    var box = document.createElement('div'), name = document.createElement('span'), info = document.createElement('small');
    name.textContent = title; info.textContent = text;
    box.append(name, info); li.append(img, box);
    return { li: li, info: info };
  }
  function add(files) {
    if (busy) return;
    Array.from(files).forEach(function (file) {
      if (!/^image\/(?!svg)/.test(file.type) && !/\.hei[cf]$/i.test(file.name)) return;
      var preview = URL.createObjectURL(file);
      var r = row(preview, file.name, kb(file.size));
      var item = { file: file, li: r.li, info: r.info, preview: preview };
      var del = document.createElement('button'); del.type = 'button'; del.className = 'secondary'; del.textContent = 'Buang';
      del.addEventListener('click', function () { if (!busy) remove(item); });
      r.li.appendChild(del); $('queue').appendChild(r.li); queue.push(item);
    });
    setStatus(''); controls();
  }
  function remove(item) {
    URL.revokeObjectURL(item.preview); item.li.remove();
    queue.splice(queue.indexOf(item), 1); controls();
  }
  $('files').addEventListener('change', function () { add(this.files); this.value = ''; });
  $('clear').addEventListener('click', function () { queue.slice().forEach(remove); setStatus(''); });
  ['dragover', 'drop'].forEach(function (type) { window.addEventListener(type, function (e) { e.preventDefault(); }); });
  $('drop').addEventListener('dragover', function () { this.classList.add('over'); });
  $('drop').addEventListener('dragleave', function () { this.classList.remove('over'); });
  $('drop').addEventListener('drop', function (e) { this.classList.remove('over'); add(e.dataTransfer.files); });
  window.addEventListener('beforeunload', function (e) { if (busy) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- upload: semua foto masuk dalam satu commit ---------- */
  function slug(text) {
    return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '') || 'foto';
  }
  function uniqueName(base, ext, used) {
    var name = base + '.' + ext, n = 2;
    while (used.has(name.toLowerCase())) name = base + '-' + n++ + '.' + ext;
    used.add(name.toLowerCase());
    return name;
  }
  async function commit(done) {
    for (var attempt = 1; ; attempt++) {
      var snap = await snapshot();
      var used = new Set(snap.files.filter(function (f) { return f.path.indexOf(DIR + '/') === 0; })
        .map(function (f) { return f.path.slice(DIR.length + 1).toLowerCase(); }));
      var prefix = $('prefix').value.trim();
      var entries = done.map(function (d, i) {
        var base = prefix ? slug(prefix) + '-' + (i + 1) : slug(d.item.file.name.replace(/\.[^.]+$/, ''));
        return { path: DIR + '/' + uniqueName(base, d.ext, used), mode: '100644', type: 'blob', sha: d.sha };
      });
      var paths = entries.map(function (e) { return e.path; });
      var data = { photos: [] };
      var existing = snap.files.find(function (f) { return f.path === INDEX; });
      if (existing) {
        data = JSON.parse(fromBase64((await api('git/blobs/' + existing.sha)).content));
        if (!Array.isArray(data.photos)) data.photos = [];
      }
      data.photos = paths.map(function (p) { return '/bmt-update-/' + p; }).concat(data.photos);
      entries.push({ path: INDEX, mode: '100644', type: 'blob', content: JSON.stringify(data, null, 2) + '\n' });
      var tree = await api('git/trees', 'POST', { base_tree: snap.tree, tree: entries });
      var made = await api('git/commits', 'POST', { message: 'Upload ' + paths.length + ' foto', tree: tree.sha, parents: [snap.head] });
      try {
        await api('git/refs/heads/' + BRANCH, 'PATCH', { sha: made.sha, force: false });
        return paths;
      } catch (e) {
        if (e.status !== 422 || attempt >= 3) throw e; // ada commit lain masuk: ulangi
      }
    }
  }
  $('upload').addEventListener('click', async function () {
    if (busy || !queue.length) return;
    if (!$('token').value.trim()) { setStatus('Isi token GitHub terlebih dahulu.', true); $('token').focus(); return; }
    saveToken(); busy = true; controls();
    var items = queue.slice(), done = [], failed = 0;
    $('progress').hidden = false; $('progress').max = items.length + 1; $('progress').value = 0;
    try {
      setStatus('Memeriksa akses…');
      await api('git/ref/heads/' + BRANCH);
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        setStatus('Mengompres & mengirim foto ' + (i + 1) + ' dari ' + items.length + '…');
        item.info.classList.remove('bad');
        var out;
        try {
          out = await compress(item.file, Number($('size').value), Number($('quality').value));
        } catch (e) {
          failed++; item.info.textContent = e.message; item.info.classList.add('bad');
          $('progress').value = i + 1; continue;
        }
        var blob = await api('git/blobs', 'POST', { content: await toBase64(out.blob), encoding: 'base64' });
        done.push({ item: item, sha: blob.sha, ext: out.ext });
        item.info.textContent = kb(item.file.size) + ' → ' + kb(out.blob.size) + ', siap disimpan';
        $('progress').value = i + 1;
      }
      if (!done.length) throw new Error('Tidak ada foto yang bisa diupload.');
      setStatus('Menyimpan ke repo…');
      latest = await commit(done);
      all = latest.concat(all.filter(function (p) { return latest.indexOf(p) < 0; }));
      done.forEach(function (d) { remove(d.item); });
      $('progress').value = items.length + 1;
      $('scope').value = 'new'; render();
      setStatus(latest.length + ' foto berhasil diupload.' + (failed ? ' ' + failed + ' foto gagal (lihat daftar).' : '') + ' Silakan salin linknya.', failed > 0);
    } catch (e) {
      setStatus('Upload belum tersimpan: ' + (e instanceof TypeError ? 'koneksi terputus. Coba lagi.' : e.message), true);
    }
    busy = false; $('progress').hidden = true; controls();
  });

  /* ---------- link ---------- */
  function link(path) {
    return ($('source').value === 'raw' ? RAW : PAGES) + path.split('/').map(encodeURIComponent).join('/');
  }
  function altText(path) { return path.split('/').pop().replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  function formatted(paths) {
    var f = $('format').value;
    if (!paths.length) return '';
    var urls = paths.map(function (p) {
      if (f === 'md') return '![' + altText(p) + '](' + link(p) + ')';
      if (f === 'html') return '<img src="' + link(p) + '" alt="' + altText(p) + '" loading="lazy">';
      return link(p);
    });
    if (f === 'claude') {
      return 'Buatkan artikel dengan memakai foto berikut. Gunakan URL persis seperti tertulis sebagai sumber gambar, jangan diubah:\n' +
        urls.map(function (u, i) { return (i + 1) + '. ' + u; }).join('\n');
    }
    return urls.join('\n');
  }
  async function copy(text, button) {
    var label = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Tersalin ✓';
    } catch (e) {
      $('output').value = text; $('output').focus(); $('output').select();
      button.textContent = document.execCommand('copy') ? 'Tersalin ✓' : 'Salin manual dari kotak';
    }
    button.disabled = true;
    setTimeout(function () { button.textContent = label; button.disabled = false; }, 1500);
  }
  function selected() { return $('scope').value === 'all' ? all : latest; }
  function render() {
    var paths = selected();
    $('output').value = formatted(paths);
    $('output').placeholder = $('scope').value === 'new' ? 'Belum ada upload. Pilih “Semua foto di repo” untuk foto lama.' : 'Belum ada foto.';
    $('copy').disabled = !paths.length;
    $('copy').textContent = 'Salin Semua Link (' + paths.length + ')';
    $('gallery').replaceChildren.apply($('gallery'), paths.map(function (p) {
      var r = row(RAW + p.split('/').map(encodeURIComponent).join('/'), p.split('/').pop(), link(p));
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Salin';
      b.addEventListener('click', function () { copy(formatted([p]), b); });
      r.li.appendChild(b);
      return r.li;
    }));
  }
  async function load() {
    $('reload').disabled = true;
    try {
      var snap = await snapshot();
      all = snap.files.filter(function (f) { return f.type === 'blob' && f.path.indexOf(DIR + '/') === 0 && IMAGE.test(f.path); })
        .map(function (f) { return f.path; }).reverse();
      render();
    } catch (e) {
      setStatus('Daftar foto gagal dimuat: ' + e.message, true);
    }
    $('reload').disabled = false;
  }
  $('copy').addEventListener('click', function () { copy($('output').value, this); });
  ['scope', 'format', 'source'].forEach(function (id) { $(id).addEventListener('change', render); });
  $('reload').addEventListener('click', load);

  controls(); render(); load();
})();
