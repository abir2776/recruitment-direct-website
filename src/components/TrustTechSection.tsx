"use client";

import React from "react";

const logos = [
  { src: "/images/cirrus-logo.png", alt: "Cirrus Consortium" },
  { src: "/assets/compliance/rec-member.png", alt: "REC Corporate Member" },
  { src: "/assets/compliance/cqs-iso9001.png", alt: "ISO 9001" },
];

export default function TrustTechSection() {
  return (
    <section className="trusted-tech-section">
      <style jsx>{`
        .trusted-tech-section {
          background: linear-gradient(180deg, #020202 0%, #080808 60%, #161616 100%);
          padding: 120px 20px;
          overflow: hidden;
          text-align: center;
        }

        .trusted-tech-inner {
          max-width: 1280px;
          margin: 0 auto;
        }

        .trusted-tech-title {
          margin: 0;
          color: #FFFFFF !important;
          font-size: clamp(32px, 3vw, 48px);
          line-height: 1.1;
          font-weight: 650;
          letter-spacing: -0.03em;
        }

        .trusted-tech-title span {
          color: #222222 !important;
        }

        .trusted-tech-subtitle {
          max-width: 650px;
          margin: 20px auto 45px;
          color: #dadada !important;
          font-size: 20px;
          line-height: 1.5;
          opacity: 0.85;
        }

        .logo-slider {
          width: 100%;
          overflow: hidden;
          position: relative;
          padding: 26px 0;
          border-top: 1px solid rgba(34, 34, 34, 0.16);
          border-bottom: 1px solid rgba(34, 34, 34, 0.16);
        }

        .logo-track {
          display: flex;
          align-items: center;
          gap: 42px;
          width: max-content;
          animation: moveLogos 22s linear infinite;
        }

        .logo-track img {
          height: 34px;
          width: auto;
          max-width: 140px;
          object-fit: contain;
          flex-shrink: 0;
          opacity: 0.95;
          transition: transform 0.3s ease, filter 0.3s ease;
        }

        .logo-track img:hover {
          transform: scale(1.1);
          filter: brightness(1.2);
        }

        @keyframes moveLogos {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }

        @media (max-width: 768px) {
          .trusted-tech-section {
            padding: 60px 18px;
          }

          .trusted-tech-title {
            font-size: 34px;
          }

          .trusted-tech-subtitle {
            font-size: 17px;
            margin-bottom: 38px;
          }

          .logo-track {
            gap: 34px;
            animation-duration: 18s;
          }

          .logo-track img {
            height: 28px;
            max-width: 110px;
          }
        }

      `}</style>

      <div className="trusted-tech-inner">
        <h2 className="trusted-tech-title">
          TRUSTED CLIENTS &<br />
          <span>TECHNOLOGY</span>
        </h2>

        <p className="trusted-tech-subtitle">
          Delivering compliant, scalable and intelligent recruitment solutions.
        </p>

        <div className="logo-slider">
          <div className="logo-track">
            {/* Double the logos for infinite scroll effect */}
            {[...logos, ...logos].map((logo, idx) => (
              <img key={idx} src={logo.src} alt={logo.alt} loading="lazy" decoding="async" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

