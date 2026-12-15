"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import "./reference-form.css";

type Kind = "candidate" | "referee";
type Receipt = { status: "saved" | "pending" | "test"; message: string };
type Question = { key: string; text: string; kind: string };
type FormData = {
  status: "form" | Receipt["status"]; message?: string;
  candidateName: string; jobTitle: string; required?: number;
  company: { name: string; legal_name: string; phone: string; website: string; registered_in: string; number: string; office: string };
  regulation: string; referees?: Record<string, string>[]; referee?: Record<string, string>;
  questions?: Question[]; givenDates?: string; staffingQuestion?: string;
};
const RATINGS = ["Excellent", "Good", "Satisfactory", "Poor"];
const ANSWERS = ["Yes", "No", "Don't Know"];
const LEAVING = ["Contract ended", "Resigned", "Redundancy", "Dismissed", "Still employed"];
const isReceipt = (value: { status?: string }): value is Receipt => ["saved", "pending", "test"].includes(value.status || "");

function initialValues(data: FormData, kind: Kind): Record<string, string> {
  if (kind === "candidate") return Object.fromEntries((data.referees || []).flatMap((ref, i) =>
    ["name", "company", "email", "phone", "job_title", "relationship", "location", "website"].map(key => [`r${i + 1}_${key}`, ref[key] || ""])));
  const ref = data.referee || {};
  return { ref_name: ref.name || "", ref_company: ref.company || "", ref_job_title: ref.job_title || "",
    emp_job_title: ref.cand_job_title || "", emp_from: ref.cand_from || "", emp_to: ref.cand_to || "" };
}

export default function ReferenceForm({ kind, token }: { kind: Kind; token?: string }) {
  const [data, setData] = useState<FormData | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [prefilled, setPrefilled] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  const endpoint = `/api/reference-forms/${kind === "candidate" ? "r" : "q"}/${token || "invalid"}`;
  const validToken = /^[A-Za-z0-9_-]{32}$/.test(token || "");

  useEffect(() => {
    const controller = new AbortController();
    setData(null); setReceipt(null); setError(""); setValues({}); setUncertain(false); setLoading(true);
    if (!validToken) {
      setError("Please open the personal reference link in your email. Contact your consultant if you need a replacement.");
      setLoading(false);
      return;
    }
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.detail || "The reference form is unavailable. Please contact your consultant.");
      if (!result.company || (!isReceipt(result) && result.status !== "form")) throw new Error("The reference form is unavailable. Please contact your consultant.");
      setData(result);
      if (isReceipt(result)) setReceipt(result);
      else { const initial = initialValues(result, kind); setValues(initial); setPrefilled(initial); }
    }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Unable to load this reference."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, kind, validToken]);

  const change = (name: string, value: string) => setValues(previous => ({ ...previous, [name]: value }));
  const fail = (message: string) => { setError(message); window.setTimeout(() => alert.current?.focus(), 0); };
  async function checkStatus() {
    setBusy(true);
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.detail || "Unable to check the submission. Please contact your consultant.");
      if (isReceipt(result)) { setReceipt(result); setError(""); }
      else if (result.status === "form") { setUncertain(false); setError("Your submission has not been received. Your entries are still here; you can submit them now."); }
      else throw new Error("Unable to confirm the submission. Please contact your consultant.");
    } catch (e) { fail(e instanceof Error ? e.message : "Unable to check the submission."); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uncertain || !data) return;
    if (kind === "candidate") {
      for (const n of [1, 2]) {
        const get = (key: string) => (values[`r${n}_${key}`] || "").trim();
        if (n > (data.required || 2) && !["name", "email", "phone"].some(key => get(key))) continue;
        if (!get("name")) return fail(`Reference ${n}: Please enter your referee's name.`);
        if (!get("company")) return fail(`Reference ${n}: Please enter your referee's company.`);
        if (!get("email") && !get("phone")) return fail(`Reference ${n}: Please enter an email address or telephone number.`);
      }
    }
    if (!event.currentTarget.reportValidity()) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(values), cache: "no-store" });
      const result = await response.json();
      if (response.ok && isReceipt(result)) { setReceipt(result); window.scrollTo({ top: 0, behavior: "smooth" }); }
      else {
        if (response.status >= 500 || response.ok) setUncertain(true);
        fail(result.error || result.detail || "We could not confirm the submission. Your entries are kept here. Check its status before trying again.");
      }
    } catch {
      setUncertain(true);
      fail("We could not confirm the submission. Your entries are kept here. Check its status before trying again.");
    } finally { setBusy(false); }
  }

  const input = (name: string, label: string, type = "text", required = false, placeholder = label) => (
    <input name={name} type={type} aria-label={label} placeholder={placeholder} required={required} maxLength={name.endsWith("website") ? 300 : name.endsWith("phone") ? 40 : 200}
      value={values[name] || ""} onChange={event => change(name, event.target.value)} className={prefilled[name] ? "pre" : ""} autoComplete="off" />
  );
  const pills = (name: string, options: string[], required = false, labels = options) => (
    <div className={`rf-pills c${options.length}`} role="radiogroup" aria-label={name}>
      {options.map((option, i) => <label key={option}><input name={name} type="radio" value={option} required={required}
        checked={values[name] === option} onChange={() => change(name, option)} /><span>{labels[i]}</span></label>)}
    </div>
  );
  const row = (label: string, fields: ReactNode, hint?: string) => <div><dt>{label}{hint && <small>{hint}</small>}</dt><dd>{fields}</dd></div>;
  const checkbox = (name: string, text: string, required = false) => <label className="rf-consent"><input name={name} type="checkbox" value="yes" required={required}
    checked={values[name] === "yes"} onChange={event => change(name, event.target.checked ? "yes" : "")} /><span>{text}</span></label>;
  const company = data?.company;
  const title = kind === "candidate" ? "References" : data?.candidateName ? `Reference for ${data.candidateName}` : "Reference Request";
  return <main className="rf-page"><div className="rf"><div className="rf-strip" aria-hidden="true"><i /><i /><i /><i /></div><div className="rf-in">
    <header className="rf-head"><img src="/logo.png" alt="Recruitment Direct UK" /><div><h1 className="rf-h1">{title}</h1><p>{company?.name || "Recruitment Direct UK"} · <a href={`tel:${(company?.phone || "01324 613198").replace(/\s/g, "")}`}>{company?.phone || "01324 613198"}</a></p></div></header>
    {data && <div className="rf-boxes"><div><span>Candidate</span><b>{data.candidateName}</b></div><div><span>Job title</span><b>{data.jobTitle || "—"}</b></div></div>}
    {loading && <p role="status">Loading your reference form…</p>}
    {error && <div className="rf-err" role="alert" ref={alert} tabIndex={-1}>{error}</div>}
    {receipt ? <section className="rf-done" aria-live="polite"><h2 className="rf-h2">{receipt.status === "pending" ? "Update Pending" : receipt.status === "test" ? "Test Submission" : "Thank You"}</h2><p>{receipt.message}</p>
      {receipt.status === "pending" && <button className="rf-btn" onClick={checkStatus} disabled={busy}>{busy ? "Checking…" : "Check Status"}</button>}</section>
    : data && !loading && <form onSubmit={submit} noValidate>
      {kind === "candidate" ? <>
        <p className="rf-note">Please complete the details of your {data.required || 2} references, preferably recent managers.</p>
        {[1, 2].map(n => <section key={n}><h2 className="rf-h2">Reference {n}{n > (data.required || 2) ? " (Optional)" : ""}</h2><dl className="rf-rows">
          {row("Name and company", <div className="rf-two">{input(`r${n}_name`, `Reference ${n} name`, "text", n <= (data.required || 2), "Name")}{input(`r${n}_company`, `Reference ${n} company`, "text", n <= (data.required || 2), "Company")}</div>)}
          {row("Email and phone", <div className="rf-two">{input(`r${n}_email`, `Reference ${n} email`, "email", false, "Email")}{input(`r${n}_phone`, `Reference ${n} phone`, "tel", false, "Mobile or office")}</div>, "Email or phone needed")}
          {row("Job title and relationship", <div className="rf-two">{input(`r${n}_job_title`, `Reference ${n} job title`, "text", false, "Their job title")}<select name={`r${n}_relationship`} aria-label={`Reference ${n} relationship`} value={values[`r${n}_relationship`] || ""} onChange={event => change(`r${n}_relationship`, event.target.value)}><option value="">How do they know you?</option>{["Line Manager", "Supervisor", "Site Manager", "Director / Owner", "HR", "Other"].map(value => <option key={value}>{value}</option>)}</select></div>, "Optional")}
          {row("Location and website", <div className="rf-two">{input(`r${n}_location`, `Reference ${n} location`, "text", false, "Location")}{input(`r${n}_website`, `Reference ${n} website`, "text", false, "Website")}</div>, "Optional")}
        </dl></section>)}
        <h2 className="rf-h2">Authorisation</h2>
        {checkbox("consent", `I authorise ${company.legal_name} to contact my referees by phone, email, SMS or WhatsApp to confirm my employment and obtain a reference, and to share it with clients for whom I am being considered. The call may be made by an AI assistant and recorded.`, true)}
      </> : <>
        <p className="rf-note">Please fill out and press submit.</p>
        <section><h2 className="rf-h2">Your Details</h2><dl className="rf-rows">
          {row("Name and company", <div className="rf-two">{input("ref_name", "Your name", "text", true)}{input("ref_company", "Your company", "text", true)}</div>)}
          {row("Your job title", input("ref_job_title", "Your job title", "text", true))}
        </dl></section>
        <section><h2 className="rf-h2">Employment</h2><dl className="rf-rows">
          {row(`${data.referee?.cand_job_title || "Job title not supplied"}, ${data.givenDates || "Dates not supplied"}`, <>{pills("emp_correct", ["yes", "no"], true, ["Correct", "Not quite"])}{values.emp_correct === "no" && <div className="rf-three rf-edit">{input("emp_job_title", "Candidate job title")}{input("emp_from", "Employed from", "month")}{input("emp_to", "Employed to", "month")}</div>}</>, "Please confirm or correct")}
          {row("Reason for leaving", pills("emp_reason", LEAVING))}
        </dl></section>
        <section><h2 className="rf-h2">Reference</h2><dl className="rf-rows">{(data.questions || []).map(question => <div key={question.key}><dt>{question.text}{question.kind === "text" && <small>Optional</small>}</dt><dd>{question.kind === "text" ? <textarea name={`q_${question.key}`} aria-label={question.text} rows={3} value={values[`q_${question.key}`] || ""} onChange={event => change(`q_${question.key}`, event.target.value)} /> : pills(`q_${question.key}`, question.kind === "rating" ? RATINGS : ANSWERS, true)}</dd></div>)}</dl></section>
        {data.staffingQuestion && <section><h2 className="rf-h2">Staffing Requirements (Optional)</h2><dl className="rf-rows">{row(data.staffingQuestion, <>{pills("bd", ["yes", "no", "optout"], false, ["Yes, call me", "Not now", "Don't ask again"])}{values.bd === "yes" && input("bd_detail", "Roles, numbers, start date and best time to call")}</>)}</dl></section>}
        <h2 className="rf-h2">Confirmation</h2>{checkbox("confirmation", "I confirm this reference is accurate and will be shared with the client.", true)}
      </>}
      {checkbox("whatsapp_consent", `I am happy for ${company.name} to contact me by WhatsApp. (Optional)`)}
      <div className="rf-actions"><button className="rf-btn p" type="submit" disabled={busy || uncertain}>{busy ? "Submitting…" : kind === "candidate" ? "Submit References" : "Send Reference"}</button>{uncertain && <button className="rf-btn" type="button" onClick={checkStatus} disabled={busy}>Check Submission Status</button>}</div>
    </form>}
    <p className="rf-help">Need help? Call <a href={`tel:${(company?.phone || "01324 613198").replace(/\s/g, "")}`}>{company?.phone || "01324 613198"}</a>.</p>
    {company && <footer className="rf-foot"><b>{data.regulation}</b>{company.legal_name} · Registered in {company.registered_in}, company number {company.number} · Registered office: {company.office} · {company.website}</footer>}
  </div></div></main>;
}
