"use client";

import { Star } from "lucide-react";

interface HalfRatingProps {
  value: number;
  onChange?: (next: number) => void;
  size?: number;
  label?: string;
}

export function HalfRating({ value, onChange, size = 20, label = "meia coruja / meia estrela" }: HalfRatingProps) {
  const stars = [1, 2, 3, 4, 5];

  return (
    <div className="inline-flex items-center gap-1.5" title={label}>
      {stars.map((star) => {
        const full = value >= star;
        const half = !full && value >= star - 0.5;
        return (
          <div key={star} className="relative inline-flex cursor-pointer" style={{ width: size, height: size }}>
            <Star size={size} className="text-slate-200" />
            {(full || half) && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: full ? "100%" : "50%" }}
              >
                <Star size={size} className="fill-amber-400 text-amber-400" />
              </div>
            )}
            {onChange && (
              <>
                <button
                  type="button"
                  aria-label={`${star - 0.5} estrelas`}
                  onClick={() => onChange(star - 0.5)}
                  className="absolute inset-y-0 left-0 w-1/2"
                />
                <button
                  type="button"
                  aria-label={`${star} estrelas`}
                  onClick={() => onChange(star)}
                  className="absolute inset-y-0 right-0 w-1/2"
                />
              </>
            )}
          </div>
        );
      })}
      <span className="ml-1 text-xs font-bold text-[#2E6F73]">{value ? value.toFixed(1) : "0.0"}</span>
    </div>
  );
}
