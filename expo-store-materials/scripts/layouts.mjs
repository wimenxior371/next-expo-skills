// Customize this file in the working copy for a specific brand or store template.
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function layout({ kind, lang, width, height, image, title, headline, subtitle, theme }) {
  const { background = '#102e46', accent = '#287f83', text = '#ffffff' } = theme;
  const landscape = width > height;
  const banner = ['header', 'search', 'feature'].includes(kind);
  const plain = kind === 'native' || kind === 'icon';
  const side = banner || landscape;
  const fontSize = side ? 4.4 : 6.2;
  const css = `
    * { box-sizing:border-box }
    body { margin:0; width:100vw; height:100vh; overflow:hidden; color:${text};
      font-family:system-ui,sans-serif; background:${background} }
    main { width:100%; height:100%; display:grid; padding:5vh 6vw; gap:3vh;
      background:radial-gradient(ellipse at 90% 90%, ${accent}, transparent 75%);
      ${side ? 'grid-template-columns: 49% 47%; column-gap:4%' : 'grid-template-rows: 21% 76%; row-gap:3%'} }
    article { display:flex; flex-direction:column; justify-content:center;
      align-items:${side ? 'flex-start' : 'center'}; text-align:${side ? 'start' : 'center'};
      min-width:0; min-height:0; gap:${side ? 3 : 1.2}vh }
    article > * { max-width:100%; flex:none; margin:0; white-space:pre-line }
    b { font-size:${side ? 2.3 : 3.5}vw; line-height:1.15 }
    h1 { font-size:${fontSize}vw; line-height:1.09; letter-spacing:-.028em; text-wrap:balance }
    p { font-size:1.85vw; line-height:1.2 }
    img { display:block; width:100%; height:100%; min-height:0; min-width:0; object-fit:contain }
    main img { filter:drop-shadow(0 1.1vh 1.8vh #0003) }
  `;
  const visual = `<img src="${esc(image)}" alt="">`;
  return `<!doctype html>
<html lang="${esc(lang)}" dir="auto"><meta charset="utf-8"><title>${esc(title)} · ${kind}</title>
<style>${css}</style>
<body>${plain ? visual : `<main><article><b>${esc(title)}</b><h1>${esc(headline)}</h1>${banner && subtitle ? `<p>${esc(subtitle)}</p>` : ''}</article>${visual}</main>`}</body></html>`;
}

export function gallery(assets, listings) {
  return `<!doctype html><meta charset="utf-8"><title>Store materials</title>
<style>body{font:16px system-ui;margin:3vw;color:#18252f}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:24px}figure{margin:0;overflow-wrap:anywhere}img{width:100%;max-height:490px;object-fit:contain;background:#eef1f4}strong{color:#b33110}</style>
<h1>Store materials</h1>
<p>${listings.map(lang => `<a href="${lang}.md">${lang} copy</a>`).join(' · ')}</p>
<section>${assets.map(({ path, width, height, caption, draft }) =>
    `<figure><a href="${path}"><img loading="lazy" src="${path}" alt="${esc(caption)}"></a>
    <figcaption>${draft ? '<strong>iOS-based draft</strong><br>' : ''}${path}<br>${width} × ${height} · ${esc(caption)}</figcaption></figure>`
  ).join('\n')}</section>`;
}
