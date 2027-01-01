import { NextResponse } from "next/server";
import { and, eq, inArray, not, sql } from "drizzle-orm";
import { isAuthError, requireMember } from "@/lib/auth";
import { executeCalendarioQuery } from "@/lib/calendario-db";
import { db } from "@/lib/db";
import { colaboradoras } from "@/lib/db/schema";
import { contaInativa } from "@/lib/acesso-conta-db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const { searchParams } = new URL(request.url);
    const groupTag = searchParams.get("groupTag")?.trim();

    const posts = groupTag
      ? await executeCalendarioQuery(
          `SELECT * FROM reading_feed_posts WHERE group_tag = $1 ORDER BY created_at DESC LIMIT 50`,
          [groupTag]
        )
      : await executeCalendarioQuery(
          `SELECT * FROM reading_feed_posts ORDER BY created_at DESC LIMIT 50`,
          []
        );

    const comments = await executeCalendarioQuery(
      `SELECT * FROM reading_feed_comments ORDER BY created_at ASC LIMIT 300`,
      []
    );

    const postIds = posts.map((post: any) => Number(post.id)).filter(Number.isSafeInteger);
    const reactions = postIds.length
      ? await executeCalendarioQuery(
          `SELECT post_id, user_email, reaction
           FROM reading_feed_reactions
           WHERE post_id IN (${postIds.map((_, index) => `$${index + 1}`).join(", ")})`,
          postIds
        )
      : [];

    const emails = Array.from(
      new Set(
        [
          ...posts.map((p: any) => String(p.user_email || "").trim().toLowerCase()),
          ...comments.map((c: any) => String(c.user_email || "").trim().toLowerCase()),
        ].filter(Boolean)
      )
    );

    const idByEmail = new Map<string, string>();
    if (emails.length > 0) {
      const cols = await db
        .select({ id: colaboradoras.id, email: colaboradoras.email })
        .from(colaboradoras)
        .where(
          and(
            eq(colaboradoras.active, true),
            not(contaInativa()),
            inArray(sql`LOWER(${colaboradoras.email})`, emails)
          )
        );
      for (const col of cols) {
        const em = String(col.email || "").trim().toLowerCase();
        if (em) idByEmail.set(em, col.id);
      }
    }

    const postsWithComments = posts.map((post: any) => ({
      ...post,
      user_id: idByEmail.get(String(post.user_email || "").trim().toLowerCase()) ?? null,
      comments: comments
        .filter((c: any) => Number(c.post_id) === Number(post.id))
        .map((c: any) => ({
          ...c,
          user_id: idByEmail.get(String(c.user_email || "").trim().toLowerCase()) ?? null,
        })),
      reactions: reactions
        .filter((reaction: any) => Number(reaction.post_id) === Number(post.id))
        .reduce((counts: Record<string, number>, reaction: any) => {
          counts[reaction.reaction] = (counts[reaction.reaction] || 0) + 1;
          return counts;
        }, {}),
      myReactions: reactions
        .filter((reaction: any) => Number(reaction.post_id) === Number(post.id) && String(reaction.user_email).toLowerCase() === email)
        .map((reaction: any) => reaction.reaction),
    }));

    return NextResponse.json({ posts: postsWithComments });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Erro ao carregar feed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const member = await requireMember(request);
    const email = member.email.toLowerCase();
    const userName = member.name || "Leitora";
    const userAvatar = member.avatarUrl || null;

    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });

    if (body.action === "REACT") {
      const postId = Number(body.postId);
      const reaction = String(body.reaction || "");
      const allowedReactions = ["heart", "clap", "book", "sparkle"];
      if (!Number.isSafeInteger(postId) || !allowedReactions.includes(reaction)) {
        return NextResponse.json({ error: "Reação inválida" }, { status: 400 });
      }

      const existing = await executeCalendarioQuery(
        `SELECT post_id FROM reading_feed_reactions WHERE post_id = $1 AND LOWER(user_email) = LOWER($2) AND reaction = $3`,
        [postId, email, reaction]
      );

      if (existing.length) {
        await executeCalendarioQuery(
          `DELETE FROM reading_feed_reactions WHERE post_id = $1 AND LOWER(user_email) = LOWER($2) AND reaction = $3`,
          [postId, email, reaction]
        );
      } else {
        await executeCalendarioQuery(
          `INSERT OR IGNORE INTO reading_feed_reactions (post_id, user_email, reaction) VALUES ($1, $2, $3)`,
          [postId, email, reaction]
        );
      }

      return NextResponse.json({ success: true, active: !existing.length });
    }

    if (body.action === "COMMENT") {
      const postId = Number(body.postId);
      const message = String(body.message || "").trim();
      if (!postId || !message) {
        return NextResponse.json({ error: "Post e mensagem são obrigatórios" }, { status: 400 });
      }
      await executeCalendarioQuery(
        `INSERT INTO reading_feed_comments (post_id, user_email, user_name, user_avatar, message)
         VALUES ($1, $2, $3, $4, $5)`,
        [postId, email, userName, userAvatar, message]
      );
      return NextResponse.json({ success: true });
    }

    const bookName = String(body.bookName || "").trim();
    const content = String(body.content || "").trim();
    if (!bookName || !content) {
      return NextResponse.json({ error: "Livro e comentário são obrigatórios" }, { status: 400 });
    }

    const settingsRows = await executeCalendarioQuery(
      `SELECT avatar_frame FROM calendario_user_settings WHERE LOWER(email) = LOWER($1)`,
      [email]
    );
    const userFrame = settingsRows?.[0]?.avatar_frame || "none";

    await executeCalendarioQuery(
      `INSERT INTO reading_feed_posts (
        user_email, user_name, user_avatar, user_frame, book_name, book_author, book_cover,
        post_type, content, rating, progress_percent, current_page, total_pages, group_tag
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        email,
        userName,
        userAvatar,
        userFrame,
        bookName,
        body.bookAuthor || null,
        body.bookCover || null,
        body.postType || "progresso",
        content,
        body.rating !== undefined && body.rating !== null ? Number(body.rating) : null,
        body.progressPercent !== undefined && body.progressPercent !== null ? Number(body.progressPercent) : null,
        body.currentPage !== undefined && body.currentPage !== null ? Number(body.currentPage) : null,
        body.totalPages !== undefined && body.totalPages !== null ? Number(body.totalPages) : null,
        body.groupTag || null,
      ]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro no feed:", error);
    return NextResponse.json({ error: "Erro ao publicar no feed" }, { status: 500 });
  }
}
