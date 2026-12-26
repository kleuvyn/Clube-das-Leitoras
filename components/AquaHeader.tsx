"use client";

import React from "react";

interface AquaHeaderProps {
  eyebrow: string;
  badge?: string;
  title: string;
  highlight: string;
  description: string;
  meta?: React.ReactNode;
  headingColor?: string;
}

export function AquaHeader({
  eyebrow,
  badge,
  title,
  highlight,
  description,
  meta,
  headingColor,
}: AquaHeaderProps) {
  const titleColor = headingColor ?? "#C88196";

  return (
    <header className="w-full px-5 md:px-10 lg:px-14 pt-6 pb-12 md:pt-8 md:pb-14 mb-10 relative z-10 bg-[#86C7C6] overflow-hidden">
      {/* Formas Neo-Memphis suaves remetendo a sol e praia */}
      <div className="pointer-events-none absolute -top-12 right-10 w-44 h-44 rounded-full bg-[#D5EFED]/70" />
      <div className="pointer-events-none absolute bottom-10 left-8 w-16 h-6 rounded-full bg-white/35 hidden md:block" />
      <svg
        className="pointer-events-none absolute bottom-0 left-0 w-full h-8 md:h-11"
        viewBox="0 0 1440 60"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,26 C240,62 480,0 720,30 C960,60 1200,4 1440,34 L1440,60 L0,60 Z"
          fill="#F2FAF9"
        />
      </svg>

      <div className="relative z-10 space-y-5">
        <div
          className="flex flex-wrap items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.28em] text-[#122D34]/80 border-b border-[#122D34]/15 pb-3"
          style={{ color: titleColor }}
        >
          <span>{eyebrow}</span>
          {badge && (
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 text-[#122D34]" style={{ color: titleColor }}>
              {badge}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-4">
          <div className="lg:col-span-8">
            <h1
              className="text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-[-0.04em] leading-[0.92] text-[#122D34]"
              style={{ color: titleColor }}
            >
              {title} <span className="text-white">{highlight}</span>
            </h1>
          </div>
          <div className="lg:col-span-4">
            <div className="bg-white rounded-2xl p-4 text-xs md:text-sm font-medium text-[#122D34]/85 shadow-sm border border-[#122D34]/10 space-y-2">
              <p>{description}</p>
              {meta && (
                <div
                  className="pt-2 border-t border-[#122D34]/10 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]"
                  style={{ color: titleColor }}
                >
                  {meta}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
