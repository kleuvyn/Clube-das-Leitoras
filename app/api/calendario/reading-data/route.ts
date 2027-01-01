import { NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";
import { executeCalendarioQuery } from "@/lib/calendario-db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();

    const { searchParams } = new URL(request.url);
    const year = Number(searchParams.get("year")) || new Date().getFullYear();
    const isRetrospective = searchParams.get("isRetrospective") === "true";
    const includeAllYears = searchParams.get("includeAllYears") === "true";
    const monthParam = Number(searchParams.get("month"));
    const hasMonth = Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 12;

    let monthStart = "";
    let monthEnd = "";
    if (hasMonth) {
      const start = new Date(year, monthParam - 1, 1);
      const end = new Date(year, monthParam, 0);
      monthStart = start.toISOString().split("T")[0];
      monthEnd = end.toISOString().split("T")[0];
    }

    const dateRangeCondition = hasMonth
      ? `AND (
          LOWER(TRIM(COALESCE(rd.status, ''))) IN ('lendo', 'reading', 'in progress', 'in-progress', 'em andamento', 'andamento', 'currently reading', 'currently-reading', 'planejado', 'planejados', 'planned')
          OR (
            rd.start_date IS NOT NULL
            AND rd.start_date <= $2
            AND (rd.end_date IS NULL OR rd.end_date >= $3)
          )
          OR (
            rd.end_date IS NOT NULL
            AND rd.end_date BETWEEN $3 AND $2
          )
        )`
      : "";

    const yearCondition = hasMonth
      ? ""
      : isRetrospective
        ? includeAllYears
          ? ""
          : `AND rd.year = $2`
        : includeAllYears
          ? ""
          : `AND (rd.year = $2 OR LOWER(TRIM(COALESCE(rd.status, ''))) IN ('lendo', 'reading', 'in progress', 'in-progress', 'em andamento', 'andamento', 'currently reading', 'currently-reading'))`;

    const query = `
      SELECT rd.*, br.rating,
             COALESCE(NULLIF(br.cover_url, ''), NULLIF(rd.cover_url, ''), NULLIF(b.cover_url, ''), '') as cover_url,
             COALESCE(NULLIF(br.genre, ''), NULLIF(rd.genre, ''), '') as genre,
             COALESCE(NULLIF(br.review, ''), NULLIF(rd.review, ''), '') as review,
             COALESCE(br.total_pages, rd.total_pages, 0) as total_pages
      FROM reading_data rd
      LEFT JOIN colaboradoras u ON LOWER(u.email) = LOWER(rd.email)
      LEFT JOIN book_reviews br ON (u.id = br.user_id AND rd.book_name = br.title)
      LEFT JOIN books b ON (rd.book_name = b.title AND (LOWER(rd.email) = LOWER(b.user_email) OR LOWER(rd.email) = LOWER(b.email)))
      WHERE LOWER(rd.email) = LOWER($1) ${yearCondition}
      ${dateRangeCondition}
      ORDER BY rd.month ASC, rd.status DESC
    `;

    const params = hasMonth
      ? [email, monthEnd, monthStart]
      : includeAllYears
        ? [email]
        : [email, year];
    const rows = await executeCalendarioQuery(query, params);

    const userRow = await executeCalendarioQuery(
      `SELECT literary_goal, goals_by_year FROM calendario_user_settings WHERE LOWER(email) = LOWER($1)`,
      [email]
    );
    let userGoal = 12;

    if (userRow && userRow.length > 0) {
      const goalsJson = userRow[0].goals_by_year;
      const globalGoal = Number(userRow[0].literary_goal) || 12;

      if (goalsJson) {
        const goals = typeof goalsJson === "string" ? JSON.parse(goalsJson) : goalsJson;
        userGoal = Number(goals?.[year.toString()] ?? globalGoal) || globalGoal;
      } else {
        userGoal = globalGoal;
      }
    }

    const cleanRows = rows.map((b: any) => ({
      ...b,
      rating: Number(b.rating) || 0,
      total_pages: Number(b.total_pages) || 0,
      month: Number(b.month),
      status: b.status || "",
    }));

    return NextResponse.json(
      { data: cleanRows, userGoal },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error: any) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro na API GET /api/calendario/reading-data:", error);
    return NextResponse.json({ data: [], userGoal: 12 }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const userId = member.id;

    const body = await request.json();
    const {
      id,
      bookName,
      oldBookName,
      action,
      rating,
      coverUrl,
      totalPages,
      review,
      genre,
      year,
      month,
      startDate,
      endDate,
      goal,
      author,
      pages: bodyPages,
      notes,
      cover_url,
      format,
      owned,
    } = body;

    if (action === "SET_GOAL") {
      const userRes = await executeCalendarioQuery(
        `SELECT goals_by_year FROM calendario_user_settings WHERE LOWER(email) = LOWER($1)`,
        [email]
      );
      let currentGoals: Record<string, number> = {};

      if (userRes.length > 0 && userRes[0].goals_by_year) {
        currentGoals =
          typeof userRes[0].goals_by_year === "string"
            ? JSON.parse(userRes[0].goals_by_year)
            : userRes[0].goals_by_year;
      }

      const updatedGoals = { ...currentGoals, [String(year)]: Number(goal) };

      await executeCalendarioQuery(
        `INSERT INTO calendario_user_settings (email, literary_goal, goals_by_year, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT(email) DO UPDATE SET
           goals_by_year = excluded.goals_by_year,
           updated_at = CURRENT_TIMESTAMP`,
        [email, Number(goal) || 12, JSON.stringify(updatedGoals)]
      );
      return NextResponse.json({ success: true });
    }

    const numPages = Number(bodyPages || totalPages) || 0;

    if (action === "EDIT_READING") {
      const updates: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      updates.push(`book_name = $${paramIndex++}`);
      params.push(bookName);

      if (author !== undefined) {
        updates.push(`author_name = $${paramIndex++}`);
        params.push(author || null);
      }
      if (bodyPages !== undefined) {
        updates.push(`total_pages = $${paramIndex++}`);
        params.push(Number(bodyPages) || 0);
      }
      if (rating !== undefined) {
        updates.push(`rating = $${paramIndex++}`);
        params.push(rating ? Number(rating) : null);
      }
      if (notes !== undefined) {
        updates.push(`notes = $${paramIndex++}`);
        params.push(notes || null);
      }
      if (body.synopsis !== undefined) {
        updates.push(`synopsis = $${paramIndex++}`);
        params.push(body.synopsis || null);
      }
      if (cover_url !== undefined) {
        updates.push(`cover_url = $${paramIndex++}`);
        params.push(cover_url || null);
      }
      if (genre !== undefined) {
        updates.push(`genre = $${paramIndex++}`);
        params.push(genre || null);
      }
      if (format !== undefined) {
        updates.push(`format = $${paramIndex++}`);
        params.push(format || null);
      }
      if (owned !== undefined) {
        updates.push(`owned = $${paramIndex++}`);
        params.push(owned === true ? 1 : 0);
      }
      if (body.status !== undefined) {
        updates.push(`status = $${paramIndex++}`);
        params.push(body.status || null);
      }
      if (body.year !== undefined && Number(body.year) > 0) {
        updates.push(`year = $${paramIndex++}`);
        params.push(Number(body.year));
      }
      if (body.startDate !== undefined) {
        updates.push(`start_date = $${paramIndex++}`);
        params.push(body.startDate || null);
      }
      if (body.endDate !== undefined) {
        updates.push(`end_date = $${paramIndex++}`);
        params.push(body.endDate || null);
      }

      params.push(email, oldBookName);

      await executeCalendarioQuery(
        `UPDATE reading_data SET ${updates.join(", ")} WHERE LOWER(email) = LOWER($${paramIndex++}) AND book_name = $${paramIndex}`,
        params
      );

      await executeCalendarioQuery(
        `UPDATE book_reviews SET title = $1 WHERE user_id = $2 AND title = $3`,
        [bookName, userId, oldBookName]
      );

      return NextResponse.json({ success: true });
    }

    if (action === "SET_STATUS") {
      const nextStatus = String(body.status || "planejado").toLowerCase().trim();
      const targetYear = Number(year) || new Date().getFullYear();
      const targetMonth = Number(month) || new Date().getMonth() + 1;

      if (nextStatus === "lido") {
        const effectiveEnd = endDate || `${targetYear}-${String(targetMonth).padStart(2, "0")}-15`;
        await executeCalendarioQuery(
          `UPDATE reading_data
           SET status = 'lido', year = $1, month = $2, end_date = COALESCE(NULLIF($3, ''), end_date)
           WHERE LOWER(email) = LOWER($4) AND book_name = $5`,
          [targetYear, targetMonth, effectiveEnd, email, bookName]
        );
      } else if (nextStatus === "abandonado") {
        await executeCalendarioQuery(
          `UPDATE reading_data
           SET status = 'abandonado', end_date = NULL
           WHERE LOWER(email) = LOWER($1) AND book_name = $2`,
          [email, bookName]
        );
      } else if (nextStatus === "lendo") {
        await executeCalendarioQuery(
          `UPDATE reading_data
           SET status = 'lendo', end_date = NULL, start_date = COALESCE(start_date, $1)
           WHERE LOWER(email) = LOWER($2) AND book_name = $3`,
          [startDate || new Date().toISOString().split("T")[0], email, bookName]
        );
      } else {
        await executeCalendarioQuery(
          `UPDATE reading_data
           SET status = 'planejado', end_date = NULL
           WHERE LOWER(email) = LOWER($1) AND book_name = $2`,
          [email, bookName]
        );
      }
      return NextResponse.json({ success: true });
    }

    if (action === "DELETE_READING") {
      await executeCalendarioQuery(
        `DELETE FROM reading_data WHERE LOWER(email) = LOWER($1) AND book_name = $2`,
        [email, bookName]
      );
      await executeCalendarioQuery(
        `DELETE FROM book_reviews WHERE user_id = $1 AND title = $2`,
        [userId, bookName]
      );
      return NextResponse.json({ success: true });
    }

    if (action === "PLAN_READING") {
      await executeCalendarioQuery(
        `DELETE FROM reading_data WHERE LOWER(email) = LOWER($1) AND book_name = $2`,
        [email, bookName]
      );
      await executeCalendarioQuery(
        `INSERT INTO reading_data (email, book_name, author_name, start_date, status, year, month, cover_url, total_pages, format, owned, notes, genre)
         VALUES ($1, $2, $3, $4, 'planejado', $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          email,
          bookName,
          author || null,
          startDate || null,
          year,
          month,
          coverUrl,
          numPages,
          format || null,
          owned === true ? 1 : 0,
          notes || null,
          genre || null,
        ]
      );
      return NextResponse.json({ success: true });
    }

    if (action === "START_READING") {
      await executeCalendarioQuery(
        `DELETE FROM reading_data WHERE LOWER(email) = LOWER($1) AND book_name = $2`,
        [email, bookName]
      );
      await executeCalendarioQuery(
        `INSERT INTO reading_data (email, book_name, author_name, start_date, status, year, month, cover_url, total_pages, genre)
         VALUES ($1, $2, $3, $4, 'lendo', $5, $6, $7, $8, $9)`,
        [email, bookName, author || null, startDate, year, month, coverUrl, numPages, genre || null]
      );
      return NextResponse.json({ success: true });
    }

    if (action === "FINISH_READING") {
      const finishedDate = new Date(endDate);
      const finishedYear = finishedDate.getUTCFullYear();
      const finishedMonth = finishedDate.getUTCMonth() + 1;

      const existing = await executeCalendarioQuery(
        `SELECT id FROM reading_data WHERE LOWER(email) = LOWER($1) AND book_name = $2 LIMIT 1`,
        [email, bookName]
      );

      if (existing.length > 0) {
        await executeCalendarioQuery(
          `UPDATE reading_data SET end_date = $1, status = 'lido', year = $2, month = $3 WHERE LOWER(email) = LOWER($4) AND book_name = $5`,
          [endDate, finishedYear, finishedMonth, email, bookName]
        );
      } else {
        await executeCalendarioQuery(
          `INSERT INTO reading_data (email, book_name, author_name, start_date, end_date, status, year, month, cover_url, total_pages, genre)
           VALUES ($1, $2, $3, $4, $5, 'lido', $6, $7, $8, $9, $10)`,
          [
            email,
            bookName,
            author || null,
            startDate || endDate || null,
            endDate,
            finishedYear,
            finishedMonth,
            coverUrl || null,
            numPages,
            genre || null,
          ]
        );
      }
      return NextResponse.json({ success: true });
    }

    if (action === "UPDATE_REVIEW") {
      const targetName = oldBookName || bookName;
      const nextStatus = body.status ? String(body.status).trim() : null;
      const normalizedNextStatus = nextStatus?.toLowerCase();
      const effectiveEndDate =
        normalizedNextStatus && normalizedNextStatus !== "lido" && normalizedNextStatus !== "read" && normalizedNextStatus !== "concluido" && normalizedNextStatus !== "concluído" && normalizedNextStatus !== "finalizado" && normalizedNextStatus !== "finished"
          ? null
          : endDate || null;
      const dateRef = effectiveEndDate || startDate;
      let effectiveYear = year || null;
      let effectiveMonth = month || null;

      if (dateRef) {
        const parsedDate = new Date(dateRef);
        if (!isNaN(parsedDate.getTime())) {
          effectiveYear = parsedDate.getUTCFullYear();
          effectiveMonth = parsedDate.getUTCMonth() + 1;
        }
      }

      if (!effectiveYear) effectiveYear = new Date().getUTCFullYear();
      if (!effectiveMonth) effectiveMonth = new Date().getUTCMonth() + 1;

      const updateParams: any[] = [
        bookName,
        author || null,
        numPages,
        coverUrl,
        genre,
        review,
        rating || null,
        format || null,
        owned === true ? 1 : 0,
        startDate || null,
        effectiveEndDate,
        effectiveYear,
        effectiveMonth,
        nextStatus,
      ];

      let whereClause: string;
      if (id) {
        whereClause = `id = $${updateParams.length + 1} AND LOWER(email) = LOWER($${updateParams.length + 2})`;
        updateParams.push(id, email);
      } else {
        whereClause = `LOWER(email) = LOWER($${updateParams.length + 1}) AND book_name = $${updateParams.length + 2}`;
        updateParams.push(email, targetName);
      }

      await executeCalendarioQuery(
        `UPDATE reading_data
         SET book_name = $1, author_name = $2, total_pages = $3, cover_url = $4, genre = $5, review = $6, rating = $7, format = $8, owned = $9, start_date = $10, end_date = $11, year = $12, month = $13, status = COALESCE($14, status)
         WHERE ${whereClause}`,
        updateParams
      );

      await executeCalendarioQuery(
        `INSERT INTO book_reviews (user_id, title, rating, cover_url, total_pages, genre, review, year, month)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (user_id, title) DO UPDATE SET
           rating = excluded.rating,
           cover_url = excluded.cover_url,
           total_pages = excluded.total_pages,
           genre = excluded.genre,
           review = excluded.review,
           year = excluded.year,
           month = excluded.month`,
        [userId, bookName, rating || 0, coverUrl || "", numPages, genre || "", review || "", effectiveYear, effectiveMonth]
      );

      if (oldBookName && oldBookName !== bookName) {
        await executeCalendarioQuery(
          `DELETE FROM book_reviews WHERE user_id = $1 AND title = $2`,
          [userId, oldBookName]
        );
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro no POST /api/calendario/reading-data:", error?.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
