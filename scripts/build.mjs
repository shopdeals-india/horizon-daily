// Build step for Netlify / Vercel / any CI. Node 18+. No dependencies.
//   node scripts/build.mjs
// Reads published stories from Supabase and writes a ready-to-upload folder called dist/ with:
//   - every site file, with https://yourdomain.com replaced by your SITE_URL
//   - one pre-rendered page per story at /article/<slug>/ (full text + SEO tags, so Google and social previews see it at once)
//   - sitemap.xml, feed.xml, robots.txt
// Settings come from environment variables (SUPABASE_URL, SUPABASE_ANON_KEY, SITE_URL, CONTACT_EMAIL) or from config.js.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, process.env.OUT_DIR || 'dist');
const HD = require(path.join(ROOT, 'shared.js'));

// ---- settings ----
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'), ctx);
const C = ctx.window.HD_CONFIG || {};
const env = (k, d) => (process.env[k] && process.env[k].trim()) || d;
const SUPABASE_URL = env('SUPABASE_URL', C.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = env('SUPABASE_ANON_KEY', C.SUPABASE_ANON_KEY || '');
const SITE_URL = env('SITE_URL', C.SITE_URL || '').replace(/\/$/, '');
const CONTACT_EMAIL = env('CONTACT_EMAIL', C.CONTACT_EMAIL || '');
const live = /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_ANON_KEY && !/^YOUR-/.test(SUPABASE_ANON_KEY);
const siteOk = /^https?:\/\//.test(SITE_URL) && !/yourdomain\.com/.test(SITE_URL);
const SITE = siteOk ? SITE_URL : 'https://yourdomain.com';
if (!siteOk) console.warn('! SITE_URL is not set. Canonical links and the sitemap will keep the placeholder https://yourdomain.com.');

const x = HD.esc;
const iso = t => new Date(t).toISOString();

// ---- fetch stories ----
async function getStories() {
  if (!live) { console.warn('! Supabase is not configured: building the static pages only.'); return []; }
  const q = '/rest/v1/stories?select=id,slug,title,summary,body,section,author,tags,image_url,image_alt,breaking,is_opinion,created_at,updated_at&status=eq.published&order=created_at.desc&limit=1000';
  const r = await fetch(SUPABASE_URL + q, { headers: SUPABASE_ANON_KEY.startsWith('sb_') ? { apikey: SUPABASE_ANON_KEY } : { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY } });
  if (!r.ok) throw new Error('Supabase answered ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return r.json();
}
const toStory = r => {
  const b = String(r.body || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const ts = Date.parse(r.created_at) || Date.now();
  const img = typeof r.image_url === 'string' && r.image_url.startsWith(SUPABASE_URL + '/storage/') ? r.image_url : '';
  return { id: String(r.id), slug: r.slug || String(r.id), s: HD.SEC[r.section] ? r.section : 'world', t: String(r.title || ''), d: String(r.summary || ''), a: String(r.author || 'Staff'),
    b, tags: Array.isArray(r.tags) ? r.tags.map(String).slice(0, 6) : [], breaking: !!r.breaking, img, imgAlt: r.image_alt || '', ts, updated: Date.parse(r.updated_at) || ts };
};

// ---- copy site files ----
const SKIP = new Set(['dist', 'scripts', 'supabase', 'node_modules', '.git', 'README.md', 'data-sample.js.bak']);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
function copy(src, dst) {
  for (const n of fs.readdirSync(src)) {
    if (src === ROOT && SKIP.has(n)) continue;
    const s = path.join(src, n), d = path.join(dst, n);
    if (fs.statSync(s).isDirectory()) { fs.mkdirSync(d, { recursive: true }); copy(s, d); } else fs.copyFileSync(s, d);
  }
}
copy(ROOT, OUT);

const fix = t => t.split('https://yourdomain.com').join(SITE).split('contact@yourdomain.com').join(CONTACT_EMAIL || 'contact@yourdomain.com');
for (const n of fs.readdirSync(OUT)) {
  if (/\.(html|txt|xml)$/.test(n)) fs.writeFileSync(path.join(OUT, n), fix(fs.readFileSync(path.join(OUT, n), 'utf8')));
}
// Pass environment settings on to the browser.
const over = {};
if (env('SUPABASE_URL')) over.SUPABASE_URL = SUPABASE_URL;
if (env('SUPABASE_ANON_KEY')) over.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;
if (env('SITE_URL')) over.SITE_URL = SITE_URL;
if (env('CONTACT_EMAIL')) over.CONTACT_EMAIL = CONTACT_EMAIL;
if (Object.keys(over).length) fs.appendFileSync(path.join(OUT, 'config.js'), '\nObject.assign(window.HD_CONFIG, ' + JSON.stringify(over) + ');\n');

// ---- pre-render each story ----
const stories = (await getStories()).map(toStory);
const tpl = fs.readFileSync(path.join(OUT, 'article.html'), 'utf8');
if (!/<!--seo-->[\s\S]*<!--\/seo-->/.test(tpl) || !/<!--art-->[\s\S]*<!--\/art-->/.test(tpl)) throw new Error('article.html is missing its <!--seo--> or <!--art--> markers');
for (const s of stories) {
  const url = SITE + '/article/' + encodeURIComponent(s.slug);
  let html = tpl
    .replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => '<!--seo-->' + HD.seoTags(s, url, SITE) + '<!--/seo-->')
    .replace(/<!--art-->[\s\S]*<!--\/art-->/, () => '<!--art-->' + HD.articleHtml(s) + '<!--/art-->')
    .replace('<body>', '<body data-pre="1">');
  const dir = path.join(OUT, 'article', s.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

// ---- sitemap, feed, robots ----
const today = iso(Date.now()).slice(0, 10);
const pages = [['/', 'hourly', '1.0'], ['/about.html', 'yearly', '0.4'], ['/contact.html', 'yearly', '0.4'], ['/privacy-policy.html', 'yearly', '0.3'], ['/disclaimer.html', 'yearly', '0.3'], ['/terms.html', 'yearly', '0.3']];
let sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
for (const [p, f, pr] of pages) sm += `<url><loc>${x(SITE + p)}</loc><lastmod>${today}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority></url>\n`;
for (const s of stories) sm += `<url><loc>${x(SITE + '/article/' + encodeURIComponent(s.slug))}</loc><lastmod>${iso(s.updated).slice(0, 10)}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>\n`;
sm += '</urlset>\n';
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), sm);

let feed = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${x(HD.SITE_NAME)}</title><link>${x(SITE)}</link><description>Independent reporting from every corner of the world.</description><language>en</language>\n`;
for (const s of stories.slice(0, 30)) feed += `<item><title>${x(s.t)}</title><link>${x(SITE + '/article/' + encodeURIComponent(s.slug))}</link><guid isPermaLink="true">${x(SITE + '/article/' + encodeURIComponent(s.slug))}</guid><pubDate>${new Date(s.ts).toUTCString()}</pubDate><category>${x(HD.SEC[s.s].n)}</category><description>${x(s.d)}</description></item>\n`;
feed += '</channel></rss>\n';
fs.writeFileSync(path.join(OUT, 'feed.xml'), feed);

fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin.html\n\nUser-agent: Mediapartners-Google\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Built ${stories.length} story page${stories.length === 1 ? '' : 's'} into ${path.relative(process.cwd(), OUT) || OUT}`);
