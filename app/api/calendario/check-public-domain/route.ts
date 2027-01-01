import { NextRequest, NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";
import { matchKnownAuthor } from "@/lib/calendario-public-domain-authors";

export const dynamic = "force-dynamic";

const GOOGLE_BOOKS_API = "https://www.googleapis.com/books/v1/volumes";
const OPEN_LIBRARY_SEARCH_API = "https://openlibrary.org/search.json";

function extractYear(dateStr?: string | number | null): number | null {
  if (!dateStr) return null;
  const match = String(dateStr).match(/\b(1[0-9]{3}|20[0-3][0-9])\b/);
  return match ? Number(match[1]) : null;
}

function cleanBookTitleFromFilename(raw: string): string {
  return raw
    .replace(/\.(epub|pdf|txt)$/i, "")
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/\b\d+\.\d+\b/g, " ")
    .replace(/[-_]+/g, " ")
    .replace(/\b(z-lib|zlibrary|libgen|pdfdrive|baixe|download|completo|ebook|v\d+)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    await requireMember(request);
    const body = await request.json().catch(() => ({}));
    const rawTitle = String(body.title || body.fileName || "").trim();
    const rawAuthor = String(body.author || "").trim();

    const searchTitle = cleanBookTitleFromFilename(rawTitle);
    const combinedInput = `${searchTitle} ${rawAuthor}`.trim();

    // 0. Verifica lista curada de autores (domínio público ou protegidos no Brasil)
    const directMatch = matchKnownAuthor(combinedInput);
    if (directMatch?.type === "protected") {
      const { author } = directMatch;
      return NextResponse.json({
        status: "protected_recent",
        source: "author-registry",
        matchedTitle: searchTitle || author.name,
        matchedAuthors: [author.name],
        publishedYear: author.deathYear || null,
        googlePublicDomain: false,
        message:
          author.deathYear > 0
            ? `Atenção: obras de ${author.name} (falecido(a) em ${author.deathYear}) ainda NÃO estão em domínio público no Brasil (somente em ${author.publicDomainYearBR}).`
            : `Atenção: obras de ${author.name} são protegidas por direitos autorais e não estão em domínio público.`,
      });
    }

    if (directMatch?.type === "public_domain") {
      const { author } = directMatch;
      return NextResponse.json({
        status: "verified_public_domain",
        source: "author-registry",
        matchedTitle: searchTitle || author.name,
        matchedAuthors: [author.name],
        publishedYear: author.deathYear,
        googlePublicDomain: true,
        message: `Domínio público confirmado: ${author.name} (falecido(a) em ${author.deathYear}, há mais de 70 anos).`,
      });
    }

    if (!searchTitle || searchTitle.length < 2) {
      return NextResponse.json({
        status: "unknown",
        message: "Não foi possível identificar o título do livro para consulta automática.",
      });
    }

    const q = rawAuthor ? `${searchTitle} ${rawAuthor}` : searchTitle;
    const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim();

    let matchedTitle: string | null = null;
    let matchedAuthors: string[] = [];
    let publishedYear: number | null = null;
    let googlePublicDomain = false;
    let source: "google-books" | "open-library" | null = null;

    // 1. Consulta Google Livros (verifica accessInfo.publicDomain e publishedDate)
    try {
      const url = new URL(GOOGLE_BOOKS_API);
      url.searchParams.set("q", q);
      url.searchParams.set("maxResults", "5");
      if (apiKey) url.searchParams.set("key", apiKey);

      const res = await fetch(url.toString(), { cache: "no-store" });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const items = Array.isArray(data?.items) ? data.items : [];
        if (items.length > 0) {
          // Prioriza item com publicDomain === true ou com ano mais antigo (obra original)
          let best = items[0];
          let earliestYear = extractYear(best?.volumeInfo?.publishedDate);
          let anyPublicDomain = Boolean(best?.accessInfo?.publicDomain);

          for (const item of items) {
            if (item?.accessInfo?.publicDomain) {
              anyPublicDomain = true;
              best = item;
              break;
            }
            const y = extractYear(item?.volumeInfo?.publishedDate);
            if (y && (!earliestYear || y < earliestYear)) {
              earliestYear = y;
              best = item;
            }
          }

          matchedTitle = best?.volumeInfo?.title || searchTitle;
          matchedAuthors = Array.isArray(best?.volumeInfo?.authors) ? best.volumeInfo.authors : [];
          publishedYear = earliestYear;
          googlePublicDomain = anyPublicDomain;
          source = "google-books";
        }
      }
    } catch {
      // segue para Open Library
    }

    // 2. Consulta Open Library para confirmar ano original da 1ª publicação (first_publish_year)
    try {
      const olUrl = new URL(OPEN_LIBRARY_SEARCH_API);
      olUrl.searchParams.set("q", q);
      olUrl.searchParams.set("limit", "5");
      const olRes = await fetch(olUrl.toString(), { cache: "no-store" });
      if (olRes.ok) {
        const olData = await olRes.json().catch(() => ({}));
        const docs = Array.isArray(olData?.docs) ? olData.docs : [];
        if (docs.length > 0) {
          const docWithYear = docs.find((d: any) => Number(d?.first_publish_year) > 0) || docs[0];
          const olYear = Number(docWithYear?.first_publish_year) || null;
          if (olYear && (!publishedYear || olYear < publishedYear)) {
            publishedYear = olYear;
          }
          if (!matchedTitle) {
            matchedTitle = docWithYear?.title || searchTitle;
            matchedAuthors = Array.isArray(docWithYear?.author_name) ? docWithYear.author_name : [];
            source = "open-library";
          }
        }
      }
    } catch {
      // ignore
    }

    // Verifica autor encontrado no Google Livros / Open Library contra a lista de autores
    const apiAuthorMatch = matchKnownAuthor(`${matchedTitle || ""} ${matchedAuthors.join(" ")}`);
    if (apiAuthorMatch?.type === "protected") {
      const { author } = apiAuthorMatch;
      return NextResponse.json({
        status: "protected_recent",
        source,
        matchedTitle,
        matchedAuthors,
        publishedYear,
        googlePublicDomain: false,
        message:
          author.deathYear > 0
            ? `Atenção: "${matchedTitle}" é de ${author.name} (falecido(a) em ${author.deathYear}) — ainda NÃO está em domínio público no Brasil (somente em ${author.publicDomainYearBR}).`
            : `Atenção: "${matchedTitle}" é de ${author.name}, obra protegida por direitos autorais.`,
      });
    }
    if (apiAuthorMatch?.type === "public_domain") {
      const { author } = apiAuthorMatch;
      return NextResponse.json({
        status: "verified_public_domain",
        source,
        matchedTitle,
        matchedAuthors,
        publishedYear,
        googlePublicDomain: true,
        message: `Domínio público confirmado: ${author.name} (falecido(a) em ${author.deathYear}, há mais de 70 anos).`,
      });
    }

    const currentYear = new Date().getFullYear();
    const isOldEnoughForPublicDomain = publishedYear !== null && publishedYear <= currentYear - 95;

    if (googlePublicDomain || isOldEnoughForPublicDomain) {
      return NextResponse.json({
        status: "verified_public_domain",
        source,
        matchedTitle,
        matchedAuthors,
        publishedYear,
        googlePublicDomain,
        message: googlePublicDomain
          ? `Domínio público confirmado no Google Livros${publishedYear ? ` (publicado em ${publishedYear})` : ""}.`
          : `Obra antiga (1ª publicação em ${publishedYear}, há mais de 95 anos) compatível com domínio público.`,
      });
    }

    if (publishedYear !== null && publishedYear > currentYear - 70) {
      return NextResponse.json({
        status: "protected_recent",
        source,
        matchedTitle,
        matchedAuthors,
        publishedYear,
        googlePublicDomain: false,
        message: `Atenção: "${matchedTitle}" consta como publicada em ${publishedYear} (obra recente, protegida por direitos autorais). Não pode ser enviada como domínio público.`,
      });
    }

    if (matchedTitle) {
      return NextResponse.json({
        status: "uncertain",
        source,
        matchedTitle,
        matchedAuthors,
        publishedYear,
        googlePublicDomain: false,
        message: publishedYear
          ? `Publicação encontrada em ${publishedYear}. Confirme se o autor faleceu há mais de 70 anos ou se possui licença aberta.`
          : `Obra encontrada ("${matchedTitle}"), mas sem confirmação automática de domínio público.`,
      });
    }

    return NextResponse.json({
      status: "unknown",
      source: null,
      matchedTitle: searchTitle,
      matchedAuthors: [],
      publishedYear: null,
      googlePublicDomain: false,
      message: "Não encontramos esta obra no Google Livros para validar a data. Verifique a licença antes de continuar.",
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({
      status: "unknown",
      message: "Não foi possível consultar o Google Livros agora.",
    });
  }
}
