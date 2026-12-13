"use client";

import { useMemo, useState } from "react";

/*
 * REFERENCE FORMS (candidate + referee), Recruitment Direct branded.
 *
 * Links are sent by the AI CONTACT AGENT when a worker moves to PLACED.
 * Pre-filled details travel in the `d` query parameter as base64url JSON:
 *   candidate: { id, n, j, t, m (candidate mobile), r: [{ name, company, email, phone, location, website }] }
 *   referee:   { id, n, j, t, rn, rc, re, cj, cf, ct }
 *     id/n = JobAdder candidate id + name, j = job title, t = placement type,
 *     rn/rc/re = referee name/company/email, cj/cf/ct = candidate job title, from, to (YYYY-MM).
 * Submissions POST to /api/references, which emails the office mailbox.
 */

type Referee = { name: string; company: string; email: string; phone: string; location: string; website: string };

function decode(d: string | undefined): Record<string, unknown> {
  if (!d) return {};
  try {
    const b64 = d.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(b64)));
    const v = JSON.parse(json);
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
const s = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : typeof v === "number" ? String(v) : "");
const month = (v: unknown) => (/^\d{4}-\d{2}$/.test(s(v)) ? s(v) : "");

const RATINGS = ["EXCELLENT", "GOOD", "SATISFACTORY", "POOR"];
const YND = ["YES", "NO", "DON'T KNOW"];
const LEAVING = ["CONTRACT ENDED", "RESIGNED", "REDUNDANCY", "DISMISSED", "STILL EMPLOYED"];

const css = `
.rf-page{min-height:100vh;background:#eef1f6;padding:28px 12px 40px;font-family:Poppins,Inter,system-ui,sans-serif;color:#0e1726}
.rf{max-width:800px;margin:0 auto;background:#fff;box-shadow:0 10px 40px #0e172618}
.rf-strip{display:grid;grid-template-columns:62fr 24fr 9fr 5fr;height:7px}
.rf-strip i:nth-child(1){background:#1f6feb}.rf-strip i:nth-child(2){background:#2ec4a0}.rf-strip i:nth-child(3){background:#f5a524}.rf-strip i:nth-child(4){background:#e5484d}
.rf-in{padding:34px 44px 30px}
.rf-head{display:flex;align-items:center;gap:30px;margin-bottom:26px}
.rf-head img{width:96px;height:96px;object-fit:contain}
.rf-h1{font-size:32px!important;line-height:1.1!important;font-weight:800;margin:0;letter-spacing:-.01em;text-transform:uppercase}
.rf-head p{margin:4px 0 0;color:#5b6575;font-size:14px}
.rf-boxes{display:grid;grid-template-columns:repeat(3,1fr);border-top:4px solid #1f6feb;background:#f1f5fd;margin-bottom:24px}
.rf-boxes div{padding:12px 18px;border-left:1px solid #dbe3f1}.rf-boxes div:first-child{border-left:0}
.rf-boxes span{display:block;font-size:11px;letter-spacing:.06em;color:#5b6575;text-transform:uppercase}
.rf-boxes b{display:block;font-size:17px;font-weight:700;margin-top:2px;word-break:break-word}
.rf-note{font-size:14px;color:#3b4555;margin:0 0 22px;line-height:1.5}
.rf-h2{font-size:18px!important;line-height:1.3!important;letter-spacing:0!important;font-weight:800;margin:26px 0 10px!important;padding-left:14px;border-left:5px solid #2ec4a0;text-transform:uppercase}
.rf-rows>div{display:grid;grid-template-columns:34% 66%;gap:12px;align-items:center;padding:9px 14px;background:#f8fafc;border-bottom:1px solid #e6eaf0}
.rf-rows dt{font-size:14px;font-weight:600}
.rf-rows dt small{display:block;font-weight:400;font-size:11.5px;color:#6b7686;margin-top:2px}
.rf-rows dd{margin:0}
.rf-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rf-three{display:grid;grid-template-columns:1fr 1fr;gap:10px}.rf-three>:first-child{grid-column:1/-1}
.rf input[type=text],.rf input[type=email],.rf input[type=tel],.rf input[type=month],.rf textarea{width:100%;box-sizing:border-box;font:15px Poppins,Inter,system-ui,sans-serif;border:1px solid #d5dbe5;border-radius:8px;padding:10px 12px;min-height:44px;background:#fff;color:#0e1726}
.rf input:focus,.rf textarea:focus{outline:none;border-color:#1f6feb;box-shadow:0 0 0 3px #1f6feb26}
.rf .rf-in input.pre{background:#fffbea;border-color:#f1d27a}
.rf-pills{display:grid;gap:8px}
.rf-pills.c2{grid-template-columns:repeat(2,1fr)}.rf-pills.c3{grid-template-columns:repeat(3,1fr)}.rf-pills.c4{grid-template-columns:repeat(4,1fr)}.rf-pills.c5{grid-template-columns:repeat(3,1fr)}
.rf-pills label{position:relative}
.rf-pills input{position:absolute;opacity:0;inset:0}
.rf-pills span{display:flex;align-items:center;justify-content:center;height:100%;box-sizing:border-box;text-align:center;border:1px solid #d5dbe5;border-radius:8px;padding:9px 4px;font-size:12px;line-height:1.2;font-weight:500;background:#fff;cursor:pointer;user-select:none}
.rf-pills input:checked+span{background:#1f6feb;border-color:#1f6feb;color:#fff;font-weight:700}
.rf-pills input:focus-visible+span{box-shadow:0 0 0 3px #1f6feb40}
.rf-consent{display:flex;gap:12px;align-items:flex-start;background:#f8fafc;padding:14px;font-size:14px;line-height:1.5;border-bottom:1px solid #e6eaf0}
.rf-consent input[type=checkbox]{width:20px;height:20px;margin-top:2px;flex:none}
.rf-wa{align-items:center;flex-wrap:wrap;font-size:13px}.rf .rf-wa input[type=tel]{width:200px;min-height:38px;padding:6px 10px}
.rf-actions{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:22px}
.rf-btn{display:block;text-align:center;text-decoration:none;border-radius:10px;padding:15px;font:700 17px Poppins,Inter,sans-serif;cursor:pointer;border:2px solid #0e1726;background:#fff;color:#0e1726}
.rf .rf-btn.p{background:#1f6feb!important;border-color:#1f6feb;color:#fff;box-shadow:none}
.rf-btn:disabled{opacity:.55}
.rf-err{color:#c22;font-weight:600;margin-top:14px}
.rf-done{text-align:center;padding:30px 10px 10px}
.rf-done .rf-h2{border:0;padding:0;font-size:26px!important}
.rf-foot{margin-top:30px;padding-top:12px;border-top:1px solid #e6eaf0;position:relative;font-size:11.5px;color:#6b7686;line-height:1.55}
.rf-foot:before{content:"";position:absolute;top:-1px;left:0;width:80px;height:2px;background:#1f6feb}
.rf-foot b{display:block;color:#0e1726;font-weight:600;font-size:12px;margin-bottom:3px}
@media(max-width:700px){.rf-in{padding:24px 18px}.rf-head{gap:16px}.rf-head img{width:64px;height:64px}.rf-h1{font-size:24px}
.rf-boxes,.rf-rows>div,.rf-three,.rf-actions{grid-template-columns:1fr}.rf-boxes div{border-left:0;border-top:1px solid #dbe3f1}
.rf-pills.c4,.rf-pills.c5{grid-template-columns:repeat(2,1fr)}.rf-h1{font-size:24px!important}}
`;

function Pills({ name, options, value, onChange, cols }: { name: string; options: string[]; value: string; onChange: (v: string) => void; cols?: number }) {
  return (
    <div className={`rf-pills c${cols || options.length}`} role="radiogroup">
      {options.map((o) => (
        <label key={o}>
          <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} />
          <span>{o}</span>
        </label>
      ))}
    </div>
  );
}

export default function ReferenceForm({ kind, d }: { kind: "candidate" | "referee"; d?: string }) {
  const data = useMemo(() => decode(d), [d]);
  const candidateName = s(data.n, 120);
  const candidateId = s(data.id, 20).replace(/[^0-9]/g, "");
  const jobTitle = s(data.j, 100);
  const placementType = s(data.t, 30);
  const pre = Array.isArray(data.r) ? (data.r as Record<string, unknown>[]) : [];

  const [refs, setRefs] = useState<Referee[]>(() =>
    [0, 1].map((i) => {
      const p = pre[i] || {};
      return { name: s(p.name, 100), company: s(p.company, 150), email: s(p.email, 150), phone: s(p.phone, 40), location: s(p.location, 100), website: s(p.website, 200) };
    }),
  );
  const prefilled = useMemo(() => refs.map((r) => ({ ...r })), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [ref, setRef] = useState({
    refereeName: s(data.rn, 100), refereeCompany: s(data.rc, 150), refereeEmail: s(data.re, 150), refereeJobTitle: "", refereePhone: "",
    candidateJobTitle: s(data.cj, 100), from: month(data.cf), to: month(data.ct),
    timekeeping: "", reliability: "", quality: "", conduct: "", leaving: "", reemploy: "", comments: "",
  });
  const preRef = useMemo(() => ({ ...ref }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const up = (k: keyof typeof ref) => (v: string) => setRef((r) => ({ ...r, [k]: v }));

  const [consent, setConsent] = useState(false);
  const [waOk, setWaOk] = useState(false);
  const [waMobile, setWaMobile] = useState(s(data.m, 40));
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  const setR = (i: number, k: keyof Referee, v: string) => setRefs((a) => a.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (kind === "candidate") {
      for (const [i, r] of refs.entries()) {
        if (!r.name || !r.company || (!r.email && !r.phone)) return setErr(`REFEREE ${i + 1}: please add NAME, COMPANY and an EMAIL or MOBILE / OFFICE number.`);
      }
    } else {
      if (!ref.refereeName || !ref.from) return setErr("Please add YOUR NAME and the DATES EMPLOYED.");
      if (!ref.timekeeping || !ref.reliability || !ref.quality || !ref.conduct || !ref.reemploy) return setErr("Please answer each REFERENCE question (one tap each).");
    }
    if (!consent) return setErr("Please tick the box to confirm.");
    if (waOk && !waMobile.trim()) return setErr("Please add your MOBILE for WHATSAPP, or untick the WHATSAPP box.");
    setBusy(true);
    try {
      const res = await fetch("/api/references", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(kind === "candidate"
          ? { kind, candidateId, candidateName, jobTitle, placementType, referees: refs, whatsapp: { ok: waOk, mobile: waOk ? waMobile : "" }, hp }
          : { kind, candidateId, candidateName, jobTitle, placementType, reference: ref, whatsapp: { ok: waOk, mobile: waOk ? waMobile : "" }, hp }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j.error || "Could not send. Please call 01324 613198.");
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const inp = (i: number, k: keyof Referee, ph: string, type = "text") => (
    <input type={type} placeholder={ph} aria-label={`Referee ${i + 1} ${ph}`} value={refs[i][k]}
      className={prefilled[i][k] ? "pre" : ""} onChange={(e) => setR(i, k, e.target.value)} autoComplete="off" />
  );

  const title = kind === "candidate" ? "YOUR REFERENCES" : "REFERENCE REQUEST";
  const boxes: [string, string][] = [
    ["CANDIDATE", candidateName || "-"],
    ["JOB TITLE", jobTitle || "-"],
    ["PLACEMENT TYPE", placementType || "-"],
  ];

  return (
    <div className="rf-page">
      <style>{css}</style>
      <div className="rf">
        <div className="rf-strip"><i /><i /><i /><i /></div>
        <div className="rf-in">
          <div className="rf-head">
            <img src="/logo.png" alt="Recruitment Direct UK" />
            <div><div className="rf-h1" role="heading" aria-level={1}>{title}</div><p>Recruitment Direct UK · 01324 613198</p></div>
          </div>
          <div className="rf-boxes">
            {boxes.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
          </div>

          {done ? (
            <div className="rf-done">
              <div className="rf-h2" role="heading" aria-level={2}>THANK YOU</div>
              <p>{kind === "candidate"
                ? "Your REFERENCES have been sent to Recruitment Direct. We will contact your referees now."
                : "Your REFERENCE has been sent to Recruitment Direct. Thank you for your time."}</p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              {kind === "candidate" ? (
                <>
                  <p className="rf-note">We need <b>2 REFERENCES</b>. Details we already hold are <b>PRE-FILLED</b> in yellow. Please <b>CHECK</b>, <b>CORRECT</b> and <b>COMPLETE</b>. It takes about 2 minutes.</p>
                  {[0, 1].map((i) => (
                    <section key={i}>
                      <div className="rf-h2" role="heading" aria-level={2}>REFEREE {i + 1}</div>
                      <dl className="rf-rows">
                        <div><dt>NAME AND COMPANY</dt><dd className="rf-two">{inp(i, "name", "Name")}{inp(i, "company", "Company")}</dd></div>
                        <div><dt>EMAIL AND PHONE<small>Email or mobile / office needed</small></dt><dd className="rf-two">{inp(i, "email", "Email", "email")}{inp(i, "phone", "Mobile or office", "tel")}</dd></div>
                        <div><dt>LOCATION AND WEBSITE<small>Optional</small></dt><dd className="rf-two">{inp(i, "location", "Location")}{inp(i, "website", "Website")}</dd></div>
                      </dl>
                    </section>
                  ))}
                  <div className="rf-h2" role="heading" aria-level={2}>AUTHORISATION</div>
                  <label className="rf-consent">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>I <b>AUTHORISE</b> Recruitment Direct UK Limited to contact my referees by telephone, email, SMS or WhatsApp to confirm my employment and obtain a reference, and to share it with clients for whom I am being considered.</span>
                  </label>
                </>
              ) : (
                <>
                  <p className="rf-note"><b>{candidateName || "Our candidate"}</b> has given your name as a <b>REFERENCE</b>. It takes about <b>1 MINUTE</b>, one tap per answer.</p>
                  <div className="rf-h2" role="heading" aria-level={2}>YOUR DETAILS</div>
                  <dl className="rf-rows">
                    <div><dt>NAME AND COMPANY</dt><dd className="rf-two">
                      <input type="text" aria-label="Your name" placeholder="Your name" className={preRef.refereeName ? "pre" : ""} value={ref.refereeName} onChange={(e) => up("refereeName")(e.target.value)} />
                      <input type="text" aria-label="Company" placeholder="Company" className={preRef.refereeCompany ? "pre" : ""} value={ref.refereeCompany} onChange={(e) => up("refereeCompany")(e.target.value)} /></dd></div>
                    <div><dt>JOB TITLE AND PHONE</dt><dd className="rf-two">
                      <input type="text" aria-label="Your job title" placeholder="Your job title" value={ref.refereeJobTitle} onChange={(e) => up("refereeJobTitle")(e.target.value)} />
                      <input type="tel" aria-label="Your phone" placeholder="Mobile or office" value={ref.refereePhone} onChange={(e) => up("refereePhone")(e.target.value)} /></dd></div>
                  </dl>
                  <div className="rf-h2" role="heading" aria-level={2}>EMPLOYMENT</div>
                  <dl className="rf-rows">
                    <div><dt>THEIR JOB TITLE AND DATES<small>From / to (leave TO blank if still employed)</small></dt><dd className="rf-three">
                      <input type="text" aria-label="Their job title" placeholder="Job title" className={preRef.candidateJobTitle ? "pre" : ""} value={ref.candidateJobTitle} onChange={(e) => up("candidateJobTitle")(e.target.value)} />
                      <input type="month" aria-label="Employed from" className={preRef.from ? "pre" : ""} value={ref.from} onChange={(e) => up("from")(e.target.value)} />
                      <input type="month" aria-label="Employed to" className={preRef.to ? "pre" : ""} value={ref.to} onChange={(e) => up("to")(e.target.value)} /></dd></div>
                    <div><dt>REASON FOR LEAVING</dt><dd><Pills name="leaving" options={LEAVING} value={ref.leaving} onChange={up("leaving")} /></dd></div>
                  </dl>
                  <div className="rf-h2" role="heading" aria-level={2}>REFERENCE</div>
                  <dl className="rf-rows">
                    <div><dt>ATTENDANCE AND TIMEKEEPING</dt><dd><Pills name="timekeeping" options={RATINGS} value={ref.timekeeping} onChange={up("timekeeping")} /></dd></div>
                    <div><dt>RELIABILITY</dt><dd><Pills name="reliability" options={RATINGS} value={ref.reliability} onChange={up("reliability")} /></dd></div>
                    <div><dt>QUALITY OF WORK</dt><dd><Pills name="quality" options={RATINGS} value={ref.quality} onChange={up("quality")} /></dd></div>
                    <div><dt>ANY CONDUCT OR DISCIPLINARY ISSUES?</dt><dd><Pills name="conduct" options={YND} value={ref.conduct} onChange={up("conduct")} /></dd></div>
                    <div><dt>WOULD YOU RE-EMPLOY?</dt><dd><Pills name="reemploy" options={YND} value={ref.reemploy} onChange={up("reemploy")} /></dd></div>
                    <div><dt>COMMENTS<small>Optional</small></dt><dd><textarea rows={2} aria-label="Comments" value={ref.comments} onChange={(e) => up("comments")(e.target.value)} /></dd></div>
                  </dl>
                  <div className="rf-h2" role="heading" aria-level={2}>CONFIRMATION</div>
                  <label className="rf-consent">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>I <b>CONFIRM</b> this reference is accurate to the best of my knowledge, and I agree Recruitment Direct UK Limited may share it with clients for whom the candidate is being considered.</span>
                  </label>
                </>
              )}
              <label className="rf-consent rf-wa">
                <input type="checkbox" checked={waOk} onChange={(e) => setWaOk(e.target.checked)} />
                <span>I am happy for Recruitment Direct to contact me by <b>WHATSAPP</b>.</span>
                {waOk && <input type="tel" aria-label="WhatsApp mobile" placeholder="Mobile" value={waMobile} onChange={(e) => setWaMobile(e.target.value)} />}
              </label>
              <input type="text" value={hp} onChange={(e) => setHp(e.target.value)} tabIndex={-1} aria-hidden="true" autoComplete="off" style={{ position: "absolute", left: "-9999px" }} />
              {err && <div className="rf-err" role="alert">{err}</div>}
              <div className="rf-actions">
                <button className="rf-btn p" disabled={busy}>{busy ? "SENDING…" : kind === "candidate" ? "SUBMIT REFERENCES" : "SEND REFERENCE"}</button>
              </div>
            </form>
          )}

          <div className="rf-foot">
            <b>Obtained under Regulation 19 of the Conduct of Employment Agencies and Employment Businesses Regulations 2003 (as amended).</b>
            Recruitment Direct UK Limited · Registered in Scotland, company number SC301107 · Registered office: Herkimer House, Mill Road Industrial Estate, Linlithgow Bridge, Linlithgow, EH49 7SF · www.rd1.co.uk
          </div>
        </div>
      </div>
    </div>
  );
}
