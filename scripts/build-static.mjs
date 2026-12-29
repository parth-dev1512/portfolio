#!/usr/bin/env node
// Writes the content of portfolio/content.json into portfolio/index.html as plain HTML
// (between the STATIC markers), so crawlers that don't run JavaScript can read it.
// Browsers with JavaScript hide it and render the interactive version instead.
//   node scripts/build-static.mjs   (also run by sync-notion.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CONTENT = fileURLToPath(new URL('../portfolio/content.json', import.meta.url));
const PAGE = fileURLToPath(new URL('../portfolio/index.html', import.meta.url));
const BLOCK = /(<!-- STATIC:START[^>]*-->)[\s\S]*?(<!-- STATIC:END -->)/;

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const link = (url, label) => (url && url !== '#' ? `<a href="${esc(url)}">${esc(label)}</a>` : esc(label));
const section = (title, items) => (items.length ? `
      <section>
        <h2>${title}</h2>
${items.join('\n')}
      </section>` : '');
const entry = (heading, ...paras) => `        <article>
          <h3>${heading}</h3>
${paras.filter(Boolean).map(p => `          <p>${p}</p>`).join('\n')}
        </article>`;
const list = items => (items.length ? [`        <ul>\n${items.map(i => `          <li>${i}</li>`).join('\n')}\n        </ul>`] : []);

export function staticHtml(c) {
  const cr = c.creative;
  return `
    <div class="static-content">
      <h1>Projects and Work by Parth Agarwal</h1>${[
    section('Projects', c.projects.map(p => entry(link(p.url, p.name), esc(p.desc), esc(p.tags.join(', '))))),
    section('Experience', c.experience.map(e => entry(`${esc(e.role)}, ${esc(e.name)}`, esc(e.detail)))),
    section('Current Projects', c.currentProjects.map(p => entry(esc(p.name), esc(p.desc)))),
    section('Ventures', c.ventures.map(v => entry(`${esc(v.name)} (${esc(v.year)})`, esc(v.tagline), esc(v.desc), v.links.map(l => link(l.url, l.label)).join(' · ')))),
    section('Community', c.community.map(m => entry(esc(m.name), esc(m.role), esc(m.detail)))),
    section('Films', list(cr.films.map(f => link(f.src, f.label)))),
    section('Designs', list(cr.designs.map(d => link(d.src, d.label)))),
    section('Podcast', list(cr.podcast.map(p => link(p.url, p.title)))),
    section('Certificates', list(c.certificates.map(x => `${esc(x.title)}, ${esc(x.issuer)} (${esc(x.year)})`))),
    section('Contact', list(c.contact.map(x => `${esc(x.label)}: ${link(x.url, x.value)}`))),
  ].join('')}
    </div>
    `;
}

export function buildStatic() {
  const page = readFileSync(PAGE, 'utf8');
  if (!BLOCK.test(page)) throw new Error('STATIC markers not found in portfolio/index.html');
  const html = staticHtml(JSON.parse(readFileSync(CONTENT, 'utf8')));
  const next = page.replace(BLOCK, (_, start, end) => start + html + end);
  if (next === page) return console.log('static HTML unchanged');
  writeFileSync(PAGE, next);
  console.log('static HTML updated');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildStatic();
