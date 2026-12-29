import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gallery, layout } from './layouts.mjs';

function check(condition, message) {
  if (!condition) throw new Error(message);
}
const [input, destination] = process.argv.slice(2);
check(input && destination, 'Usage: node build.mjs SOURCE NEW_OUTPUT');
const root = resolve(destination);
check(!existsSync(root), `Choose a new output directory: ${root}`);
const read = file => JSON.parse(readFileSync(join(input, file), 'utf8'));
const plan = read('plan.json');
const metadata = read('metadata.json');
const { listings = [], sets = [], creatives = [], icons = {}, theme = {} } = plan;
const devices = ['iphone', 'ipad', 'android', 'android-tab7in', 'android-tab10in'];
const isApple = device => ['iphone', 'ipad'].includes(device);
const safe = str => typeof str === 'string' && /^[a-z0-9][a-z0-9_-]*$/i.test(str);
const filled = str => typeof str === 'string' && str.trim().length > 0;
const fields = {
  title: ['App name', 30], subtitle: ['Subtitle', 30],
  short: ['Short description (Google Play)', 80], promo: ['Promotional text (App Store)', 170],
  description: ['Description', 4000], keywords: ['Keywords (App Store)', 100],
};
const platforms = {
  ios: ['title', 'subtitle', 'promo', 'description', 'keywords'],
  android: ['title', 'short', 'description'],
};
const files = new Map();
const jobs = [];
const sources = new Set(['plan.json', 'metadata.json']);
const lengths = {};
const warnings = [];
function save(path, value) {
  check(!files.has(path), `Duplicate output: ${path}`);
  files.set(path, value);
}
function localized(lang) {
  check(safe(lang) && Object.hasOwn(metadata, lang), `Missing language: ${lang}`);
  return metadata[lang];
}
for (const lang of listings) {
  const m = localized(lang);
  const locale = m.locale ?? lang;
  check(safe(locale), `Invalid locale: ${locale}`);
  const sections = [`# ${m.title} — ${locale}`];
  lengths[lang] = {};
  for (const [key, [label, limit]] of Object.entries(fields)) {
    const value = m[key];
    check(filled(value), `${lang}: missing ${key}`);
    const length = key === 'keywords' ? Buffer.byteLength(value) : [...value].length;
    check(length <= limit, `${lang} ${key}: ${length}/${limit} ${key === 'keywords' ? 'bytes' : 'characters'}`);
    lengths[lang][key] = length;
    sections.push(`## ${label}\n\n${value}`);
  }
  save(`${lang}.md`, sections.join('\n\n') + '\n');
  for (const [platform, keys] of Object.entries(platforms)) {
    const tag = m[platform + 'Locale'] ?? locale;
    check(safe(tag), `Invalid ${platform} locale: ${tag}`);
    for (const key of keys) save(`${platform}/metadata/${tag}/${key}.txt`, m[key]);
  }
}
function queue(path, source, size, kind, lang, caption, draft = false) {
  check(/^assets\/[\w-]+\.(png|jpg|jpeg|svg)$|^screenshots\/[\w-]+\/[\w-]+\.png$/i.test(source),
    `Expected a local asset or screenshot: ${source}`);
  check(statSync(join(input, source)).isFile(), `Missing ${source}`);
  check(Array.isArray(size) && size.length === 2 && size.every(n => Number.isInteger(n) && n > 0 && n <= 8192),
    `Invalid canvas: ${path}`);
  check(!jobs.some(job => job.path.toLowerCase() === path.toLowerCase()), `Repeated image: ${path}`);
  const [width, height] = size;
  sources.add(source);
  jobs.push({ path, source, width, height, kind, lang, caption, draft });
}
for (const color of Object.values(theme)) check(/^#[a-f\d]{6}$/i.test(color), 'Use #RRGGBB colors');
for (const { lang, device, size, shots, captions, mode = 'native', from = device, ui = lang } of sets) {
  const apple = isApple(device);
  const draft = device !== from;
  check(devices.includes(device) && safe(lang) && safe(ui), 'Invalid language or device');
  check(!draft || (!apple && from === (device === 'android' ? 'iphone' : 'ipad')),
    `Unexpected source device: ${from} for ${device}`);
  check(['native', 'branded'].includes(mode) && (!draft || mode === 'branded'), 'Invalid screenshot mode');
  check(Array.isArray(shots) && shots.length && shots.length <= (apple ? 10 : 8), `Check count: ${lang}-${device}`);
  const folder = (apple ? 'ios/' : draft ? 'android/ios-based-drafts/' : 'android/') + lang + '-' + device;
  if (draft) warnings.push(`${folder} requires native Android replacements`);
  if (ui !== lang) warnings.push(`${folder} uses ${ui} UI`);
  if (mode === 'branded') check(filled(localized(lang).title), `Missing title for ${lang}`);
  for (const [i, shot] of shots.entries()) {
    check(safe(shot) && shot.startsWith(String(i + 1).padStart(2, '0') + '-'), `Check numbering: ${shot}`);
    const caption = (captions ?? metadata[lang]?.captions)?.[i];
    if (mode === 'branded') check(filled(caption), `Missing ${lang} caption for ${shot}`);
    queue(`${folder}/${shot}.png`, `screenshots/${ui}-${from}/${shot}.png`, size, mode, lang, caption || shot, draft);
  }
}
const dimensions = { header: [3840, 1646], search: [3840, 2560], feature: [1024, 500] };
for (const { lang, kind, source, size = dimensions[kind] } of creatives) {
  const m = localized(lang);
  check(Object.hasOwn(dimensions, kind) && filled(m.title) && filled(m.headline), `Check creative: ${lang} ${kind}`);
  const play = kind === 'feature';
  if (play) {
    check(size?.join('x') === '1024x500', 'Play feature must be 1024x500');
    check(filled(m.alt) && [...m.alt].length <= 140, `Check ${lang} Play alt text`);
    save(`android/creative-assets/${lang}-alt.txt`, m.alt);
  }
  if (source.startsWith('screenshots/')) {
    const device = devices.find(d => source.split('/')[1].endsWith('-' + d));
    check(device && isApple(device) !== play, `Wrong platform for ${kind}: ${source}`);
  }
  queue(`${play ? 'android' : 'ios'}/creative-assets/${lang}-${kind}.png`, source, size, kind, lang, play ? m.alt : m.headline);
}
for (const [platform, source] of Object.entries(icons)) {
  check(Object.hasOwn(platforms, platform), `Invalid platform: ${platform}`);
  const n = platform === 'ios' ? 1024 : 512;
  queue(`${platform}/${platform}-icon-${n}.png`, source, [n, n], 'icon', 'und', platform + ' icon');
}
check(jobs.length || files.size, 'Empty plan');
function write(path, data) {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, data, { flag: 'wx' });
}
async function render(page, job) {
  const { path, source, width, height, kind, lang, caption } = job;
  const m = metadata[lang] ?? {};
  const image = relative(dirname(path), join('source', source)).replaceAll('\\', '/');
  const html = path.replace(/\.png$/, '.html');
  write(html, layout({ ...job, image, theme, title: m.title ?? caption, subtitle: m.subtitle,
    headline: kind === 'branded' ? caption : m.headline }));
  await page.setViewportSize({ width, height });
  await page.goto(pathToFileURL(join(root, html)).href);
  const [w, h, overflow] = await page.evaluate(async () => {
    await document.fonts.ready;
    const img = document.images[0];
    await img.decode();
    const area = document.querySelector('article');
    const overflow = area && (area.scrollHeight > area.clientHeight + 1 ||
      area.scrollWidth > area.clientWidth + 1 || [...area.children].some(el => el.scrollWidth > el.clientWidth + 1));
    return [img.naturalWidth, img.naturalHeight, overflow];
  });
  check(!overflow, `Text overflow: ${path}`);
  if (kind === 'native') check(w === width && h === height, `${source}: got ${w}x${h}, expected ${width}x${height}`);
  if (kind === 'icon') check(w === h && w >= width, `Use a square full-size icon for ${path}`);
  const png = await page.screenshot({ type: 'png', omitBackground: false });
  check(png.readUInt32BE(16) === width && png.readUInt32BE(20) === height && png[25] === 2,
    `Expected opaque RGB at planned dimensions: ${path}`);
  if (path.startsWith('android/')) {
    if (kind === 'icon') check(png.length <= 1024 * 1024, `Play icon too large: ${path}`);
    if (['branded', 'native'].includes(kind)) {
      if (png.length > 8 * 1024 * 1024 || Math.max(width, height) > 2 * Math.min(width, height)
        || Math.min(width, height) < 320 || Math.max(width, height) > 3840 || Math.max(width, height) * 9 !== Math.min(width, height) * 16)
        warnings.push(`Check Play size and aspect ratio: ${path}`);
    }
  }
  write(path, png);
  Object.assign(job, { sourceWidth: w, sourceHeight: h, bytes: png.length });
}

let browser;
try {
  if (jobs.length) {
    const require = createRequire(resolve('package.json'));
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  }
  mkdirSync(root);
  mkdirSync(join(root, 'source', 'scripts'), { recursive: true });
  for (const file of ['build.mjs', 'layouts.mjs']) {
    copyFileSync(new URL(file, import.meta.url), join(root, 'source', 'scripts', file));
  }
  for (const source of sources) {
    const target = join(root, 'source', source);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(input, source), target);
  }
  for (const [path, value] of files) write(path, value);
  if (browser) {
    const page = await browser.newPage({ deviceScaleFactor: 1, javaScriptEnabled: false });
    await page.route(/^https?:/, route => route.abort());
    for (const job of jobs) await render(page, job);
  }
  write('preview.html', gallery(jobs, listings));
  write('asset-manifest.json', JSON.stringify(jobs, null, 2));
  write('validation.json', JSON.stringify({
    status: warnings.length ? 'review' : 'generated', listings, lengths, keywordUnit: 'UTF-8 bytes',
    images: jobs.length, drafts: jobs.filter(job => job.draft).length, warnings,
  }, null, 2));
  console.log(`${jobs.length} images, ${listings.length} listings, ${warnings.length} warnings. Review ${root}/preview.html`);
} finally {
  await browser?.close();
}
