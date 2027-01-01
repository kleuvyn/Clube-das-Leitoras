import { NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireMember(request);
    const body = await request.json().catch(() => null);
    const text = String(body?.text || "").trim();
    const sourceLang = String(body?.from || "en");
    const targetLang = String(body?.to || "pt");

    if (!text) {
      return NextResponse.json({ error: "Texto vazio" }, { status: 400 });
    }

    const clipped = text.slice(0, 490);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clipped)}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;

    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json({ translatedText: clipped, fallback: true });
    }
    const data = await res.json().catch(() => null);
    const translatedText = data?.responseData?.translatedText || clipped;

    return NextResponse.json({ translatedText });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao traduzir trecho" }, { status: 500 });
  }
}
