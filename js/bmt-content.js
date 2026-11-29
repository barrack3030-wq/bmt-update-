(function () {
  'use strict';

  var DATA_URL = 'content/berita.json';

  function make(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = text;
    return element;
  }

  function articleHref(item, type) {
    return 'detail-berita.html?type=' + type + '&id=' + encodeURIComponent(item.id || '');
  }

  function addArrow(parent) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'card-corner-arrow');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path1.setAttribute('d', 'M7 17 17 7');
    var path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path2.setAttribute('d', 'M7 7h10v10');
    svg.appendChild(path1);
    svg.appendChild(path2);
    parent.appendChild(svg);
  }

  function addImage(parent, item, width, height, className) {
    if (!item.image) return null;
    var img = make('img', className || '');
    img.src = item.image;
    img.alt = item.alt || item.title || '';
    img.loading = 'lazy';
    img.width = width;
    img.height = height;
    parent.appendChild(img);
    return img;
  }

  function addArticleMeta(parent, item) {
    var meta = make('div', 'article-meta');
    var text = make('span', 'article-meta__text');
    text.appendChild(make('span', '', item.date || ''));
    text.appendChild(make('span', '', '·'));
    text.appendChild(make('span', '', item.category || ''));
    meta.appendChild(text);
    addArrow(meta);
    parent.appendChild(meta);
  }

  function renderArticlePage(items) {
    var grid = document.getElementById('articlesCmsGrid');
    if (!grid) return;
    grid.replaceChildren();
    if (!items.length) {
      grid.appendChild(make('p', 'cms-content-empty', 'Belum ada artikel yang dipublikasikan.'));
      return;
    }

    var leadItem = items[0];
    var lead = make('a', 'article-lead js-reveal-left article-page-link');
    lead.href = articleHref(leadItem, 'article');
    lead.setAttribute('aria-label', 'Baca artikel ' + (leadItem.title || ''));
    var imageWrap = make('div', 'article-lead__img-wrap js-clip-reveal');
    addImage(imageWrap, leadItem, 580, 380, '');
    lead.appendChild(imageWrap);
    addArticleMeta(lead, leadItem);
    lead.appendChild(make('h3', '', leadItem.title || ''));
    lead.appendChild(make('p', '', leadItem.excerpt || ''));
    grid.appendChild(lead);

    if (items.length > 1) {
      var stack = make('div', 'articles-stack');
      items.slice(1).forEach(function (item) {
        var card = make('a', 'article-item js-reveal-right article-page-link');
        card.href = articleHref(item, 'article');
        card.setAttribute('aria-label', 'Baca artikel ' + (item.title || ''));
        var thumb = make('div', 'article-item__thumb js-clip-reveal');
        addImage(thumb, item, 240, 180, '');
        card.appendChild(thumb);
        var copy = make('div', '');
        addArticleMeta(copy, item);
        copy.appendChild(make('h3', '', item.title || ''));
        card.appendChild(copy);
        stack.appendChild(card);
      });
      grid.appendChild(stack);
    }
  }

  function renderReports(items) {
    var collage = document.getElementById('reportsCmsGrid');
    if (!collage) return;
    collage.replaceChildren();
    if (!items.length) {
      collage.appendChild(make('p', 'cms-content-empty', 'Belum ada laporan kegiatan yang dipublikasikan.'));
      return;
    }

    items.forEach(function (item, index) {
      var classes = 'program-tile program-tile-link' + (index === 0 ? ' program-tile--lead' : '');
      var card = make('a', classes);
      card.href = articleHref(item, 'report');
      card.setAttribute('aria-label', 'Baca laporan ' + (item.title || ''));
      addImage(card, item, 800, index === 0 ? 900 : 450, '');
      var body = make('div', 'program-tile__body');
      body.appendChild(make('div', 'program-tile__meta', (item.category || 'Kegiatan') + ' · ' + (item.date || '')));
      body.appendChild(make('h3', '', item.title || ''));
      if (item.excerpt) body.appendChild(make('p', '', item.excerpt));
      card.appendChild(body);
      collage.appendChild(card);
    });
  }

  function renderHome(items) {
    var container = document.getElementById('homeArticlesCms');
    if (!container) return;
    container.replaceChildren();
    items.slice(0, 3).forEach(function (item) {
      var card = make('a', 'home-article');
      card.href = articleHref(item, 'article');
      card.setAttribute('aria-label', 'Baca artikel ' + (item.title || ''));
      addImage(card, item, 600, 450, '');
      var body = make('div', 'home-article__body');
      body.appendChild(make('div', 'home-article__meta', (item.date || '') + ' · ' + (item.category || '')));
      body.appendChild(make('h3', '', item.title || ''));
      card.appendChild(body);
      container.appendChild(card);
    });
  }

  function renderRecommendations(items, currentId, type, targetId, itemType) {
    var target = document.getElementById(targetId);
    if (!target) return;
    target.replaceChildren();
    var remaining = items.filter(function (item) { return item.id !== currentId; });
    if (!remaining.length) {
      target.appendChild(make('p', 'recommendation-empty', 'Belum ada bacaan lainnya.'));
      return;
    }
    remaining.slice(0, 5).forEach(function (item) {
      var link = make('a', 'recommendation-link');
      link.href = articleHref(item, itemType);
      link.appendChild(make('small', '', item.category || ''));
      link.appendChild(make('strong', '', item.title || ''));
      target.appendChild(link);
    });
  }

  function renderDetail(data) {
    var params = new URLSearchParams(window.location.search);
    var type = params.get('type') === 'report' ? 'report' : 'article';
    var id = params.get('id') || '';
    var articles = (data.articles || []).filter(function (item) { return item.published !== false; });
    var reports = (data.reports || []).filter(function (item) { return item.published !== false; });
    var collection = type === 'report' ? reports : articles;
    var item = collection.find(function (entry) { return entry.id === id; });

    renderRecommendations(articles, id, type, 'moreArticles', 'article');
    renderRecommendations(reports, id, type, 'moreReports', 'report');

    if (!item) {
      document.getElementById('title').textContent = 'Informasi tidak ditemukan';
      document.getElementById('content').textContent = 'Halaman yang Anda cari tidak tersedia. Silakan kembali ke daftar Berita & Artikel.';
      document.getElementById('cover').hidden = true;
      document.getElementById('notice').hidden = true;
      return;
    }

    document.title = item.title + ' — BMT Al-Muhajirin';
    document.getElementById('crumbType').textContent = item.type || (type === 'report' ? 'Laporan Kegiatan' : 'Artikel & Edukasi');
    document.getElementById('kicker').textContent = type === 'report' ? 'Laporan Kegiatan' : 'Artikel & Edukasi';
    document.getElementById('title').textContent = item.title || '';
    document.getElementById('category').textContent = item.category || 'BMT Al-Muhajirin';
    document.getElementById('date').textContent = item.date || '';

    var cover = document.getElementById('cover');
    if (item.image) {
      cover.hidden = false;
      cover.src = item.image;
      cover.alt = item.alt || item.title || '';
    } else {
      cover.hidden = true;
    }

    var content = document.getElementById('content');
    content.replaceChildren();
    String(item.body || '').split(/\n\s*\n/).forEach(function (paragraph) {
      var value = paragraph.trim();
      if (value) content.appendChild(make('p', '', value));
    });
    if (!content.children.length) content.appendChild(make('p', '', 'Konten belum ditambahkan.'));

    var notice = document.getElementById('notice');
    notice.textContent = item.notice || '';
    notice.hidden = !item.notice;
    document.getElementById('backLink').href = 'berita.html#' + (type === 'report' ? 'laporan' : 'artikel');
  }

  function showLoadError() {
    var targets = ['articlesCmsGrid', 'reportsCmsGrid', 'homeArticlesCms'];
    targets.forEach(function (id) {
      var target = document.getElementById(id);
      if (target && !target.children.length) {
        target.appendChild(make('p', 'cms-content-empty', 'Konten belum dapat dimuat. Silakan muat ulang halaman.'));
      }
    });
    var title = document.getElementById('title');
    if (title && title.textContent === 'Memuat informasi...') {
      title.textContent = 'Informasi belum dapat dimuat';
    }
  }

  fetch(DATA_URL + '?v=' + Date.now(), { cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('Tidak dapat memuat data berita.');
      return response.json();
    })
    .then(function (data) {
      var articles = (data.articles || []).filter(function (item) { return item.published !== false; });
      var reports = (data.reports || []).filter(function (item) { return item.published !== false; });
      renderArticlePage(articles);
      renderReports(reports);
      renderHome(articles);
      if (document.getElementById('title')) renderDetail(data);
    })
    .catch(function (error) {
      console.error(error);
      showLoadError();
    });
})();