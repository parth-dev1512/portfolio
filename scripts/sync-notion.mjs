#!/usr/bin/env node
// Pulls the "Portfolio CMS" Notion databases into portfolio/content.json.
//   NOTION_TOKEN=secret_xxx node scripts/sync-notion.mjs
// No dependencies (Node 18+). Rows with Published unticked are skipped; rows sort by Order.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildStatic } from './build-static.mjs';

const OUT = fileURLToPath(new URL('../portfolio/content.json', import.meta.url));
const API = 'https://api.notion.com/v1';
const VERSION = '2025-09-03';

// Notion data source IDs of the databases on the "Portfolio CMS" page.
export const SOURCES = {
  projects: '43405d23-cbe3-8189-9b99-000ba9327023',
  currentProjects: '43405d23-cbe3-813a-844e-000be92c87bc',
  experience: '43405d23-cbe3-8127-9cce-000bd951e228',
  certificates: '43405d23-cbe3-81aa-86db-000b800c0b55',
  contact: '43405d23-cbe3-8113-a860-000b64b358c5',
  ventures: '43405d23-cbe3-81bc-a64e-000b94191b34',
  community: '43405d23-cbe3-8146-b395-000bc6cbb169',
  media: '43405d23-cbe3-81aa-8145-000bcba489ad',
};

const text = arr => (arr || []).map(t => t.plain_text).join('').trim();
const prop = (page, name) => {
  const p = page.properties[name];
  if (!p) return undefined;
  switch (p.type) {
    case 'title': case 'rich_text': return text(p[p.type]);
    case 'number': return p.number;
    case 'checkbox': return p.checkbox;
    case 'select': return p.select ? p.select.name : '';
    case 'multi_select': return p.multi_select.map(o => o.name);
    case 'url': return p.url || '';
    default: return undefined;
  }
};
const lines = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
const csv = s => (s || '').split(',').map(x => x.trim()).filter(Boolean);

export async function queryAll(id, token, fetchImpl = fetch) {
  const rows = [];
  let cursor;
  do {
    const res = await fetchImpl(`${API}/data_sources/${id}/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json' },
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    });
    if (!res.ok) throw new Error(`Notion ${res.status} for ${id}: ${await res.text()}`);
    const data = await res.json();
    rows.push(...data.results);
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return rows
    .filter(r => prop(r, 'Published'))
    .sort((a, b) => (prop(a, 'Order') ?? 1e9) - (prop(b, 'Order') ?? 1e9));
}

const mappers = {
  projects: r => ({
    name: prop(r, 'Name'), cats: prop(r, 'Categories'), desc: prop(r, 'Description'),
    tags: csv(prop(r, 'Tags')), preview: prop(r, 'Preview Image') || undefined,
    link: prop(r, 'Button Label') || '', url: prop(r, 'Button URL') || '#', download: !!prop(r, 'Is Download'),
  }),
  currentProjects: r => ({ name: prop(r, 'Name'), desc: prop(r, 'Description'), progress: Math.max(0, Math.min(100, prop(r, 'Progress') || 0)) }),
  experience: r => ({ name: prop(r, 'Name'), role: prop(r, 'Role'), detail: prop(r, 'Detail') }),
  certificates: r => ({ title: prop(r, 'Name'), issuer: prop(r, 'Issuer'), year: prop(r, 'Year'), icon: '' }),
  contact: r => ({ label: prop(r, 'Name'), value: prop(r, 'Display Text'), url: prop(r, 'Link'), icon: '' }),
  ventures: r => {
    const v = {
      name: prop(r, 'Name'), year: prop(r, 'Year'), status: prop(r, 'Status'), tagline: prop(r, 'Tagline'),
      desc: prop(r, 'Description'),
      links: lines(prop(r, 'Links')).map(l => { const [label, ...u] = l.split('|'); return { label: label.trim(), url: u.join('|').trim() }; }),
    };
    if (prop(r, 'Image')) v.image = prop(r, 'Image');
    if (prop(r, 'Image Fit') === 'contain') v.imageFit = 'contain';
    const g = lines(prop(r, 'Gallery'));
    if (g.length) v.gallery = g;
    return v;
  },
  community: r => ({ name: prop(r, 'Name'), role: prop(r, 'Role'), color: prop(r, 'Color') || '#FFD23F', sticker: '', detail: prop(r, 'Detail') }),
};

export function buildContent(raw) {
  const out = {};
  for (const k of Object.keys(mappers)) out[k] = raw[k].map(mappers[k]);
  const section = s => raw.media.filter(r => prop(r, 'Section') === s);
  const media = r => ({ label: prop(r, 'Name'), src: prop(r, 'Media URL'), type: prop(r, 'Type') || 'image' });
  out.creative = {
    films: section('films').map(r => ({ ...media(r), type: 'video' })),
    designs: section('designs').map(media),
    photos: section('photos').map(r => ({ src: prop(r, 'Media URL') })),
    podcast: section('podcast').map(r => ({ title: prop(r, 'Name'), url: prop(r, 'Media URL'), thumb: prop(r, 'Thumbnail') })),
  };
  return out;
}

async function main() {
  const token = process.env.NOTION_TOKEN;
  if (!token) { console.error('NOTION_TOKEN is not set'); process.exit(1); }
  const raw = {};
  for (const [k, id] of Object.entries(SOURCES)) raw[k] = await queryAll(id, token);
  const content = buildContent(raw);
  // Never publish an empty site because of a bad sync.
  if (!content.projects.length || !content.creative.films.length) throw new Error('Sync returned no projects/films; refusing to overwrite content.json');
  const next = JSON.stringify(content, null, 2) + '\n';
  if (existsSync(OUT) && readFileSync(OUT, 'utf8') === next) console.log('content.json unchanged');
  else {
    writeFileSync(OUT, next);
    console.log('content.json updated');
  }
  buildStatic();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exit(1); });
