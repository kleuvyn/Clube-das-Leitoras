import { NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";
import { executeCalendarioQuery } from "@/lib/calendario-db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const { searchParams } = new URL(request.url);
    const bookName = searchParams.get("bookName")?.trim();

    const rows = bookName
      ? await executeCalendarioQuery(
          `SELECT * FROM reading_highlights WHERE LOWER(user_email) = LOWER($1) AND LOWER(book_name) = LOWER($2) ORDER BY created_at DESC`,
          [email, bookName]
        )
      : await executeCalendarioQuery(
          `SELECT * FROM reading_highlights WHERE LOWER(user_email) = LOWER($1) ORDER BY created_at DESC LIMIT 100`,
          [email]
        );

    return NextResponse.json({ highlights: rows });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao carregar destaques" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const body = await request.json().catch(() => null);

    if (!body?.bookName || !body?.quoteText) {
      return NextResponse.json({ error: "Livro e trecho são obrigatórios" }, { status: 400 });
    }

    await executeCalendarioQuery(
      `INSERT INTO reading_highlights (user_email, book_name, reading_id, quote_text, note_text, page_number, percent, color, translated_text)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        email,
        String(body.bookName).trim(),
        body.readingId ? Number(body.readingId) : null,
        String(body.quoteText).trim(),
        body.noteText ? String(body.noteText).trim() : null,
        body.pageNumber !== undefined && body.pageNumber !== null ? Number(body.pageNumber) : null,
        body.percent !== undefined && body.percent !== null ? Number(body.percent) : null,
        String(body.color || "aqua"),
        body.translatedText ? String(body.translatedText).trim() : null,
      ]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao salvar destaque" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));

    if (!id) return NextResponse.json({ error: "ID obrigatório" }, { status: 400 });

    await executeCalendarioQuery(
      `DELETE FROM reading_highlights WHERE id = $1 AND LOWER(user_email) = LOWER($2)`,
      [id, email]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao remover destaque" }, { status: 500 });
  }
}
