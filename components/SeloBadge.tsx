"use client";

import React from "react";
import { Waves, Compass, Sparkles, Crown, Sun } from "lucide-react";

export function ConchinhaIcon({ size = 15, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 20c4.5 0 8-2.5 9-6.5C22 9.5 17.5 4 12 4S2 9.5 3 13.5C4 17.5 7.5 20 12 20Z" />
      <path d="M12 4v16" />
      <path d="M7.5 5.5 10.5 19" />
      <path d="M16.5 5.5 13.5 19" />
    </svg>
  );
}

const SELO_CONFIG: Record<
  string,
  {
    bg: string;
    ring: string;
    text: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
    roman: string;
  }
> = {
  "pe-na-areia": {
    bg: "#F7F1E6",
    ring: "#8C7A66",
    text: "#4A3F35",
    Icon: Sun,
    roman: "I",
  },
  "onda-leitora": {
    bg: "#D5EFED",
    ring: "#2E6F73",
    text: "#122D34",
    Icon: Waves,
    roman: "II",
  },
  "mergulho-literario": {
    bg: "#86C7C6",
    ring: "#122D34",
    text: "#122D34",
    Icon: Compass,
    roman: "III",
  },
  "perola-do-clube": {
    bg: "#2E6F73",
    ring: "#D5EFED",
    text: "#FFFFFF",
    Icon: Sparkles,
    roman: "IV",
  },
  "sereia-da-leitura": {
    bg: "#122D34",
    ring: "#86C7C6",
    text: "#FFFFFF",
    Icon: Crown,
    roman: "V",
  },
};

export function SeloBadge({
  codigo,
  nome,
  size = "md",
}: {
  codigo?: string;
  nome: string;
  size?: "sm" | "md" | "lg";
}) {
  const cfg = SELO_CONFIG[codigo || "pe-na-areia"] || SELO_CONFIG["pe-na-areia"];
  const Icon = cfg.Icon;

  if (size === "sm") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] border"
        style={{
          backgroundColor: cfg.bg,
          borderColor: cfg.ring,
          color: cfg.text,
        }}
      >
        <Icon size={11} />
        {nome}
      </span>
    );
  }

  const dim = size === "lg" ? "w-20 h-20" : "w-14 h-14";
  const iconSize = size === "lg" ? 24 : 18;

  return (
    <div
      className={`${dim} relative rounded-full flex flex-col items-center justify-center shrink-0 shadow-sm select-none`}
      style={{
        backgroundColor: cfg.bg,
        color: cfg.text,
        border: `2px solid ${cfg.ring}`,
      }}
      title={nome}
    >
      {/* Anel interno pontilhado estilo carimbo/selo oficial */}
      <span
        aria-hidden="true"
        className="absolute inset-1 rounded-full border border-dashed pointer-events-none"
        style={{ borderColor: cfg.ring, opacity: 0.7 }}
      />
      <Icon size={iconSize} className="relative z-10" />
      <span className="relative z-10 text-[8px] font-black uppercase tracking-[0.2em] mt-0.5">
        {cfg.roman}
      </span>
    </div>
  );
}
