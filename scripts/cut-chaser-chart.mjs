/**
 * The printable time charts for cut-chaser/times/: one Letter page for one age
 * group, one gender and one course. scripts/cut-chaser-times.mjs calls this.
 *
 * chartLayout() places every line, box and piece of text once. chartPdf() and
 * chartSvg() draw that same layout, so the PDF and the print view can't differ.
 * The PDF is written here, without a library, and comes out the same byte for
 * byte each time; scripts/cut-chaser-times.test.mjs reads the numbers back out
 * of it. Black ink on white with one light gray, so it copies and prints in
 * black and white. The layout is our own: no USA Swimming logo or design.
 */

export const PAGE = { w: 612, h: 792, margin: 36 };
const LEFT = PAGE.margin;
const RIGHT = PAGE.w - PAGE.margin;
const EVENT_W = 100;
const CUT_W = 57;
const BEST_X = LEFT + EVENT_W + CUT_W * 6;

/** Coordinates are in points from the top left, like SVG. */
export function chartLayout({ title, course, courseNote, levels, rows, version, revised, pdfPage }) {
  const ops = [];
  const text = (s, x, y, size, o = {}) => ops.push({ k: 'text', s, x, y, size, ...o });
  const line = (x1, y1, x2, y2, w) => ops.push({ k: 'line', x1, y1, x2, y2, w });
  const box = (x, y, w, h, o) => ops.push({ k: 'box', x, y, w, h, ...o });

  text(title, LEFT, 58, 23, { bold: true });
  text(`USA Swimming motivational times, B to AAAA, ${version}`, LEFT, 77, 11.5);
  box(BEST_X - 40, 38, RIGHT - BEST_X + 40, 25, { fill: 0 });
  text(course.toUpperCase(), (BEST_X - 40 + RIGHT) / 2, 56, 15, { bold: true, align: 'middle', white: true });
  text(courseNote, RIGHT, 77, 9.5, { align: 'end' });

  text('Name', LEFT, 110, 11, { bold: true });
  box(LEFT + 38, 92, 262, 27, { stroke: 1 });
  ops.push({ k: 'name', x: LEFT + 44, y: 92, w: 250, h: 27 });
  text('Equal to the time or faster makes the cut.', RIGHT, 110, 9.5, { align: 'end' });

  const top = 142;
  const headH = 24;
  const rowH = Math.min(40, 528 / rows.length);
  const bottom = top + headH + rowH * rows.length;
  const colX = (i) => LEFT + EVENT_W + CUT_W * i;
  text('slowest', colX(0) + CUT_W / 2, top - 5, 8.5, { align: 'middle' });
  text('fastest', colX(5) + CUT_W / 2, top - 5, 8.5, { align: 'middle' });

  rows.forEach((r, i) => {
    if (i % 2) box(LEFT, top + headH + rowH * i, BEST_X - LEFT, rowH, { fill: 0.93 });
  });
  text('Event', LEFT + 7, top + 16, 11.5, { bold: true });
  levels.forEach((l, i) => text(l, colX(i) + CUT_W / 2, top + 16, 12, { bold: true, align: 'middle' }));
  text('My best time', (BEST_X + RIGHT) / 2, top + 16, 11.5, { bold: true, align: 'middle' });

  rows.forEach((r, i) => {
    const y = top + headH + rowH * i;
    const base = y + rowH / 2 + 4.2;
    text(r.label, LEFT + 7, base, 12, { bold: true });
    r.cuts.forEach((c, j) => text(c.time, colX(j) + CUT_W / 2, base, 12, { align: 'middle', cut: c.key }));
    // A heavier line where the stroke changes, so the eye finds fly or IM quickly.
    if (i) line(LEFT, y, RIGHT, y, rows[i - 1].stroke === r.stroke ? 0.4 : 1.2);
  });
  for (let i = 0; i < 6; i++) line(colX(i), top, colX(i), bottom, 0.4);
  line(BEST_X, top, BEST_X, bottom, 1.2);
  line(LEFT, top + headH, RIGHT, top + headH, 1.5);
  box(LEFT, top, RIGHT - LEFT, bottom - top, { stroke: 1.5 });

  const foot = PAGE.h - 80;
  text('Individual events. Use the swimmer’s age on the first day of the meet, and only times swum in this kind of pool.', LEFT, foot, 9);
  text(`Source: USA Swimming, 2028 Motivational Standards (age group) PDF, page ${pdfPage}. ${version}, revision dated ${revised}.`, LEFT, foot + 13, 9);
  text('Current version: usaswimming.org, Times, Time Standards. Meets and LSCs set their own qualifying times.', LEFT, foot + 26, 9);
  text('Not affiliated with USA Swimming', LEFT, foot + 42, 9.5, { bold: true });
  text('lonexa.ai/cut-chaser', RIGHT, foot + 42, 9.5, { bold: true, align: 'end' });
  return ops;
}

// ---------------------------------------------------------------- SVG (the print view)

const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v) => String(Math.round(v * 100) / 100);
const gray = (v) => (v === 0 ? '#000' : `#${Math.round(v * 255).toString(16).padStart(2, '0').repeat(3)}`);

export function chartSvg(ops, label) {
  const out = ops.map((o) => {
    if (o.k === 'line') return `<path d="M${n(o.x1)} ${n(o.y1)}L${n(o.x2)} ${n(o.y2)}" stroke="#000" stroke-width="${o.w}"/>`;
    if (o.k === 'box') return `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}" ${o.fill === undefined ? `fill="none" stroke="#000" stroke-width="${o.stroke}"` : `fill="${gray(o.fill)}"`}/>`;
    if (o.k === 'name') return `<svg x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}"><text data-name x="0" y="18.5" font-size="14"></text></svg>`;
    const attrs = [`x="${n(o.x)}"`, `y="${n(o.y)}"`, `font-size="${o.size}"`];
    if (o.bold) attrs.push('font-weight="700"');
    if (o.align) attrs.push(`text-anchor="${o.align}"`);
    if (o.white) attrs.push('fill="#fff"');
    if (o.cut) attrs.push(`data-cut="${xml(o.cut)}"`);
    return `<text ${attrs.join(' ')}>${xml(o.s)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${PAGE.w} ${PAGE.h}" role="img" aria-label="${xml(label)}" font-family="Helvetica, Arial, sans-serif">\n${out.join('\n')}\n</svg>`;
}

// ---------------------------------------------------------------- PDF

// Adobe's widths for Helvetica and Helvetica-Bold, characters 32 to 126, in thousandths of the size.
const WIDTHS = {
  regular: '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number),
  bold: '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number),
};
/** The two characters past ASCII the charts use: their WinAnsi code and width. */
const EXTRA = { '–': [0o226, 556, 556], '’': [0o222, 222, 278] };

export function textWidth(s, size, bold) {
  let w = 0;
  for (const ch of s) {
    const at = (bold ? WIDTHS.bold : WIDTHS.regular)[ch.charCodeAt(0) - 32] ?? EXTRA[ch]?.[bold ? 2 : 1];
    if (!at) throw new Error(`chart: no width for ${JSON.stringify(ch)}`);
    w += at;
  }
  return (w * size) / 1000;
}
const pdfString = (s) =>
  `(${[...s].map((ch) => (EXTRA[ch] ? `\\${EXTRA[ch][0].toString(8)}` : '()\\'.includes(ch) ? `\\${ch}` : ch)).join('')})`;

export function chartPdf(ops, { title, subject }) {
  const Y = (y) => n(PAGE.h - y);
  const draw = ops.flatMap((o) => {
    if (o.k === 'line') return [`${o.w} w ${n(o.x1)} ${Y(o.y1)} m ${n(o.x2)} ${Y(o.y2)} l S`];
    if (o.k === 'box') {
      const re = `${n(o.x)} ${Y(o.y + o.h)} ${n(o.w)} ${n(o.h)} re`;
      return [o.fill === undefined ? `${o.stroke} w ${re} S` : `${o.fill} g ${re} f 0 g`];
    }
    if (o.k === 'name') return []; // left blank to write in
    const w = textWidth(o.s, o.size, o.bold);
    const x = o.align === 'middle' ? o.x - w / 2 : o.align === 'end' ? o.x - w : o.x;
    return [`${o.white ? '1 g ' : ''}BT /${o.bold ? 'F2' : 'F1'} ${o.size} Tf ${n(x)} ${Y(o.y)} Td ${pdfString(o.s)} Tj ET${o.white ? ' 0 g' : ''}`];
  });
  const stream = draw.join('\n');
  const font = (name) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true /PrintScaling /None >> >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    font('Helvetica'),
    font('Helvetica-Bold'),
    `<< /Title ${pdfString(title)} /Subject ${pdfString(subject)} /Author (Lonexa LLC) >>`,
  ];
  // Every character written is one byte, so string lengths are byte offsets.
  let out = '%PDF-1.4\n';
  const at = objects.map((body, i) => {
    const start = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return start;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  if (/[^\x00-\x7f]/.test(out)) throw new Error('chart: a character the PDF writer does not encode');
  return out;
}
