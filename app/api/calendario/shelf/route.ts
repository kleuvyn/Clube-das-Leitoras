import { NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";
import { executeCalendarioQuery } from "@/lib/calendario-db";
import { ensureShelfSchema } from "@/lib/calendario-shelf-schema";

export const dynamic = "force-dynamic";

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();

    await ensureShelfSchema();
    const lists = await executeCalendarioQuery("SELECT id, name, sort_order FROM shelf_lists WHERE user_email = $1 ORDER BY sort_order ASC, name ASC", [email]);
    const memberships = await executeCalendarioQuery(
      `SELECT slb.list_id, slb.reading_id FROM shelf_list_books slb
       JOIN shelf_lists sl ON sl.id = slb.list_id
       JOIN reading_data rd ON rd.id = slb.reading_id
       WHERE sl.user_email = $1 AND LOWER(rd.email) = $1`,
      [email]
    );
    const favorites = await executeCalendarioQuery(
      `SELECT sf.reading_id FROM shelf_favorites sf JOIN reading_data rd ON rd.id = sf.reading_id
       WHERE sf.user_email = $1 AND LOWER(rd.email) = $1`,
      [email]
    );

    return NextResponse.json(
      {
        lists: lists.map((list) => ({
          id: Number(list.id),
          name: String(list.name),
          bookIds: memberships
            .filter((item) => Number(item.list_id) === Number(list.id))
            .map((item) => Number(item.reading_id)),
        })),
        favoriteBookIds: favorites.map((item) => Number(item.reading_id)),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao carregar listas e favoritos:", error);
    return NextResponse.json({ error: "Não foi possível carregar listas e favoritos." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();

    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
      return NextResponse.json({ error: "Envie dados em JSON." }, { status: 415 });
    }
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !("action" in body)) {
      return NextResponse.json({ error: "Solicitação inválida." }, { status: 400 });
    }
    const data = body as Record<string, unknown>;
    await ensureShelfSchema();

    if (data.action === "create-list") {
      const name = typeof data.name === "string" ? data.name.trim() : "";
      if (!name || name.length > 80) {
        return NextResponse.json({ error: "Informe um nome com até 80 caracteres." }, { status: 400 });
      }
      const existing = await executeCalendarioQuery(
        "SELECT id FROM shelf_lists WHERE user_email = $1 AND name = $2",
        [email, name]
      );
      if (existing.length) {
        return NextResponse.json({ error: "Você já possui uma lista com esse nome." }, { status: 409 });
      }
      await executeCalendarioQuery("INSERT INTO shelf_lists (user_email, name) VALUES ($1, $2)", [email, name]);
      return NextResponse.json({ success: true });
    }

    if (data.action === "delete-list") {
      if (!isId(data.listId)) return NextResponse.json({ error: "Lista inválida." }, { status: 400 });
      const list = await executeCalendarioQuery(
        "SELECT id FROM shelf_lists WHERE id = $1 AND user_email = $2",
        [data.listId, email]
      );
      if (!list.length) return NextResponse.json({ error: "Lista não encontrada." }, { status: 404 });
      await executeCalendarioQuery("DELETE FROM shelf_lists WHERE id = $1 AND user_email = $2", [data.listId, email]);
      return NextResponse.json({ success: true });
    }

    if (data.action === "reorder-lists" && Array.isArray(data.orderedIds)) {
      for (let i = 0; i < data.orderedIds.length; i++) {
        const listId = Number(data.orderedIds[i]);
        if (!Number.isSafeInteger(listId)) continue;
        await executeCalendarioQuery(
          "UPDATE shelf_lists SET sort_order = $1 WHERE id = $2 AND user_email = $3",
          [i, listId, email]
        );
      }
      return NextResponse.json({ success: true });
    }

    if (data.action === "set-favorite" || data.action === "set-list-book") {
      if (!isId(data.bookId) || typeof data.included !== "boolean") {
        return NextResponse.json({ error: "Livro ou opção inválida." }, { status: 400 });
      }
      const book = await executeCalendarioQuery(
        "SELECT id FROM reading_data WHERE id = $1 AND LOWER(email) = $2",
        [data.bookId, email]
      );
      if (!book.length) return NextResponse.json({ error: "Livro não encontrado." }, { status: 404 });

      if (data.action === "set-favorite") {
        await executeCalendarioQuery(
          data.included
            ? "INSERT OR IGNORE INTO shelf_favorites (user_email, reading_id) VALUES ($1, $2)"
            : "DELETE FROM shelf_favorites WHERE user_email = $1 AND reading_id = $2",
          [email, data.bookId]
        );
      } else {
        if (!isId(data.listId)) return NextResponse.json({ error: "Lista inválida." }, { status: 400 });
        const list = await executeCalendarioQuery(
          "SELECT id FROM shelf_lists WHERE id = $1 AND user_email = $2",
          [data.listId, email]
        );
        if (!list.length) return NextResponse.json({ error: "Lista não encontrada." }, { status: 404 });
        await executeCalendarioQuery(
          data.included
            ? "INSERT OR IGNORE INTO shelf_list_books (list_id, reading_id) VALUES ($1, $2)"
            : "DELETE FROM shelf_list_books WHERE list_id = $1 AND reading_id = $2",
          [data.listId, data.bookId]
        );
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao atualizar listas e favoritos:", error);
    return NextResponse.json({ error: "Não foi possível atualizar listas e favoritos." }, { status: 500 });
  }
}
