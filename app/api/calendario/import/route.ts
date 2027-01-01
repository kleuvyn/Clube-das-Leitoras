import { NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";
import { executeCalendarioQuery } from "@/lib/calendario-db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();

    const batches = await executeCalendarioQuery(
      `SELECT id, source, file_name, imported_count, created_at
       FROM calendario_import_batches
       WHERE LOWER(user_email) = LOWER($1)
       ORDER BY created_at DESC
       LIMIT 20`,
      [email]
    );

    return NextResponse.json({ batches });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao listar importações" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const userId = member.id;

    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.items)) {
      return NextResponse.json({ error: "Nenhum item para importar." }, { status: 400 });
    }

    const source = String(body.source || "csv").slice(0, 60);
    const fileName = String(body.fileName || "importacao").slice(0, 160);
    const duplicateMode: "skip" | "update" | "duplicate" =
      body.duplicateMode === "update" || body.duplicateMode === "duplicate" ? body.duplicateMode : "skip";
    const missingDateMode: "none" | "previous-year" | "current-month" =
      body.missingDateMode === "current-month" || body.missingDateMode === "previous-year"
        ? body.missingDateMode
        : "none";
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);

    const batchId = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const rawItem of body.items) {
      const bookName = String(rawItem?.title || rawItem?.bookName || "").trim();
      if (!bookName) continue;

      const author = rawItem?.author ? String(rawItem.author).trim() : null;
      const totalPages = Math.max(0, Number(rawItem?.pages || rawItem?.totalPages || 0) || 0);
      const rating = rawItem?.rating ? Math.min(5, Math.max(0, Number(rawItem.rating))) : null;
      const review = rawItem?.review ? String(rawItem.review).trim() : null;
      const synopsis = rawItem?.synopsis ? String(rawItem.synopsis).trim() : null;
      const genre = rawItem?.genre ? String(rawItem.genre).trim() : null;
      const isbn = rawItem?.isbn ? String(rawItem.isbn).trim() : null;
      const coverUrl = rawItem?.coverUrl ? String(rawItem.coverUrl).trim() : null;
      const rawStatus = String(rawItem?.status || "lido").toLowerCase().trim();
      const status = ["lendo", "reading", "currently-reading", "currently reading"].includes(rawStatus)
        ? "lendo"
        : ["abandonado", "abandoned", "desistido", "nao concluido", "não concluído", "dnf"].includes(rawStatus)
          ? "abandonado"
          : ["planejado", "quero ler", "quero-ler", "planned", "nao lido", "não lido", "na estante"].includes(rawStatus)
            ? "planejado"
            : "lido";
      const format = rawItem?.format ? String(rawItem.format).trim() : null;
      const owned = rawItem?.owned === true || rawItem?.owned === 1 ? 1 : 0;

      let startDate = rawItem?.startDate ? String(rawItem.startDate) : null;
      let endDate = rawItem?.endDate ? String(rawItem.endDate) : null;

      if (!startDate && !endDate && missingDateMode === "current-month") {
        if (status === "lido") {
          endDate = todayIso;
        } else if (status === "lendo") {
          startDate = todayIso;
        }
      }

      const refDateStr = endDate || startDate;
      let year = Number(rawItem?.year) || 0;
      let month = Number(rawItem?.month) || 0;

      if (!year) {
        if (refDateStr) {
          const parsedDate = new Date(refDateStr);
          const validDate = !isNaN(parsedDate.getTime()) ? parsedDate : now;
          year = validDate.getUTCFullYear();
          month = month || validDate.getUTCMonth() + 1;
        } else if (missingDateMode === "previous-year") {
          year = now.getUTCFullYear() - 1;
          month = month || 12;
        } else if (missingDateMode === "current-month") {
          year = now.getUTCFullYear();
          month = month || now.getUTCMonth() + 1;
        } else {
          // Sem data de leitura: mantém na estante (year = 0) sem contar na meta do ano atual
          year = 0;
          month = 0;
        }
      }

      const existing = await executeCalendarioQuery(
        `SELECT id FROM reading_data WHERE LOWER(email) = LOWER($1) AND LOWER(book_name) = LOWER($2) LIMIT 1`,
        [email, bookName]
      );

      let readingId: number | null = existing?.[0]?.id ? Number(existing[0].id) : null;

      if (existing.length > 0) {
        if (duplicateMode === "skip") {
          skippedCount++;
          // Ainda importa destaques/citações se vierem junto
          if (Array.isArray(rawItem?.highlights)) {
            for (const hl of rawItem.highlights) {
              const quote = String(hl?.quote || hl || "").trim();
              if (!quote) continue;
              await executeCalendarioQuery(
                `INSERT INTO reading_highlights (user_email, book_name, reading_id, quote_text, note_text, page_number, color)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [email, bookName, readingId, quote, hl?.note || null, hl?.page ? Number(hl.page) : null, "aqua"]
              );
            }
          }
          continue;
        }

        if (duplicateMode === "update") {
          await executeCalendarioQuery(
            `UPDATE reading_data
             SET author_name = COALESCE($1, author_name),
                 total_pages = CASE WHEN $2 > 0 THEN $2 ELSE total_pages END,
                 rating = COALESCE($3, rating),
                 review = COALESCE($4, review),
                 synopsis = COALESCE($5, synopsis),
                 genre = COALESCE($6, genre),
                 cover_url = COALESCE($7, cover_url),
                 status = COALESCE($8, status),
                 start_date = COALESCE($9, start_date),
                 end_date = COALESCE($10, end_date),
                 year = $11,
                 month = $12,
                 isbn = COALESCE($13, isbn),
                 source = $14,
                 format = COALESCE($15, format),
                 owned = CASE WHEN $16 = 1 THEN 1 ELSE owned END
             WHERE id = $17`,
            [author, totalPages, rating, review, synopsis, genre, coverUrl, status, startDate, endDate, year, month, isbn, source, format, owned, readingId]
          );

          if (rating || review) {
            await executeCalendarioQuery(
              `INSERT INTO book_reviews (user_id, title, rating, cover_url, total_pages, genre, review, year, month)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
               ON CONFLICT (user_id, title) DO UPDATE SET
                 rating = COALESCE(excluded.rating, book_reviews.rating),
                 review = COALESCE(excluded.review, book_reviews.review)`,
              [userId, bookName, rating || 0, coverUrl || "", totalPages, genre || "", review || "", year, month]
            );
          }

          if (Array.isArray(rawItem?.highlights)) {
            for (const hl of rawItem.highlights) {
              const quote = String(hl?.quote || hl || "").trim();
              if (!quote) continue;
              await executeCalendarioQuery(
                `INSERT INTO reading_highlights (user_email, book_name, reading_id, quote_text, note_text, page_number, color)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [email, bookName, readingId, quote, hl?.note || null, hl?.page ? Number(hl.page) : null, "aqua"]
              );
            }
          }

          updatedCount++;
          continue;
        }
      }

      await executeCalendarioQuery(
        `INSERT INTO reading_data (
          email, book_name, author_name, rating, cover_url, genre, review, synopsis,
          total_pages, status, start_date, end_date, year, month, import_batch_id, source, isbn, format, owned
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
        [
          email,
          bookName,
          author,
          rating,
          coverUrl,
          genre,
          review,
          synopsis,
          totalPages,
          status,
          startDate,
          endDate,
          year,
          month,
          batchId,
          source,
          isbn,
          format,
          owned,
        ]
      );

      if (rating || review) {
        await executeCalendarioQuery(
          `INSERT INTO book_reviews (user_id, title, rating, cover_url, total_pages, genre, review, year, month)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (user_id, title) DO UPDATE SET
             rating = COALESCE(excluded.rating, book_reviews.rating),
             review = COALESCE(excluded.review, book_reviews.review)`,
          [userId, bookName, rating || 0, coverUrl || "", totalPages, genre || "", review || "", year, month]
        );
      }

      if (Array.isArray(rawItem?.highlights)) {
        for (const hl of rawItem.highlights) {
          const quote = String(hl?.quote || hl || "").trim();
          if (!quote) continue;
          await executeCalendarioQuery(
            `INSERT INTO reading_highlights (user_email, book_name, quote_text, note_text, page_number, color)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [email, bookName, quote, hl?.note || null, hl?.page ? Number(hl.page) : null, "aqua"]
          );
        }
      }

      importedCount++;
    }

    await executeCalendarioQuery(
      `INSERT INTO calendario_import_batches (id, user_email, source, file_name, imported_count)
       VALUES ($1, $2, $3, $4, $5)`,
      [batchId, email, source, fileName, importedCount]
    );

    return NextResponse.json({
      success: true,
      batchId,
      importedCount,
      updatedCount,
      skippedCount,
    });
  } catch (error: any) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro na importação:", error);
    return NextResponse.json({ error: error?.message || "Erro ao importar livros" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get("batchId");

    if (!batchId) {
      return NextResponse.json({ error: "batchId obrigatório" }, { status: 400 });
    }

    await executeCalendarioQuery(
      `DELETE FROM reading_data WHERE LOWER(email) = LOWER($1) AND import_batch_id = $2`,
      [email, batchId]
    );
    await executeCalendarioQuery(
      `DELETE FROM calendario_import_batches WHERE LOWER(user_email) = LOWER($1) AND id = $2`,
      [email, batchId]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao desfazer importação" }, { status: 500 });
  }
}
