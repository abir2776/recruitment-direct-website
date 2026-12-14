"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingElements from "@/components/FloatingElements";

const SECTORS = [
  "Construction",
  "Renewables",
  "Engineering",
  "Logistics",
  "Healthcare",
  "Education",
  "Hospitality",
  "Business Support & IT",
  "Commercial & Office",
  "Facilities Management",
  "IT & Technology",
  "Accountancy, Finance & Banking",
  "Legal",
  "Manufacturing & Production",
  "Retail",
  "Sales & Marketing",
  "Human Resources",
  "Insurance",
  "Energy & Oil/Gas",
  "Property & Real Estate",
];

interface CompanyMatch {
  name: string;
  number: string;
  status: string;
  address: string;
  street: string;
  city: string;
  county: string;
  postcode: string;
  countryCode: string;
}

export default function OpenCreditAccountPage() {
  const [submitting, setSubmitting] = useState(false);

  // Company search: lists Companies House matches as the name is typed.
  const formRef = useRef<HTMLFormElement>(null);
  const [companyQuery, setCompanyQuery] = useState("");
  const [matches, setMatches] = useState<CompanyMatch[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<CompanyMatch | null>(null);

  useEffect(() => {
    const q = companyQuery.trim();
    if (selectedCompany || q.length < 2) {
      setMatches([]);
      setSearching(false);
      return;
    }
    const ctrl = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/company-search?q=${encodeURIComponent(q)}`, {
          signal: ctrl.signal,
        });
        const body = await res.json();
        setMatches(Array.isArray(body.items) ? body.items : []);
        setActiveIndex(-1);
        setListOpen(true);
      } catch {
        /* typing on, or search unavailable: the form still works by hand */
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [companyQuery, selectedCompany]);

  const pickCompany = (c: CompanyMatch) => {
    const form = formRef.current;
    const set = (name: string, value: string) => {
      const el = form?.elements.namedItem(name) as HTMLInputElement | null;
      if (!el) return;
      el.value = value;
      el.classList.remove("field-error");
      if (el.nextElementSibling?.classList.contains("field-error-msg")) {
        el.nextElementSibling.remove();
      }
    };
    setCompanyQuery(c.name);
    set("street", c.street);
    set("city", c.city);
    set("state", c.county);
    set("postalCode", c.postcode);
    set("countryCode", c.countryCode || "GB");
    set("company_registration_number", c.number);
    setSelectedCompany(c);
    setListOpen(false);
    setMatches([]);
  };

  const onCompanyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!listOpen || matches.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? matches.length - 1 : i - 1));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      pickCompany(matches[activeIndex]);
    } else if (e.key === "Escape") {
      setListOpen(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const get = (name: string) => String(data.get(name) ?? "").trim();

    // Unselected / empty fields are sent as empty strings.
    const street = get("street");
    const city = get("city");
    const state = get("state");
    const postalCode = get("postalCode");
    const countryCode = get("countryCode").toUpperCase();
    const registeredAddress =
      get("registered_address") ||
      [street, city, state, postalCode].filter(Boolean).join(", ");

    const payload = {
      company_name: get("company_registered_name"),
      registered_address: registeredAddress,
      street: street ? [street] : [],
      city,
      state,
      postalCode,
      countryCode,
      company_registration_number: get("company_registration_number"),
      company_website: get("company_website"),
      contact_name: get("contact_name"),
      job_title: get("job_title"),
      phone: get("phone"),
      email: get("email"),
      accounts_contact_name: get("accounts_contact_name"),
      accounts_email: get("accounts_email"),
      accounts_phone: get("accounts_phone"),
      purchase_order_required: get("purchase_order_required"),
      preferred_invoice_email: get("preferred_invoice_email"),
      service_type: get("staff_type"),
      sectors_required: get("sectors_required"),
      expected_monthly_spend: get("expected_monthly_spend"),
      preferred_payment_terms: get("preferred_payment_terms"),
    };

    // Clear previous highlights, then validate field by field.
    form
      .querySelectorAll(".field-error")
      .forEach((el) => el.classList.remove("field-error"));
    form.querySelectorAll(".field-error-msg").forEach((el) => el.remove());

    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const required: [string, string][] = [
      ["company_registered_name", "Company name"],
      ["contact_name", "Contact name"],
      ["phone", "Phone"],
      ["email", "Email"],
    ];
    const errors: { name: string; message: string }[] = [];
    for (const [name, label] of required) {
      if (!get(name)) errors.push({ name, message: `${label} is required` });
    }
    if (!registeredAddress) {
      errors.push({ name: "street", message: "Registered address is required" });
    }
    for (const name of ["email", "accounts_email", "preferred_invoice_email"]) {
      const v = get(name);
      if (v && !emailRe.test(v) && !errors.some((x) => x.name === name)) {
        errors.push({ name, message: "Please enter a valid email address" });
      }
    }

    if (errors.length) {
      const fields = errors.map(
        (er) => form.elements.namedItem(er.name) as HTMLElement | null
      );
      fields.forEach((el, i) => {
        if (!el) return;
        el.classList.add("field-error");
        const msg = document.createElement("span");
        msg.className = "field-error-msg";
        msg.setAttribute("role", "alert");
        msg.textContent = errors[i].message;
        el.insertAdjacentElement("afterend", msg);
        el.addEventListener(
          "input",
          () => {
            el.classList.remove("field-error");
            msg.remove();
          },
          { once: true }
        );
      });
      const first = fields.find(Boolean);
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => (first as HTMLInputElement | null)?.focus({ preventScroll: true }), 400);
      toast.warning(errors[0].message, {
        description:
          errors.length > 1
            ? `${errors.length - 1} more field(s) need attention.`
            : undefined,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        "https://api.callpilot.pro/api/v1/core/live/credit-application",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        let detail = "";
        try {
          const body = await res.json();
          detail = body?.message || body?.error || "";
        } catch {}
        if (res.status >= 400 && res.status < 500) {
          toast.warning("Please check your details", {
            description:
              detail || "Some information couldn't be accepted. Please review the form and try again.",
          });
        } else {
          toast.error("Server error", {
            description: "We couldn't process your application right now. Please try again shortly.",
          });
        }
        return;
      }
      form.reset();
      setCompanyQuery("");
      setSelectedCompany(null);
      toast.success("Application received", {
        description:
          "Thank you. Our team will review your details and contact you shortly.",
        duration: 8000,
      });
    } catch {
      toast.error("Submission failed", {
        description: "Network problem. Please check your connection and try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#ffffff]">
      <FloatingElements />
      <Navbar />

      <main className="pt-[140px] pb-20">
        <section className="credit-account-page">
          <div className="credit-form-container">
            <h1>Open Credit Account</h1>
            <p className="intro-text">
              Complete the form below and our team will review your application.
            </p>

            <form id="creditAccountForm" ref={formRef} onSubmit={handleSubmit} noValidate>
              {/* STEP 1 */}
              <div className="form-card">
                <h2>Step 1 — Registered Office Address</h2>
                <div className="company-search">
                  <input
                    type="text"
                    name="company_registered_name"
                    placeholder="Company Registered Name * (start typing to search)"
                    required
                    autoComplete="off"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={listOpen && matches.length > 0}
                    aria-controls="company-matches"
                    aria-activedescendant={
                      activeIndex >= 0 ? `company-match-${activeIndex}` : undefined
                    }
                    value={companyQuery}
                    onChange={(e) => {
                      setCompanyQuery(e.target.value);
                      setSelectedCompany(null);
                    }}
                    onKeyDown={onCompanyKeyDown}
                    onFocus={() => matches.length && setListOpen(true)}
                    onBlur={() => window.setTimeout(() => setListOpen(false), 150)}
                  />
                  {searching && <span className="company-searching">Searching…</span>}
                  {listOpen && matches.length > 0 && (
                    <ul id="company-matches" role="listbox" className="company-matches">
                      {matches.map((c, i) => (
                        <li
                          key={c.number}
                          id={`company-match-${i}`}
                          role="option"
                          aria-selected={i === activeIndex}
                          className={i === activeIndex ? "active" : undefined}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            pickCompany(c);
                          }}
                          onMouseEnter={() => setActiveIndex(i)}
                        >
                          <span className="match-name">{c.name}</span>
                          <span className="match-meta">
                            {c.number}
                            {c.status && (
                              <span
                                className={`match-status ${c.status === "active" ? "ok" : "warn"}`}
                              >
                                {c.status}
                              </span>
                            )}
                          </span>
                          <span className="match-address">{c.address}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {selectedCompany && (
                  <p className="company-picked">
                    ✓ Company number {selectedCompany.number} and registered address filled in
                    from Companies House.
                    {selectedCompany.status && selectedCompany.status !== "active" && (
                      <strong> Status: {selectedCompany.status}.</strong>
                    )}
                  </p>
                )}
                <input
                  type="text"
                  name="street"
                  placeholder="Street Address *"
                />
                <input type="text" name="city" placeholder="City" />
                <input type="text" name="state" placeholder="County / State" />
                <input type="text" name="postalCode" placeholder="Postcode" />
                <input
                  type="text"
                  name="countryCode"
                  placeholder="Country Code (e.g. GB)"
                  defaultValue="GB"
                  maxLength={2}
                />
                <input
                  type="text"
                  name="company_registration_number"
                  placeholder="Company Registration Number"
                />
                <input
                  type="url"
                  name="company_website"
                  placeholder="Company Website (https://...)"
                />
              </div>

              {/* STEP 2 */}
              <div className="form-card">
                <h2>Step 2 — Main Contact</h2>
                <input
                  type="text"
                  name="contact_name"
                  placeholder="Contact Name *"
                  required
                />
                <input type="text" name="job_title" placeholder="Job Title" />
                <input type="tel" name="phone" placeholder="Phone *" required />
                <input
                  type="email"
                  name="email"
                  placeholder="Email *"
                  required
                />
              </div>

              {/* STEP 3 */}
              <div className="form-card">
                <h2>Step 3 — Accounts Details</h2>
                <input
                  type="text"
                  name="accounts_contact_name"
                  placeholder="Accounts Contact Name"
                />
                <input
                  type="email"
                  name="accounts_email"
                  placeholder="Accounts Email"
                />
                <input
                  type="tel"
                  name="accounts_phone"
                  placeholder="Accounts Phone"
                />
                <label htmlFor="purchase_order_required" className="field-label">
                  Purchase Order Required?
                </label>
                <select id="purchase_order_required" name="purchase_order_required">
                  <option value="">Select…</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
                <input
                  type="email"
                  name="preferred_invoice_email"
                  placeholder="Preferred Invoice Email"
                />
              </div>

              {/* STEP 4 */}
              <div className="form-card">
                <h2>Step 4 — Additional Information</h2>
                <label htmlFor="staff_type" className="field-label">
                  Service Type
                </label>
                <select id="staff_type" name="staff_type">
                  <option value="">Select…</option>
                  <option value="Temporary Staff">Temporary Staff</option>
                  <option value="Contract Staff">Contract Staff</option>
                  <option value="Permanent Staff">Permanent Staff</option>
                </select>
                <label htmlFor="sectors_required" className="field-label">
                  Sectors Required
                </label>
                <select id="sectors_required" name="sectors_required" defaultValue="">
                  <option value="">Select…</option>
                  {SECTORS.map((sector) => (
                    <option key={sector} value={sector}>
                      {sector}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  name="expected_monthly_spend"
                  placeholder="Expected Monthly Spend"
                />
                <label htmlFor="preferred_payment_terms" className="field-label">
                  Preferred Payment Terms
                </label>
                <select id="preferred_payment_terms" name="preferred_payment_terms" defaultValue="">
                  <option value="">Select…</option>
                  <option value="Days From Invoice Date">Days From Invoice Date</option>
                  <option value="Days From End Of Invoice Month">Days From End Of Invoice Month</option>
                  <option value="Day Of The Current Month">Day Of The Current Month</option>
                  <option value="Day Of The Following Month">Day Of The Following Month</option>
                </select>
              </div>

              {/* BUTTON */}
              <button
                type="submit"
                className="submit-button"
                disabled={submitting}
              >
                {submitting ? "Submitting..." : "Submit Credit Application"}
              </button>

            </form>
          </div>
        </section>
      </main>

      <Footer />

      <style jsx>{`
        /* PAGE */
        .credit-account-page {
          background: #ffffff;
          padding: 60px 20px;
          font-family: Arial, sans-serif;
        }

        /* CONTAINER */
        .credit-form-container {
          max-width: 760px;
          margin: 0 auto;
        }

        /* HEADINGS */
        .credit-form-container h1 {
          font-size: 42px;
          color: #111111;
          margin-bottom: 15px;
          text-align: center;
        }

        .intro-text {
          text-align: center;
          color: #555555;
          margin-bottom: 32px;
          font-size: 18px;
        }

        /* FORM */
        #creditAccountForm {
          display: flex;
          flex-direction: column;
          gap: 25px;
        }

        /* CARDS */
        .form-card {
          background: #ffffff;
          border: 1px solid #d4d4d4;
          border-radius: 18px;
          padding: 30px;
          box-shadow: 0 4px 18px rgba(0, 0, 0, 0.04);
        }

        .form-card h2 {
          margin-bottom: 20px;
          color: #111111;
          font-size: 22px;
        }

        /* INPUTS */
        .form-card input,
        .form-card select {
          width: 100%;
          padding: 16px;
          margin-bottom: 15px;
          border-radius: 12px;
          border: 1px solid #d4d4d4;
          font-size: 16px;
          color: #111111;
          background: #ffffff;
          box-sizing: border-box;
        }

        .form-card input:focus,
        .form-card select:focus {
          outline: none;
          border-color: #1c1c1c;
        }

        .form-card input.field-error,
        .form-card select.field-error {
          border-color: #e5484d;
          background: #fff5f5;
          box-shadow: 0 0 0 3px rgba(229, 72, 77, 0.2);
          animation: field-shake 0.35s;
        }

        :global(.field-error-msg) {
          display: block;
          margin: -6px 0 10px;
          color: #e5484d;
          font-size: 13px;
          font-weight: 600;
        }

        @keyframes field-shake {
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }

        /* COMPANY SEARCH */
        .company-search {
          position: relative;
        }

        .company-searching {
          position: absolute;
          right: 16px;
          top: 17px;
          font-size: 13px;
          color: #777777;
        }

        .company-matches {
          position: absolute;
          z-index: 20;
          top: calc(100% - 12px);
          left: 0;
          right: 0;
          max-height: 340px;
          overflow-y: auto;
          margin: 0;
          padding: 6px;
          list-style: none;
          background: #ffffff;
          border: 1px solid #d4d4d4;
          border-radius: 12px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12);
        }

        .company-matches li {
          display: grid;
          gap: 2px;
          padding: 10px 12px;
          border-radius: 8px;
          cursor: pointer;
        }

        .company-matches li.active {
          background: #f2f2f2;
        }

        .match-name {
          font-weight: 700;
          color: #111111;
        }

        .match-meta {
          display: flex;
          gap: 8px;
          align-items: center;
          font-size: 13px;
          color: #555555;
        }

        .match-status {
          padding: 1px 8px;
          border-radius: 999px;
          font-size: 12px;
          text-transform: capitalize;
        }

        .match-status.ok {
          background: #e8f6ee;
          color: #16794a;
        }

        .match-status.warn {
          background: #fdf0e1;
          color: #9a5b0f;
        }

        .match-address {
          font-size: 13px;
          color: #777777;
        }

        .company-picked {
          margin: -6px 0 15px;
          font-size: 14px;
          color: #16794a;
        }

        .field-label {
          display: block;
          margin-bottom: 6px;
          color: #111111;
          font-size: 14px;
          font-weight: 600;
        }

        /* PLACEHOLDER */
        .form-card input::placeholder {
          color: #777777;
        }

        /* BUTTON */
        .submit-button {
          background: #1c1c1c;
          border: 1px solid #1c1c1c;
          color: #ffffff;
          padding: 18px;
          border-radius: 16px;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          transition: 0.3s ease;
        }

        .submit-button:hover {
          background: #3a3a3a;
        }

        /* MOBILE */
        @media (max-width: 768px) {
          .credit-form-container h1 {
            font-size: 32px;
          }

          .form-card {
            padding: 22px;
          }
        }
      `}</style>
    </div>
  );
}
