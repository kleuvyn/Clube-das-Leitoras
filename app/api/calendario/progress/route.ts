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
    const yearParam = Number(searchParams.get("year"));
    const targetYear = Number.isFinite(yearParam) && yearParam >= 1900 ? yearParam : new Date().getUTCFullYear();

    const logs = bookName
      ? await executeCalendarioQuery(
          `SELECT * FROM reading_progress_logs WHERE LOWER(user_email) = LOWER($1) AND LOWER(book_name) = LOWER($2) ORDER BY created_at DESC LIMIT 200`,
          [email, bookName]
        )
      : await executeCalendarioQuery(
          `SELECT * FROM reading_progress_logs WHERE LOWER(user_email) = LOWER($1) ORDER BY created_at DESC LIMIT 200`,
          [email]
        );

    const paginometroRows = await executeCalendarioQuery(
      `SELECT
         COALESCE(SUM(COALESCE(total_pages, 0)), 0) AS total_pages_logged,
         COUNT(*) AS total_books_read,
         COALESCE(SUM(CASE WHEN year = $2 OR (end_date IS NOT NULL AND SUBSTR(end_date, 1, 4) = $3) THEN COALESCE(total_pages, 0) ELSE 0 END), 0) AS yearly_pages_logged,
         COALESCE(SUM(CASE WHEN year = $2 OR (end_date IS NOT NULL AND SUBSTR(end_date, 1, 4) = $3) THEN 1 ELSE 0 END), 0) AS yearly_books_read
       FROM reading_data
       WHERE LOWER(email) = LOWER($1)
         AND (
           LOWER(COALESCE(status, '')) IN ('lido', 'lidos', 'read', 'finished', 'concluido', 'concluído', 'finalizado', 'completed')
           OR (end_date IS NOT NULL AND TRIM(end_date) != '')
         )`,
      [email, targetYear, String(targetYear)]
    );

    const settingsRows = await executeCalendarioQuery(
      `SELECT literary_goal, monthly_goal, app_theme, avatar_frame FROM calendario_user_settings WHERE LOWER(email) = LOWER($1)`,
      [email]
    );

    return NextResponse.json({
      logs,
      totalPagesLogged: Number(paginometroRows?.[0]?.total_pages_logged || 0),
      totalBooksRead: Number(paginometroRows?.[0]?.total_books_read || 0),
      yearlyPagesLogged: Number(paginometroRows?.[0]?.yearly_pages_logged || 0),
      yearlyBooksRead: Number(paginometroRows?.[0]?.yearly_books_read || 0),
      year: targetYear,
      settings: settingsRows?.[0] || { literary_goal: 12, monthly_goal: 2, app_theme: "papel", avatar_frame: "none" },
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao carregar progresso" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const body = await request.json().catch(() => null);

    if (body?.action === "SET_PREFERENCES") {
      await executeCalendarioQuery(
        `INSERT INTO calendario_user_settings (email, monthly_goal, app_theme, avatar_frame, updated_at)
         VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
         ON CONFLICT(email) DO UPDATE SET
           monthly_goal = COALESCE(excluded.monthly_goal, calendario_user_settings.monthly_goal),
           app_theme = COALESCE(excluded.app_theme, calendario_user_settings.app_theme),
           avatar_frame = COALESCE(excluded.avatar_frame, calendario_user_settings.avatar_frame),
           updated_at = CURRENT_TIMESTAMP`,
        [
          email,
          body.monthlyGoal ? Number(body.monthlyGoal) : 2,
          body.appTheme || "papel",
          body.avatarFrame || "none",
        ]
      );
      return NextResponse.json({ success: true });
    }

    const bookName = String(body?.bookName || "").trim();
    if (!bookName) {
      return NextResponse.json({ error: "Livro é obrigatório" }, { status: 400 });
    }

    const existing = await executeCalendarioQuery(
      `SELECT id, total_pages, current_page, total_chapters FROM reading_data WHERE LOWER(email) = LOWER($1) AND LOWER(book_name) = LOWER($2) LIMIT 1`,
      [email, bookName]
    );

    const prevPage = Number(existing?.[0]?.current_page || 0);
    const totalPages = Number(body?.totalPages || existing?.[0]?.total_pages || 0);
    const totalChapters = Number(body?.totalChapters || existing?.[0]?.total_chapters || 0);

    let currentPage = Number(body?.currentPage ?? prevPage);
    let percent = Number(body?.percent ?? 0);
    let chapter = Number(body?.chapter ?? 0);

    if (body?.mode === "percent" && totalPages > 0) {
      currentPage = Math.round((percent / 100) * totalPages);
    } else if (body?.mode === "chapter" && totalChapters > 0) {
      percent = Math.min(100, Math.round((chapter / totalChapters) * 1000) / 10);
      if (totalPages > 0) currentPage = Math.round((percent / 100) * totalPages);
    } else if (totalPages > 0) {
      percent = Math.min(100, Math.round((currentPage / totalPages) * 1000) / 10);
    }

    const pagesRead = Math.max(0, currentPage - prevPage);
    const rawDate = typeof body?.date === "string" ? body.date.trim() : "";
    const logCreatedAt = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? `${rawDate}T12:00:00.000Z`
      : new Date().toISOString();

    await executeCalendarioQuery(
      `INSERT INTO reading_progress_logs (user_email, book_name, pages_read, current_page, percent, chapter, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [email, bookName, pagesRead, currentPage, percent, chapter, body?.note || null, logCreatedAt]
    );

    if (existing.length > 0) {
      const finished = percent >= 100;
      const now = new Date();
      await executeCalendarioQuery(
        `UPDATE reading_data
         SET current_page = $1,
             current_chapter = $2,
             total_chapters = CASE WHEN $3 > 0 THEN $3 ELSE total_chapters END,
             total_pages = CASE WHEN $4 > 0 THEN $4 ELSE total_pages END,
             progress_percent = $5,
             status = CASE WHEN $6 = 1 THEN 'lido' ELSE COALESCE(status, 'lendo') END,
             end_date = CASE WHEN $6 = 1 AND end_date IS NULL THEN $7 ELSE end_date END
         WHERE id = $8`,
        [currentPage, chapter, totalChapters, totalPages, percent, finished ? 1 : 0, now.toISOString(), existing[0].id]
      );
    }

    return NextResponse.json({
      success: true,
      currentPage,
      percent,
      chapter,
      pagesRead,
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao registrar progresso:", error);
    return NextResponse.json({ error: "Erro ao registrar progresso" }, { status: 500 });
  }
}
