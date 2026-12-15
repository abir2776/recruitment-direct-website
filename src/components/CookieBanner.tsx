"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { ga4MeasurementId, readCookieConsent, saveCookieConsent, startEmployerAnalytics, trackEmployerContact, type CookieConsent } from "@/lib/employer-analytics";

export default function CookieBanner() {
  const pathname = usePathname();
  const privateReference = pathname === "/references" || pathname === "/reference-check";
  const [consent, setConsent] = useState<CookieConsent | null | undefined>(undefined);

  useEffect(() => {
    setConsent(readCookieConsent());
  }, []);

  useEffect(() => {
    if (privateReference || consent !== "accepted") return;
    startEmployerAnalytics();

    function trackContactClick(event: MouseEvent) {
      if (event.defaultPrevented || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      const phone = href.replace(/[\s()-]/g, "");
      const channel = link.dataset.employerContact
        ?? (/^tel:(?:0|\+44)(?:1324613198|7590882626)$/.test(phone) ? "phone" : undefined)
        ?? (/^https:\/\/wa\.me\/447590882626(?:[/?#]|$)/.test(href) ? "whatsapp" : undefined)
        ?? (/^mailto:sales@rd1\.co\.uk(?:\?|$)/i.test(href) ? "email" : undefined);
      if (channel === "phone" || channel === "whatsapp" || channel === "web" || channel === "email") {
        trackEmployerContact(channel);
      }
    }

    document.addEventListener("click", trackContactClick, true);
    return () => document.removeEventListener("click", trackContactClick, true);
  }, [consent, privateReference]);

  function chooseConsent(status: CookieConsent) {
    saveCookieConsent(status);
    setConsent(readCookieConsent() ?? "rejected");
  }

  if (privateReference) return null;

  if (consent === "accepted") {
    return (
      <>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`}
          strategy="afterInteractive"
        />
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-PWQ7VMJC');`,
          }}
        />
      </>
    );
  }

  if (consent !== null) return null;

  return (
    <div id="rd1-cookie-banner" className="rd1-cookie-banner">
      <div className="rd1-cookie-content">
        <h3>We Use Cookies</h3>
        <p>
          Recruitment Direct UK Ltd uses cookies to keep this website working properly,
          improve your browsing experience, analyse website traffic, and support our
          recruitment and marketing services.
        </p>
        <div className="rd1-cookie-buttons">
          <button onClick={() => chooseConsent("accepted")}>Accept All</button>
          <button onClick={() => chooseConsent("rejected")} className="secondary">Reject Non-Essential</button>
          <Link href="/cookie-policy" className="link">Cookie Policy</Link>
        </div>
      </div>

      <style jsx>{`
        .rd1-cookie-banner {
          position: fixed;
          bottom: 20px;
          left: 20px;
          right: 20px;
          max-width: 920px;
          margin: 0 auto;
          background: #ffffff;
          color: #292929;
          border: 1px solid #dedede;
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.18);
          border-radius: 10px;
          z-index: 99999;
          padding: 20px;
          font-family: Arial, sans-serif;
        }

        .rd1-cookie-content h3 {
          margin: 0 0 8px;
          font-size: 20px;
          color: #333333;
          font-weight: bold;
        }

        .rd1-cookie-content p {
          margin: 0 0 16px;
          font-size: 14px;
          line-height: 1.5;
          color: #292929;
        }

        .rd1-cookie-buttons {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          align-items: center;
        }

        .rd1-cookie-buttons button {
          background: #333333;
          color: #ffffff;
          border: none;
          padding: 10px 18px;
          border-radius: 6px;
          cursor: pointer;
          font-weight: 600;
          font-size: 14px;
          transition: background 0.2s ease;
        }

        .rd1-cookie-buttons button:hover {
          background: #262626;
        }

        .rd1-cookie-buttons button.secondary {
          background: #f2f2f2;
          color: #333333;
        }

        .rd1-cookie-buttons button.secondary:hover {
          background: #e8e8e8;
        }

        .rd1-cookie-buttons :global(.link) {
          color: #333333;
          text-decoration: underline;
          font-size: 14px;
          font-weight: 600;
        }

        @media (max-width: 600px) {
          .rd1-cookie-banner {
            left: 10px;
            right: 10px;
            bottom: 10px;
          }

          .rd1-cookie-buttons {
            flex-direction: column;
            align-items: stretch;
          }

          .rd1-cookie-buttons button,
          .rd1-cookie-buttons :global(.link) {
            width: 100%;
            text-align: center;
            box-sizing: border-box;
          }
        }
      `}</style>
    </div>
  );
}
