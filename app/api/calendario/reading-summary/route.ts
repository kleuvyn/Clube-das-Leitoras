import { NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";
import { getReadingSummary } from "@/lib/calendario-reading-summary";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    const { searchParams } = new URL(request.url);
    const yearParam = searchParams.get("year");
    const year = yearParam ? Number(yearParam) : new Date().getFullYear();

    if (Number.isNaN(year)) {
      return NextResponse.json({ error: "Ano inválido" }, { status: 400 });
    }

    const summary = await getReadingSummary(member.email, year);
    return NextResponse.json(summary, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao buscar resumo de leitura" }, { status: 500 });
  }
}
