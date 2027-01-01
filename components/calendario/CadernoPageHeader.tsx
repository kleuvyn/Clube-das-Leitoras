import { Waves } from "lucide-react";

interface CadernoPageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  rightContent?: React.ReactNode;
}

export function CadernoPageHeader({ eyebrow, title, description, rightContent }: CadernoPageHeaderProps) {
  return (
    <header className="mx-auto max-w-5xl px-3 pt-3 sm:px-4 md:px-8 md:pt-4 mb-4">
      <div className="papel-amassado-cover rounded-[1.5rem] px-4 py-4 sm:px-7 sm:py-5 md:rounded-[2rem] md:px-8 md:py-6">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="mb-1.5 flex items-center gap-2 text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73] sm:text-[10px]">
              <Waves size={13} className="text-[#86C7C6]" />
              <span>{eyebrow}</span>
            </p>
            <h1 className="!m-0 font-alice text-2xl font-bold italic leading-tight !text-[#C88196] sm:text-3xl md:text-4xl">
              {title}
            </h1>
            <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-[#122D34]/75 sm:text-sm">
              {description}
            </p>
          </div>
          {rightContent || (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2E6F73]/20 bg-white/80 px-3.5 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#2E6F73] shadow-xs">
              <Waves size={12} className="text-[#86C7C6]" />
              Clube das Leitoras
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
