// Image exports: JPG conversion, thumbnails and the DOCX ad kit (hand-written OOXML zipped with the system zip).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { config } from './env.js';
import { assetFile } from './storage.js';
import { db } from './db.js';
import { FORMAT_LABEL } from './images-ads.js';
import { toJpeg } from './image-convert.js';

const pexec = promisify(execFile);

export const slugify = (s) => String(s || '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'image';
export const ratioSlug = (r) => (r && r !== 'auto' ? String(r).replace(':', 'x') : '');
export function fileBase(a) {
  const ratio = ratioSlug(a.meta?.ratio || a.meta?.aspect_ratio);
  return [slugify(a.title || a.meta?.concept?.headline || a.id), ratio].filter(Boolean).join('-');
}

/** Converts any image asset to a JPEG file (cached). Returns the path. */
export async function jpgOf(a, { max = 0, quality = 90 } = {}) {
  const src = assetFile(a.id);
  if (!src || !fs.existsSync(src)) throw new Error('Image file missing');
  const dir = path.join(config.dataDir, 'cache', 'jpg');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `${a.id}${max ? `-w${max}` : ''}.jpg`);
  if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs) return out;
  await toJpeg(src, out, { max, quality });
  return out;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function run(text, { bold = false, size = 0, color = '', italic = false } = {}) {
  const pr = ['<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>', bold && '<w:b/>', italic && '<w:i/>', color && `<w:color w:val="${color}"/>`, size && `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`].filter(Boolean).join('');
  // Line breaks inside one paragraph.
  const parts = String(text ?? '').split('\n');
  return parts.map((t, i) => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`).join('');
}
const para = (runs, { after = 120, before = 0 } = {}) => `<w:p><w:pPr><w:spacing w:before="${before}" w:after="${after}"/></w:pPr>${runs}</w:p>`;

function picture(rid, cx, cy, name) {
  return `<w:p><w:pPr><w:spacing w:after="200"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="${esc(name)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="${esc(name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

/** Builds the ad kit DOCX for an image asset. Returns a Buffer. */
const STATUS = { pass: 'Passed', review: 'Allowed, needs a human sign-off', fail: 'Fails a rule' };
/** Why this ad, the buyer proof behind it and the compliance result (static ads planned by the brief step). */
function whyBlock(a, label) {
  const b = a.meta?.static_brief;
  const c = a.meta?.compliance;
  const out = [];
  const line = (k, v) => para(run(`${k}: `, { bold: true, size: 20 }) + run(v, { size: 20 }), { after: 40 });
  if (b?.why || b?.angle) {
    out.push(label('WHY THIS AD'));
    if (b.why) out.push(para(run(b.why, { size: 22 })));
    for (const [k, v] of [['Angle', b.angle], ['Who', b.who], ['Cause', b.cause], ['Awareness', b.awareness], ['Proof count', b.proof_count]]) if (v) out.push(line(k, v));
  }
  if (a.meta?.proof?.length) {
    out.push(label('PROOF (BUYER WORDS, NO NAMES)'));
    for (const q of a.meta.proof) out.push(para(run(`"${q.text}" `, { italic: true, size: 20 }) + run(`(${q.id})`, { size: 18, color: '666666' }), { after: 60 }));
  }
  if (c?.status) {
    out.push(label('COMPLIANCE'), line('Result', STATUS[c.status] || c.status));
    for (const i of (c.issues || []).filter((x) => x.severity !== 'warn')) out.push(line(i.field, `${i.message}${i.text ? ` "${i.text}"` : ''}`));
    if (c.rewrites?.length) out.push(line('Rewritten before rendering', String(c.rewrites.length)));
  }
  return out;
}

export async function adKitDocx(a) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-adkit-'));
  try {
    const jpg = await jpgOf(a, { max: 1600, quality: 88 });
    fs.mkdirSync(path.join(tmp, '_rels'));
    fs.mkdirSync(path.join(tmp, 'word', '_rels'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'word', 'media'));
    fs.mkdirSync(path.join(tmp, 'docProps'));
    fs.copyFileSync(jpg, path.join(tmp, 'word', 'media', 'image1.jpeg'));

    // Picture size: fit in 6 x 7.5 inches.
    const w = a.width || 1024, h = a.height || 1024;
    const EMU = 914400;
    const scale = Math.min((6 * EMU) / w, (7.5 * EMU) / h);
    const cx = Math.round(w * scale), cy = Math.round(h * scale);

    const copy = a.meta?.copy || {};
    const product = a.product_id ? db.prepare('SELECT name FROM products WHERE id=?').get(a.product_id)?.name : '';
    const project = a.project_id ? db.prepare('SELECT name FROM projects WHERE id=?').get(a.project_id)?.name : '';
    const label = (t) => para(run(t, { bold: true, size: 20, color: '666666' }), { before: 160, after: 40 });
    const body = [
      para(run(a.title || 'Static ad', { bold: true, size: 36 }), { after: 80 }),
      para(run('Ad kit', { size: 20, color: '666666' }), { after: 240 }),
      picture('rIdImg1', cx, cy, `${fileBase(a)}.jpg`),
      label('PRIMARY TEXT'), ...String(copy.primary_text || '(none)').split(/\n\s*\n/).map((p) => para(run(p.trim(), { size: 22 }))),
      label('HEADLINE'), para(run(copy.headline || '(none)', { size: 22 })),
      label('DESCRIPTION'), para(run(copy.description || '(none)', { size: 22 })),
      label('DETAILS'),
      ...[
        ['Aspect ratio', a.meta?.ratio || a.meta?.aspect_ratio || ''],
        ['Format', (() => { const f = a.meta?.concept?.format || a.meta?.format; return f ? FORMAT_LABEL[f] || f : a.meta?.type === 'image' ? 'Image' : 'Ad'; })()],
        ['Angle', a.meta?.concept?.angle || ''],
        ['Product', product || ''],
        ['Project', project || ''],
        ['Model', a.meta?.model || ''],
        ['Size', a.width && a.height ? `${a.width} x ${a.height}px` : ''],
        ['Created', new Date(a.created_at).toLocaleString('en-AU')],
      ].filter(([, v]) => v).map(([k, v]) => para(run(`${k}: `, { bold: true, size: 20 }) + run(v, { size: 20 }), { after: 40 })),
      ...whyBlock(a, label),
    ].join('');

    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
    fs.writeFileSync(path.join(tmp, '[Content_Types].xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
    fs.writeFileSync(path.join(tmp, '_rels', '.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
    fs.writeFileSync(path.join(tmp, 'docProps', 'core.xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(a.title || 'Ad kit')}</dc:title><dc:creator>Loopy Studio</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`);
    fs.writeFileSync(path.join(tmp, 'word', '_rels', 'document.xml.rels'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.jpeg"/></Relationships>`);
    fs.writeFileSync(path.join(tmp, 'word', 'document.xml'), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="${WP}"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`);

    const out = path.join(tmp, 'kit.docx');
    await pexec('zip', ['-X', '-q', '-r', out, '[Content_Types].xml', '_rels', 'docProps', 'word'], { cwd: tmp });
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
