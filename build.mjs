#!/usr/bin/env node
// Static site generator for bhaskar.melkani.in. No dependencies: run `node build.mjs`.
// Reads site.config.json and content/posts/*.md, writes the site to dist/.

import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { scoreYear } from './src/score.mjs';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, process.env.OUT || 'dist');
// FONTS=google loads the fonts from Google Fonts instead of the self-hosted files in static/fonts.
const googleFonts = process.env.FONTS === 'google';
// Vercel sets VERCEL while it builds. Its Web Analytics script only exists on a site it hosts.
const counted = Boolean(process.env.VERCEL);
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const site = cfg.site;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad2 = (n) => String(n).padStart(2, '0');
const isExternal = (url) => /^https?:\/\//.test(url);

// ---------- Markdown (small subset: headings, lists, quotes, code, links, images, bold, italic) ----------
function inline(text) {
  const codes = [];
  let t = esc(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}

function markdown(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const startsBlock = (l) => /^(#{1,4}\s|```|>\s?|\s*[-*]\s+|\s*\d+\.\s+|(-{3,}|\*{3,})\s*$)/.test(l);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (/^\s*$/.test(line)) { i++; continue; }
    if (/^```/.test(line)) {
      const buf = []; i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      html.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      const level = Math.min(m[1].length + 1, 5); // "#" becomes <h2>: the page title is the <h1>
      html.push(`<h${level}>${inline(m[2])}</h${level}>`); i++; continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) { html.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      html.push(`<blockquote>${markdown(buf.join('\n'))}</blockquote>`); continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
      html.push(`<ul>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`); continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s+/, ''));
      html.push(`<ol>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ol>`); continue;
    }
    const buf = [line]; i++;
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !startsBlock(lines[i])) buf.push(lines[i++]);
    html.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return html.join('\n');
}

// ---------- Posts ----------
function loadPosts() {
  const dir = join(root, 'content', 'posts');
  if (!existsSync(dir)) return [];
  const posts = readdirSync(dir).filter((f) => f.endsWith('.md')).map((file) => {
    const raw = readFileSync(join(dir, file), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!m) throw new Error(`${file}: missing front matter (--- title, date ---)`);
    const meta = {};
    for (const l of m[1].split('\n')) {
      const kv = l.match(/^(\w+):\s*(.*)$/);
      if (kv) meta[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
    }
    if (!meta.title || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date || '')) throw new Error(`${file}: needs "title" and "date: YYYY-MM-DD"`);
    const body = m[2].trim();
    return {
      slug: file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, ''),
      title: meta.title,
      date: meta.date,
      summary: meta.summary || '',
      draft: meta.draft === 'true',
      image: meta.image || '',
      imageAlt: meta.imageAlt || '',
      source: meta.source || '',
      html: markdown(body),
      minutes: Math.max(1, Math.round(body.split(/\s+/).length / 230))
    };
  }).filter((p) => !p.draft || process.env.PREVIEW_DRAFTS === '1');
  posts.sort((a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug));
  posts.forEach((p, i) => { p.no = `PN-${pad2(i + 1)}`; });
  return posts.reverse(); // newest first
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}`; };

// ---------- Shared HTML ----------
function head({ title, description, path, base, type = 'website', image = '', extra = '' }) {
  const url = site.url + path;
  return `<!doctype html>
<html lang="${esc(site.language || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(site.url)}/${esc(image || 'og.png')}">${image ? '' : `
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`}
<meta name="twitter:card" content="summary_large_image">
${site.xHandle ? `<meta name="twitter:creator" content="${esc(site.xHandle)}">\n` : ''}<meta name="theme-color" content="#EEEFEB">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}: patch notes" href="${base}feed.xml">
${googleFonts
    ? '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&amp;family=Michroma&amp;family=VT323&amp;display=swap">'
    : `<link rel="preload" href="${base}fonts/barlow-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="${base}fonts/barlow-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>`}
<link rel="stylesheet" href="${base}assets/styles.css">
${extra}</head>`;
}

const year = new Date().getFullYear();
const footer = `<footer class="foot">${esc(site.model)} owner's manual. © ${year} ${esc(site.name)}. Sound is synthesized in your browser. ${counted ? 'No cookies. Vercel counts visits anonymously.' : 'No cookies, no tracking.'}</footer>`;
const analytics = counted ? '<script src="/_vercel/insights/script.js" defer></script>\n' : '';

// ---------- Home ----------
// Multi-role employers can tag the year each role began. The pads show year-end roles.
function storyId(step) {
  const job = cfg.career.find(c => c.company === step.company && c.place === step.city);
  if (!job) return 'sequence';
  const role = job.roles.filter(r => r.fromYear && r.fromYear <= step.year)
    .sort((a, b) => b.fromYear - a.fromYear)[0];
  return role ? 'role-' + role.fromYear : 'job-' + job.steps.split('–')[0];
}

function deviceHtml() {
  const last = cfg.steps.length - 1;
  const now = cfg.steps[last];
  const pads = cfg.steps.map((s, i) =>
    `<button type="button" class="pad era-${s.era}${i === last ? ' is-lit' : ''}" data-i="${i}" aria-pressed="${i === last}" aria-label="${esc(`${s.year}, ${s.company}, ${s.city}`)}"><span class="pad-led" aria-hidden="true"></span><span class="pad-no" aria-hidden="true">${pad2(i + 1)}</span><span class="pad-year">${s.year}</span></button>`
  ).join('\n');
  const legend = cfg.eras.map((e, i) => `<span class="era-${i}"><i aria-hidden="true"></i>${esc(e.name)} ${esc(e.years)}</span>`).join('');
  const voices = cfg.voices.map((v) => {
    const cells = v.pattern.map((on, i) => `<i class="cell${on ? ' on' : ''}${i === last ? ' cur' : ''}"></i>`).join('');
    return `<div class="voice" data-voice="${esc(v.id)}"><div class="voice-name"><b>${esc(v.name)}</b><span>${esc(v.sound)}</span></div><div class="cells" aria-hidden="true">${cells}</div><button type="button" class="mute" aria-pressed="false" aria-label="Mute ${esc(v.name)}">M</button></div>`;
  }).join('\n');
  return `<section class="device" id="bm16" tabindex="-1" aria-label="${esc(site.model)} career sequencer">
<span class="screw tl" aria-hidden="true"></span><span class="screw tr" aria-hidden="true"></span><span class="screw bl" aria-hidden="true"></span><span class="screw br" aria-hidden="true"></span>
<div class="dev-head"><div class="brand"><span class="wordmark">MELKANI</span><span class="tag">Career sequencer</span></div><span class="model">${esc(site.model)}</span></div>
<div class="lcd">
<div class="lcd-top"><span id="lcd-step">Step ${pad2(last + 1)}/${cfg.steps.length}</span><span class="roll" aria-hidden="true">${'<i></i>'.repeat(16)}</span><span>${site.bpm} BPM</span></div>
<div class="lcd-main" id="lcd-main">${now.year} ${esc(now.company)}</div>
<div class="lcd-sub">
<span id="lcd-sub">${esc(now.city)}. ${esc(now.event)}</span>
<span class="lcd-size" aria-hidden="true">${cfg.steps.map(s => `<span>${esc(s.city)}. ${esc(s.event)}</span>`).join('')}</span>
</div>
</div>
<div class="transport">
<button type="button" class="key play" id="play" aria-pressed="false" aria-label="Play the sequence, with sound"><svg class="ico-play" aria-hidden="true" width="16" height="16"><path d="M3 1l12 7-12 7z"/></svg><svg class="ico-stop" aria-hidden="true" width="16" height="16"><path d="M2 2h12v12H2z"/></svg><span id="play-text">Play</span></button>
<label class="sound loop" data-mode="all">
<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11V9a4 4 0 0 1 4-4h12m-3-3 3 3-3 3M21 13v2a4 4 0 0 1-4 4H5m3 3-3-3 3-3"/><path class="one" d="M11 11l1.5-1v4"/><path class="off" d="M3 2l18 20"/></svg>
<span id="loop-text" aria-hidden="true">Loop all</span>
<select id="loop" aria-label="Loop mode" autocomplete="off">
<option value="all" selected>Loop all</option>
<option value="year">Loop year</option>
<option value="off">Loop off</option>
</select></label>
<button type="button" class="sound" id="sound" aria-label="Sound" title="Toggle sound" aria-pressed="true">
<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="waves" d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/><path class="silent" d="m16 9 6 6m0-6-6 6"/></svg>
<span id="sound-state">Sound on</span></button>
<a id="story" class="story" href="#${storyId(now)}">My role at ${esc(now.company)}</a>
<span class="visually-hidden" id="selection" role="status"></span>
</div>
<div class="pads" role="group" aria-label="Years">
${pads}
</div>
<div class="legend">${legend}</div>
<div class="voices">
<button class="mix-toggle" type="button" aria-expanded="false" aria-controls="mixer">
<span>Voice mixer</span>
<span class="meter" aria-hidden="true">${cfg.steps.map((step,i) => `<i class="era-${step.era}${i === last ? ' current' : ''}"></i>`).join('')}</span>
<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h12"/><path class="vertical" d="M9 3v12"/></svg>
</button>
<div id="mixer">
<div class="voices-head"><span>Voices</span><span>M mutes</span></div>
${voices}
</div>
</div>
</section>`;
}

function chapterHead(no, title, kicker) {
  return `<div class="ch-head"><span class="ch-no" aria-hidden="true">${no}</span><h2>${esc(title)}</h2><span class="caps">${esc(kicker)}</span></div>`;
}

function homeHtml(posts) {
  const base = '';
  let n = 1; // Patch notes lead the manual.
  const projectsNo = (cfg.projects || []).length ? ++n : 0; // Projects come next.

  const returnLink = '<a class="return-link" href="#bm16">Back to BM-16</a>';
  const career = cfg.career.map((c) => {
    const roles = c.roles.map((r) => `<div class="role"${r.fromYear ? ` id="role-${r.fromYear}" tabindex="-1"` : ''}><div class="role-title">${esc(r.title)}</div>${r.years ? `<div class="role-years">${esc(r.years)}</div>` : ''}<p>${esc(r.text)}</p>${r.points ? `<ul>${r.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}${r.fromYear ? returnLink : ''}</div>`).join('');
    return `<div class="row" id="job-${esc(c.steps.split('–')[0])}" tabindex="-1"><div class="row-key"><b>STEP ${esc(c.steps)}</b></div><div class="row-body"><h3 class="co">${esc(c.company)}, ${esc(c.place)}</h3><div class="co-years">${esc(c.years)}</div>${roles}${returnLink}</div></div>`;
  }).join('\n');

  const voiceRows = cfg.voices.map((v) => `<div class="row"><div class="row-key"><b>${esc(v.name)}</b><span>Steps ${esc(v.steps)}</span></div><div class="row-body">${esc(v.text)}</div></div>`).join('\n');
  const specs = cfg.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n');

  const chSequence = `<section class="chapter" id="sequence">
${chapterHead(++n, 'The sequence', 'Career')}
<p class="ch-intro">Each year is a four-beat bar. Play loops all 16. Tap a year to hear it on its own.</p>
<div class="rows">
${career}
</div>
<a class="back" href="#bm16">Back to the sequencer</a>
</section>`;

  const chVoices = `<section class="chapter" id="voices">
${chapterHead(++n, 'Voices', 'Skills')}
<p class="ch-intro">Each row shows when a skill came into play. Mute a row to hear what it adds.</p>
<div class="rows">
${voiceRows}
</div>
<dl class="specs">
<div class="specs-title caps"><dt>Specifications</dt><dd></dd></div>
${specs}
</dl>
</section>`;

  const postRows = posts.map((p) => `<a class="pn" href="${base}posts/${p.slug}.html"><span class="pn-no">${p.no}</span><span class="pn-body"><span class="pn-title">${esc(p.title)}</span>${p.summary ? `<span class="pn-summary">${esc(p.summary)}</span>` : ''}<span class="pn-meta">${p.draft ? 'Draft · ' : ''}${longDate(p.date)} · ${p.minutes} min read</span></span></a>`).join('\n');
  const writingLinks = (cfg.writingLinks || []).map((l) => `<a href="${esc(l.url)}" rel="me noopener">${esc(l.label)}</a>`).join(' · ');
  const projects = (cfg.projects || []);
  const chProjects = projects.length ? `<section class="chapter" id="projects">
${chapterHead(projectsNo, 'Projects', 'Portfolio')}
<div class="rows">
${projects.map((p) => `<article class="project">
${p.image ? `<a class="project-shot" href="${esc(p.url)}" rel="noopener" tabindex="-1" aria-hidden="true"><img src="${base}${esc(p.image)}" alt="" loading="lazy"></a>` : ''}
<div class="project-head"><h3 class="co">${p.url ? `<a href="${esc(p.url)}" rel="noopener">${esc(p.name)}</a>` : esc(p.name)}</h3><span class="co-years">${esc(p.years)}</span></div>
${p.text.map((t) => `<p>${esc(t)}</p>`).join('')}
${(p.links || []).length ? `<p class="project-links">${p.links.map((l) => `<a href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>` : ''}
</article>`).join('\n')}
</div>
</section>` : '';

  const press = (cfg.press || []);
  const chNotes = `<section class="chapter" id="patch-notes">
${chapterHead(1, 'Patch notes', 'Writing')}
${cfg.writingNote ? `<p class="ch-intro">${esc(cfg.writingNote)}</p>` : ''}
${posts.length ? `<div class="rows">\n${postRows}\n</div>` : ''}
${writingLinks ? `<p>${writingLinks}</p>` : ''}
${press.length ? `<h3 class="press-title">In the press</h3>
<div class="rows">
${press.map((p) => `<article class="press"><a href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a><p>${esc(p.outlet)} · ${esc(p.date)}</p></article>`).join('\n')}
</div>` : ''}
</section>`;

  const tapes = (cfg.tapes || []);
  const chTapes = tapes.length ? `<section class="chapter" id="line-in">
${chapterHead(++n, 'Line in', 'Music')}
${cfg.tapesNote ? `<p class="ch-intro">${esc(cfg.tapesNote)}</p>` : ''}
<div class="rows">
${tapes.map((t, i) => {
    const label = `TAPE ${String.fromCharCode(65 + i)}`;
    if (t.src) return `<div class="tape"><div class="tape-head"><b>${label}</b><span>${esc(t.title)}</span></div><audio controls preload="none" src="${esc(isExternal(t.src) ? t.src : base + t.src)}"></audio></div>`;
    return `<div class="tape"><div class="tape-head"><b>${label}</b><a href="${esc(t.url)}" rel="noopener">${esc(t.title)}</a></div></div>`;
  }).join('\n')}
</div>
</section>` : '';

  const jack = '<svg aria-hidden="true" width="28" height="28"><circle cx="14" cy="14" r="11"/><circle class="pin" cx="14" cy="14" r="4.5"/></svg>';
  const outputs = cfg.outputs.map((o, i) => `<a class="out" href="${esc(isExternal(o.url) ? o.url : base + o.url)}"${isExternal(o.url) ? ' rel="me noopener"' : ''}>${jack}<b>OUT ${i + 1}</b><span class="out-name">${esc(o.label)}</span><span class="out-handle">${esc(o.handle)}</span></a>`).join('\n');
  const chOutputs = `<section class="chapter" id="outputs">
${chapterHead(++n, 'Outputs', 'Links')}
<div class="rows">
${outputs}
</div>
</section>`;

  const person = {
    '@context': 'https://schema.org', '@type': 'Person',
    name: site.name, url: site.url + '/', description: site.headline,
    jobTitle: site.jobTitle, worksFor: site.company ? { '@type': 'Organization', name: site.company } : undefined,
    sameAs: cfg.outputs.filter((o) => isExternal(o.url)).map((o) => o.url)
  };
  const data = {
    bpm: site.bpm,
    steps: cfg.steps.map((s, i) => ({ year: s.year, company: s.company, city: s.city, event: s.event, chord: s.chord, era: s.era, story: storyId(s), ticks: scoreYear(s, i, cfg.voices) })),
    voices: cfg.voices.map(v => v.id)
  };
  const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

  return `${head({
    title: `${site.name} · ${site.headline}`, description: site.description, path: '/', base,
    extra: `<script type="application/ld+json">${json(person)}</script>\n`
  })}
<body>
<a class="skip" href="#manual">Skip to the manual</a>
<div class="page">
<header class="cover">
<div class="cover-bar caps"><span class="identity"><img src="favicon.svg" width="26" height="26" alt=""><span>BM-16 <span class="edition"> / Owner’s manual</span></span></span><nav aria-label="Sections"><a href="#patch-notes">Writing</a>${(cfg.projects || []).length ? '<a href="#projects">Projects</a>' : ''}<a href="#sequence">Career</a><a href="#voices">Skills</a><a href="#outputs">Links</a></nav></div>
<div class="intro">
<div><h1>${esc(site.name)}</h1><p class="lede">${esc(cfg.lede)}</p></div>
<div class="guide"><p><span class="full-intro">${esc(cfg.instrumentIntro)}</span><span class="short-intro">${cfg.steps.length} years, ${cfg.steps.length} bars.</span></p><p>Press play or tap a year.</p></div>
</div>
</header>

${deviceHtml()}

<main class="manual" id="manual">
<div class="col">
<section class="chapter" id="about">
<div class="ch-head"><h2>${esc(cfg.aboutTitle || 'About')}</h2><span class="caps">About</span></div>
<div class="read-first">${cfg.readFirst.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
</section>
${chSequence}
</div>
<div class="col">
${chNotes}
${chProjects}
${chVoices}
${chTapes}
${chOutputs}
</div>
</main>
${footer}
</div>
<script type="application/json" id="bm16-data">${json(data)}</script>
<script src="${base}assets/bm16.js" defer></script>
${analytics}</body>
</html>
`;
}

// ---------- Post pages ----------
function postHtml(p) {
  const base = '../';
  const article = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, datePublished: p.date,
    author: { '@type': 'Person', name: site.name, url: site.url + '/' }, url: `${site.url}/posts/${p.slug}.html`
  };
  return `${head({
    title: `${p.title} · ${site.name}`, description: p.summary || site.description, path: `/posts/${p.slug}.html`, base, type: 'article', image: p.image,
    extra: `<meta property="article:published_time" content="${p.date}">\n<script type="application/ld+json">${JSON.stringify(article).replace(/</g, '\\u003c')}</script>\n`
  })}
<body>
<div class="progress" id="progress" aria-hidden="true"></div>
<div class="post">
<nav class="post-bar caps" aria-label="Site"><a href="${base}index.html">← ${esc(site.name)}</a><a href="${base}index.html#patch-notes">All patch notes</a></nav>
<article>
<header class="post-head">
<span class="post-no">${p.no}</span>
<h1>${esc(p.title)}</h1>
<div class="post-meta">${p.draft ? 'Draft · ' : ''}${longDate(p.date)} · ${p.minutes} min read</div>
</header>
${p.image ? `<img class="post-cover" src="${base}${esc(p.image)}" alt="${esc(p.imageAlt)}">\n` : ''}<div class="prose">
${p.html}
</div>
${p.source ? `<p class="post-source">First published <a href="${esc(p.source)}" rel="noopener">on X</a>.</p>\n` : ''}</article>
${footer}
</div>
<script>(function(){var b=document.getElementById('progress');function u(){var h=document.documentElement,m=h.scrollHeight-h.clientHeight;b.style.width=(m>0?Math.min(100,window.scrollY/m*100):0)+'%'}addEventListener('scroll',u,{passive:true});addEventListener('resize',u);u()})();</script>
${analytics}</body>
</html>
`;
}

function notFoundHtml() {
  // Absolute paths: a 404 can be served from any depth.
  return `<!doctype html>
<html lang="${esc(site.language || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>No signal · ${esc(site.name)}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
<main class="lost">
<div class="lcd"><div class="lcd-top"><span>Step --/16</span><span>404</span></div><div class="lcd-main">No signal</div><div class="lcd-sub">This page is not in the pattern.</div></div>
<p><a href="/">Back to the ${esc(site.model)}</a></p>
</main>
${analytics}</body>
</html>
`;
}

// ---------- Feed, sitemap, robots ----------
function feedXml(posts) {
  const items = posts.map((p) => `<item>
<title>${esc(p.title)}</title>
<link>${site.url}/posts/${p.slug}.html</link>
<guid isPermaLink="true">${site.url}/posts/${p.slug}.html</guid>
<pubDate>${new Date(p.date + 'T09:00:00Z').toUTCString()}</pubDate>
<description>${esc(p.summary)}</description>
<content:encoded><![CDATA[${p.html.replace(/src="\.\.\//g, `src="${site.url}/`).replace(/]]>/g, ']]]]><![CDATA[>')}]]></content:encoded>
</item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
<title>${esc(site.name)}: patch notes</title>
<link>${site.url}/</link>
<atom:link href="${site.url}/feed.xml" rel="self" type="application/rss+xml"/>
<description>${esc(site.description)}</description>
<language>${esc(site.language || 'en')}</language>
${items}
</channel>
</rss>
`;
}

function sitemapXml(posts) {
  const urls = [`<url><loc>${site.url}/</loc></url>`].concat(posts.map((p) => `<url><loc>${site.url}/posts/${p.slug}.html</loc><lastmod>${p.date}</lastmod></url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

// ---------- Checks ----------
function validate() {
  const n = cfg.steps.length;
  for (const v of cfg.voices) if (v.pattern.length !== n) throw new Error(`voice "${v.id}": pattern has ${v.pattern.length} steps, expected ${n}`);
  for (const s of cfg.steps) if (!cfg.eras[s.era]) throw new Error(`step ${s.year}: unknown era ${s.era}`);
}

// ---------- Build ----------
validate();
const posts = loadPosts();
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'assets'), { recursive: true });
mkdirSync(join(out, 'posts'), { recursive: true });
if (existsSync(join(root, 'static'))) cpSync(join(root, 'static'), out, { recursive: true });
const css = readFileSync(join(root, 'src', 'styles.css'), 'utf8');
writeFileSync(join(out, 'assets', 'styles.css'), googleFonts ? css.split('\n').filter((l) => !l.startsWith('@font-face')).join('\n') : css);
cpSync(join(root, 'src', 'bm16.js'), join(out, 'assets', 'bm16.js'));
writeFileSync(join(out, 'index.html'), homeHtml(posts));
for (const p of posts) writeFileSync(join(out, 'posts', `${p.slug}.html`), postHtml(p));
writeFileSync(join(out, '404.html'), notFoundHtml());
writeFileSync(join(out, 'feed.xml'), feedXml(posts.filter(p => !p.draft)));
writeFileSync(join(out, 'sitemap.xml'), sitemapXml(posts.filter(p => !p.draft)));
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
console.log(`Built ${posts.length} patch note(s) and the home page into ${process.env.OUT || 'dist'}/`);
