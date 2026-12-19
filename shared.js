/* Shared by the browser and by scripts/build.mjs (Node). Keeps article HTML and SEO tags identical in both places. */
(function (root) {
  const SEC = {
    world: { n: 'World', c: '#1f6feb' },
    business: { n: 'Business', c: '#0e8a5f' },
    sports: { n: 'Sports', c: '#d9480f' },
    tech: { n: 'Tech', c: '#7a3fd1' },
    science: { n: 'Science', c: '#0b7d95' },
    health: { n: 'Health', c: '#c2255c' },
    culture: { n: 'Culture', c: '#a15c07' }
  };
  const SITE_NAME = 'Horizon Daily';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '') || 'story';
  const fmtDate = ts => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const readMins = b => Math.max(1, Math.round((b || []).join(' ').split(/\s+/).length / 200));
  const trim = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026' : t; };

  // One ad slot. Paste your AdSense code inside, or fill ADSENSE in config.js and the site does it for you.
  function adSlot(kind, label, cls) {
    return '<div class="ad-slot ' + (cls || '') + '" data-slot="' + kind + '" role="complementary" aria-label="Advertisement">' +
      '<!-- AD SLOT: ' + label + '. Paste your AdSense code here, or set ADSENSE in config.js -->' +
      '<small>Advertisement</small></div>';
  }

  // The article itself: header, featured image, ad under it, body with in-article ads, tags.
  function articleHtml(s, o) {
    o = o || {};
    const sec = SEC[s.s] || SEC.world, ps = s.b || [];
    let body = '';
    ps.forEach((p, i) => {
      body += '<p>' + esc(p) + '</p>';
      const n = i + 1;
      if (i < ps.length - 1 && (n === 2 || (n > 2 && (n - 2) % 3 === 0))) body += adSlot('inarticle', 'In-article ad after paragraph ' + n, 'ad-inarticle');
    });
    const fig = o.figHtml != null ? o.figHtml : (s.img ? '<figure class="afig"><img src="' + esc(s.img) + '" alt="' + esc(s.imgAlt || s.t) + '" fetchpriority="high" decoding="async"></figure>' : '');
    const iso = new Date(s.ts).toISOString();
    return '<header class="ah">' +
      '<p class="crumbs"><a href="/">Home</a> \u203A <a href="/?sec=' + esc(s.s) + '">' + esc(sec.n) + '</a></p>' +
      '<a class="chip" style="background:' + sec.c + ';text-decoration:none" href="/?sec=' + esc(s.s) + '">' + esc(sec.n) + '</a>' +
      (s.breaking ? ' <span class="chip brk">Breaking</span>' : '') +
      '<h1 itemprop="headline">' + esc(s.t) + '</h1>' +
      '<p class="dek">' + esc(s.d) + '</p>' +
      '<div class="by"><span>By <b itemprop="author">' + esc(s.a) + '</b></span><time datetime="' + iso + '" itemprop="datePublished">' + fmtDate(s.ts) + '</time><span>' + readMins(ps) + ' min read</span></div>' +
      '</header>' + fig +
      adSlot('belowtitle', 'Below the headline and featured image', 'ad-leader') +
      '<div class="abody" id="abody" itemprop="articleBody">' + body + '</div>' +
      ((s.tags || []).length ? '<div class="tg">' + s.tags.map(t => '<a href="/?tag=' + encodeURIComponent(t) + '" class="tagl">#' + esc(t) + '</a>').join('') + '</div>' : '');
  }

  function jsonLd(s, url, site) {
    const o = {
      '@context': 'https://schema.org', '@type': 'NewsArticle',
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      headline: trim(s.t, 110), description: trim(s.d, 200),
      datePublished: new Date(s.ts).toISOString(), dateModified: new Date(s.updated || s.ts).toISOString(),
      author: { '@type': 'Person', name: s.a },
      publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: site + '/og-default.png' } },
      articleSection: (SEC[s.s] || SEC.world).n
    };
    if (s.img) o.image = [s.img];
    if ((s.tags || []).length) o.keywords = s.tags.join(', ');
    return JSON.stringify(o).replace(/</g, '\\u003c');
  }

  // Head tags for one article. Every tag carries data-seo so they can be replaced as a group.
  function seoTags(s, url, site) {
    const title = trim(s.t, 70) + ' | ' + SITE_NAME, desc = trim(s.d, 160), img = s.img || (site + '/og-default.png');
    return '<title data-seo>' + esc(title) + '</title>' +
      '<meta data-seo name="description" content="' + esc(desc) + '">' +
      '<link data-seo rel="canonical" href="' + esc(url) + '">' +
      '<meta data-seo property="og:type" content="article">' +
      '<meta data-seo property="og:site_name" content="' + SITE_NAME + '">' +
      '<meta data-seo property="og:title" content="' + esc(trim(s.t, 95)) + '">' +
      '<meta data-seo property="og:description" content="' + esc(desc) + '">' +
      '<meta data-seo property="og:url" content="' + esc(url) + '">' +
      '<meta data-seo property="og:image" content="' + esc(img) + '">' +
      '<meta data-seo property="article:published_time" content="' + new Date(s.ts).toISOString() + '">' +
      '<meta data-seo property="article:section" content="' + esc((SEC[s.s] || SEC.world).n) + '">' +
      '<meta data-seo name="twitter:card" content="summary_large_image">' +
      '<meta data-seo name="twitter:title" content="' + esc(trim(s.t, 70)) + '">' +
      '<meta data-seo name="twitter:description" content="' + esc(desc) + '">' +
      '<meta data-seo name="twitter:image" content="' + esc(img) + '">' +
      '<script data-seo type="application/ld+json">' + jsonLd(s, url, site) + '</script>';
  }

  const api = { SEC, SITE_NAME, esc, slugify, fmtDate, readMins, trim, adSlot, articleHtml, jsonLd, seoTags };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HD = api;
})(typeof self !== 'undefined' ? self : globalThis);
