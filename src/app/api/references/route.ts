import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import { buildReferencePdf, type PdfSection } from '@/lib/referencePdf';
import path from 'path';

// ---------------------------------------------------------------------------
// REFERENCE FORMS endpoint (/references and /reference-check).
//
// Saves each submission STRAIGHT INTO JOBADDER as a branded PDF in the
// candidate's DOCUMENTS (attachment type Reference)
// (candidate id comes from the form link). Nothing is emailed.
//
// Server .env needs a JobAdder API app (developers.jobadder.com):
//   JOBADDER_CLIENT_ID, JOBADDER_CLIENT_SECRET, JOBADDER_REFRESH_TOKEN
// JobAdder rotates the refresh token on every use, so the newest one is kept
// in JOBADDER_TOKEN_FILE (default ./.jobadder-token.json, gitignored).
// ---------------------------------------------------------------------------

const TOKEN_URL = 'https://id.jobadder.com/connect/token';
const TOKEN_FILE = process.env.JOBADDER_TOKEN_FILE || path.join(process.cwd(), '.jobadder-token.json');

type Tok = { access_token: string; refresh_token: string; api: string; expires_at: number };
let cached: Tok | null = null;

async function loadTok(): Promise<Partial<Tok>> {
  if (cached) return cached;
  try { return JSON.parse(await fs.readFile(TOKEN_FILE, 'utf8')); } catch { return {}; }
}

async function token(): Promise<Tok> {
  const saved = await loadTok();
  if (saved.access_token && saved.api && saved.expires_at && saved.expires_at > Date.now() + 60_000) return saved as Tok;
  const refresh = saved.refresh_token || process.env.JOBADDER_REFRESH_TOKEN;
  if (!refresh || !process.env.JOBADDER_CLIENT_ID || !process.env.JOBADDER_CLIENT_SECRET) throw new Error('JobAdder not configured');
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token', refresh_token: refresh,
      client_id: process.env.JOBADDER_CLIENT_ID, client_secret: process.env.JOBADDER_CLIENT_SECRET,
    }),
  });
  if (!res.ok) throw new Error(`JobAdder token ${res.status}`);
  const j = await res.json();
  const tok: Tok = {
    access_token: j.access_token, refresh_token: j.refresh_token || refresh,
    api: String(j.api || 'https://api.jobadder.com/v2').replace(/\/$/, ''),
    expires_at: Date.now() + (Number(j.expires_in) || 3600) * 1000,
  };
  cached = tok;
  await fs.writeFile(TOKEN_FILE, JSON.stringify(tok), { mode: 0o600 });
  return tok;
}

async function uploadReferenceDoc(candidateId: string, fileName: string, pdf: Uint8Array) {
  const tok = await token();
  const form = new FormData();
  form.append('fileData', new Blob([pdf as BlobPart], { type: 'application/pdf' }), fileName);
  const res = await fetch(`${tok.api}/candidates/${candidateId}/attachments/Reference`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tok.access_token}` },
    body: form,
  });
  if (!res.ok) throw new Error(`JobAdder upload ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

const safeName = (v: string) => v.replace(/[^A-Za-z0-9 .\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Candidate';

const clean = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 });
  }
  if (clean(body.hp)) return NextResponse.json({ ok: true });

  const kind = body.kind === 'referee' ? 'referee' : 'candidate';
  const candidateId = clean(body.candidateId, 20).replace(/[^0-9]/g, '');
  const candidateName = clean(body.candidateName, 120);
  const jobTitle = clean(body.jobTitle, 100);
  const placementType = clean(body.placementType, 30);
  if (!candidateId) {
    return NextResponse.json({ ok: false, error: 'This link is incomplete. Please call 01324 613198.' }, { status: 400 });
  }
  const wa = (body.whatsapp || {}) as Record<string, unknown>;
  const waLine = wa.ok === true ? `YES - ${clean(wa.mobile, 40)}` : 'NO';
  const received = new Date().toLocaleString('en-GB', { timeZone: 'Europe/London' });
  const boxes: [string, string][] = [['CANDIDATE', candidateName || '-'], ['JOB TITLE', jobTitle || '-'], ['PLACEMENT TYPE', placementType || '-']];
  const stamp = new Date().toISOString().slice(0, 10);

  let title: string, fileName: string, intro: string;
  let sections: PdfSection[];

  if (kind === 'candidate') {
    const refs = Array.isArray(body.referees) ? body.referees.slice(0, 2) : [];
    const rows = refs.map((r) => {
      const o = (r || {}) as Record<string, unknown>;
      return {
        name: clean(o.name, 100), company: clean(o.company, 150), email: clean(o.email, 150),
        phone: clean(o.phone, 40), location: clean(o.location, 100), website: clean(o.website, 200),
      };
    });
    if (rows.length < 2 || rows.some((r) => !r.name || !r.company || (!r.email && !r.phone))) {
      return NextResponse.json({ ok: false, error: 'Please complete both referees.' }, { status: 422 });
    }
    title = 'REFEREE DETAILS';
    fileName = `Referee Details - ${safeName(candidateName)} - ${stamp}.pdf`;
    intro = `Referee details submitted online by ${candidateName || 'the candidate'} on ${received}.`;
    sections = rows.map((r, i) => ({
      title: `REFEREE ${i + 1}`,
      rows: [['NAME', r.name], ['COMPANY', r.company], ['EMAIL', r.email || 'NONE - NEED A CALL'],
        ['MOBILE / OFFICE', r.phone || '-'], ['LOCATION', r.location || '-'], ['WEBSITE', r.website || '-']] as [string, string][],
    }));
    sections.push({ title: 'AUTHORISATION', rows: [
      ['AUTHORISED', 'YES - the candidate authorised Recruitment Direct UK Limited to contact these referees.'],
      ['WHATSAPP OK', waLine], ['RECEIVED', received]] });
  } else {
    const o = (body.reference || {}) as Record<string, unknown>;
    const r = {
      refereeName: clean(o.refereeName, 100), refereeCompany: clean(o.refereeCompany, 150),
      refereeEmail: clean(o.refereeEmail, 150), refereeJobTitle: clean(o.refereeJobTitle, 100),
      refereePhone: clean(o.refereePhone, 40), candidateJobTitle: clean(o.candidateJobTitle, 100),
      from: clean(o.from, 20), to: clean(o.to, 20), leaving: clean(o.leaving, 30),
      timekeeping: clean(o.timekeeping, 20), reliability: clean(o.reliability, 20), quality: clean(o.quality, 20),
      conduct: clean(o.conduct, 20), reemploy: clean(o.reemploy, 20), comments: clean(o.comments, 2000),
    };
    if (!r.refereeName || !r.from || !r.timekeeping || !r.reliability || !r.quality || !r.conduct || !r.reemploy) {
      return NextResponse.json({ ok: false, error: 'Please complete the required fields.' }, { status: 422 });
    }
    const ym = (v: string) => { const m = /^(\d{4})-(\d{2})$/.exec(v); return m ? new Date(+m[1], +m[2] - 1, 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' }) : v; };
    title = 'REFERENCE';
    fileName = `Reference - ${safeName(candidateName)} - ${safeName(r.refereeName)} - ${stamp}.pdf`;
    intro = `Reference given online by ${r.refereeName}${r.refereeCompany ? ', ' + r.refereeCompany : ''}, on ${received}.`;
    sections = [
      { title: 'REFEREE', rows: [['NAME', r.refereeName], ['COMPANY', r.refereeCompany || '-'], ['JOB TITLE', r.refereeJobTitle || '-'],
        ['EMAIL', r.refereeEmail || '-'], ['MOBILE / OFFICE', r.refereePhone || '-']] },
      { title: 'EMPLOYMENT', rows: [['JOB TITLE', r.candidateJobTitle || '-'], ['DATES', `${ym(r.from)} to ${r.to ? ym(r.to) : 'still employed / not given'}`],
        ['REASON FOR LEAVING', r.leaving || '-']] },
      { title: 'REFERENCE', rows: [['ATTENDANCE AND TIMEKEEPING', r.timekeeping], ['RELIABILITY', r.reliability], ['QUALITY OF WORK', r.quality],
        ['CONDUCT OR DISCIPLINARY ISSUES', r.conduct], ['WOULD RE-EMPLOY', r.reemploy], ['COMMENTS', r.comments || '-']] },
      { title: 'CONFIRMATION', rows: [['CONFIRMED ACCURATE', 'YES - the referee confirmed this reference is accurate to the best of their knowledge.'],
        ['WHATSAPP OK', waLine], ['RECEIVED', received]] },
    ];
  }

  try {
    const pdf = await buildReferencePdf({ title, boxes, intro, sections });
    await uploadReferenceDoc(candidateId, fileName, pdf);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Reference save to JobAdder failed:', err, JSON.stringify({ candidateId, title, sections }));
    return NextResponse.json({ ok: false, error: 'Could not save. Please try again or call 01324 613198.' }, { status: 502 });
  }
}
