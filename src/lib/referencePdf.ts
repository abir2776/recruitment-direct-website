import { promises as fs } from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

// Branded one-page (or more) PDF of a completed REFERENCE form, in the same
// look as the web form: colour strip, logo, header boxes, mint section bars,
// label / value rows and the Regulation 19 footer.

export type PdfSection = { title: string; rows: [string, string][] };

const INK = rgb(0.055, 0.09, 0.15);
const GREY = rgb(0.36, 0.4, 0.46);
const BLUE = rgb(0.12, 0.44, 0.92);
const MINT = rgb(0.18, 0.77, 0.63);
const AMBER = rgb(0.96, 0.65, 0.14);
const RED = rgb(0.9, 0.28, 0.3);
const BOX = rgb(0.945, 0.96, 0.99);
const ROW = rgb(0.973, 0.98, 0.988);
const LINE = rgb(0.9, 0.92, 0.94);

const W = 595.28, H = 841.89, M = 48;

function wrap(text: string, font: PDFFont, size: number, max: number): string[] {
  const out: string[] = [];
  for (const para of (text || '-').replace(/[^\x20-\x7E\n£]/g, ' ').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const t = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(t, size) > max && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

export async function buildReferencePdf(opts: {
  title: string; boxes: [string, string][]; intro?: string; sections: PdfSection[];
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let logo = null;
  try { logo = await pdf.embedPng(await fs.readFile(path.join(process.cwd(), 'public', 'logo-pdf.png'))); } catch { /* no logo */ }

  let page: PDFPage = pdf.addPage([W, H]);
  let y = 0;

  const strip = (p: PDFPage) => {
    const parts: [number, ReturnType<typeof rgb>][] = [[0.62, BLUE], [0.24, MINT], [0.09, AMBER], [0.05, RED]];
    let x = 0;
    for (const [f, c] of parts) { p.drawRectangle({ x, y: H - 6, width: W * f, height: 6, color: c }); x += W * f; }
  };
  const footer = (p: PDFPage) => {
    p.drawLine({ start: { x: M, y: 62 }, end: { x: W - M, y: 62 }, thickness: 0.6, color: LINE });
    p.drawLine({ start: { x: M, y: 62 }, end: { x: M + 60, y: 62 }, thickness: 1.4, color: BLUE });
    p.drawText('Obtained under Regulation 19 of the Conduct of Employment Agencies and Employment Businesses Regulations 2003 (as amended).', { x: M, y: 50, size: 6.8, font: bold, color: INK });
    p.drawText('Recruitment Direct UK Limited · Registered in Scotland, company number SC301107 · Registered office: Herkimer House, Mill Road', { x: M, y: 40, size: 6.5, font: reg, color: GREY });
    p.drawText('Industrial Estate, Linlithgow Bridge, Linlithgow, EH49 7SF · 01324 613198 · www.rd1.co.uk', { x: M, y: 31, size: 6.5, font: reg, color: GREY });
  };
  const newPage = () => { footer(page); page = pdf.addPage([W, H]); strip(page); y = H - 50; };
  const need = (h: number) => { if (y - h < 80) newPage(); };

  // Header
  strip(page);
  y = H - 40;
  if (logo) page.drawImage(logo, { x: M, y: y - 64, width: 64, height: 64 });
  page.drawText(opts.title, { x: M + 84, y: y - 30, size: 22, font: bold, color: INK });
  page.drawText('Recruitment Direct UK · 01324 613198 · www.rd1.co.uk', { x: M + 84, y: y - 48, size: 9, font: reg, color: GREY });
  y -= 84;

  // Boxes
  const bw = (W - 2 * M) / opts.boxes.length;
  page.drawRectangle({ x: M, y: y - 46, width: W - 2 * M, height: 46, color: BOX });
  page.drawRectangle({ x: M, y: y - 3, width: W - 2 * M, height: 3, color: BLUE });
  opts.boxes.forEach(([k, v], i) => {
    const x = M + i * bw + 12;
    page.drawText(k, { x, y: y - 18, size: 7, font: reg, color: GREY });
    page.drawText(wrap(v, bold, 11, bw - 20)[0] || '-', { x, y: y - 34, size: 11, font: bold, color: INK });
  });
  y -= 62;

  if (opts.intro) {
    for (const l of wrap(opts.intro, reg, 9, W - 2 * M)) { page.drawText(l, { x: M, y, size: 9, font: reg, color: GREY }); y -= 13; }
    y -= 4;
  }

  const labelW = (W - 2 * M) * 0.38;
  for (const s of opts.sections) {
    need(50);
    y -= 10;
    page.drawRectangle({ x: M, y: y - 14, width: 3.5, height: 16, color: MINT });
    page.drawText(s.title, { x: M + 10, y: y - 10, size: 11.5, font: bold, color: INK });
    y -= 24;
    for (const [k, v] of s.rows) {
      const lines = wrap(v, bold, 9, (W - 2 * M) - labelW - 20);
      const labelLines = wrap(k, reg, 8.5, labelW - 16);
      const h = Math.max(lines.length, labelLines.length) * 12 + 10;
      need(h);
      page.drawRectangle({ x: M, y: y - h, width: W - 2 * M, height: h, color: ROW });
      page.drawLine({ start: { x: M, y: y - h }, end: { x: W - M, y: y - h }, thickness: 0.5, color: LINE });
      labelLines.forEach((l, i) => page.drawText(l, { x: M + 10, y: y - 15 - i * 12, size: 8.5, font: reg, color: GREY }));
      lines.forEach((l, i) => page.drawText(l, { x: M + labelW, y: y - 15 - i * 12, size: 9, font: bold, color: INK }));
      y -= h;
    }
  }
  footer(page);
  return pdf.save();
}
