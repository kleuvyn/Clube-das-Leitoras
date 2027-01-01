export interface ParsedImportItem {
  title: string;
  author?: string;
  pages?: number;
  rating?: number;
  review?: string;
  synopsis?: string;
  genre?: string;
  status?: "lido" | "lendo" | "planejado" | "abandonado";
  year?: number;
  startDate?: string;
  endDate?: string;
  isbn?: string;
  coverUrl?: string;
  owned?: boolean;
  highlights?: Array<{ quote: string; page?: number; note?: string }>;
}

function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(current.trim());
      current = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && text[i + 1] === "\n") {
        i++;
      }
      row.push(current.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      current = "";
    } else {
      current += ch;
    }
  }

  row.push(current.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function detectCsvDelimiter(text: string): string {
  let inQuotes = false;
  let semicolons = 0;
  let commas = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === ";") semicolons++;
      else if (ch === ",") commas++;
      else if (ch === "\n" || ch === "\r") break;
    }
  }

  return semicolons >= commas ? ";" : ",";
}

function normalizeHeader(h: string) {
  return h
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function mapStatus(raw?: string): "lido" | "lendo" | "planejado" {
  const val = (raw || "").toLowerCase().trim();
  if (["lendo", "reading", "currently-reading", "currently reading", "em andamento", "atual"].includes(val)) {
    return "lendo";
  }
  if (["quero ler", "quero-ler", "planejado", "vou ler", "to-read", "wishlist", "desejado"].includes(val)) {
    return "planejado";
  }
  return "lido";
}

function cleanIsbn(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .trim()
    .replace(/^="?/, "")
    .replace(/"?$/, "")
    .trim();
  return cleaned || undefined;
}

export function parseSkoobOrGenericCsv(text: string): ParsedImportItem[] {
  const cleanText = text.replace(/^\uFEFF/, "");
  if (!cleanText.trim()) return [];

  const delimiter = detectCsvDelimiter(cleanText);
  const rows = parseCsvRows(cleanText, delimiter);
  if (rows.length < 2) return [];

  const headers = rows[0].map(normalizeHeader);

  const idx = {
    title: headers.findIndex((h) => ["titulo", "title", "livro", "book", "nome", "bookname"].includes(h)),
    author: headers.findIndex((h) => ["autor", "autores", "author", "authors"].includes(h)),
    pages: headers.findIndex((h) => ["paginas", "pages", "totalpages", "numpaginas", "numberofpages"].includes(h)),
    rating: headers.findIndex((h) => ["nota", "rating", "avaliacao", "myrating", "estrelas"].includes(h)),
    review: headers.findIndex((h) => ["resenha", "review", "myreview", "comentario", "notas"].includes(h)),
    synopsis: headers.findIndex((h) => ["sinopse", "synopsis", "descricao"].includes(h)),
    genre: headers.findIndex((h) => ["genero", "genre", "categoria", "categorias", "bookshelves"].includes(h)),
    status: headers.findIndex((h) => ["status", "prateleira", "exclusiveshelf", "situacao"].includes(h)),
    startDate: headers.findIndex((h) => ["datainicio", "inicio", "startdate"].includes(h)),
    endDate: headers.findIndex((h) => ["datafim", "conclusao", "fim", "enddate", "dateread"].includes(h)),
    isbn: headers.findIndex((h) => ["isbn", "isbn10"].includes(h)),
    isbn13: headers.findIndex((h) => ["isbn13"].includes(h)),
    coverUrl: headers.findIndex((h) => ["capa", "cover", "coverurl", "imagem"].includes(h)),
    owned: headers.findIndex((h) => ["owned", "ownedcopies", "possui", "tenho"].includes(h)),
    quote: headers.findIndex((h) => ["citacao", "citacoes", "destaque", "quote", "quotes"].includes(h)),
  };

  const results: ParsedImportItem[] = [];
  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const title = idx.title >= 0 ? cols[idx.title] : cols[0];
    if (!title) continue;

    const rawRating = idx.rating >= 0 ? cols[idx.rating]?.replace(",", ".") : "";
    const ratingNum = rawRating ? Number(rawRating) : undefined;
    const isbn =
      (idx.isbn >= 0 ? cleanIsbn(cols[idx.isbn]) : undefined) ||
      (idx.isbn13 >= 0 ? cleanIsbn(cols[idx.isbn13]) : undefined);
    const ownedNum = idx.owned >= 0 ? Number(cols[idx.owned]) : 0;

    const quoteVal = idx.quote >= 0 ? cols[idx.quote] : "";

    results.push({
      title,
      author: idx.author >= 0 ? cols[idx.author] || undefined : undefined,
      pages: idx.pages >= 0 ? Number(cols[idx.pages]) || 0 : undefined,
      rating: ratingNum && !Number.isNaN(ratingNum) && ratingNum > 0 ? ratingNum : undefined,
      review: idx.review >= 0 ? cols[idx.review] || undefined : undefined,
      synopsis: idx.synopsis >= 0 ? cols[idx.synopsis] || undefined : undefined,
      genre: idx.genre >= 0 ? cols[idx.genre] || undefined : undefined,
      status: idx.status >= 0 ? mapStatus(cols[idx.status]) : "lido",
      startDate: idx.startDate >= 0 && cols[idx.startDate] ? cols[idx.startDate] : undefined,
      endDate: idx.endDate >= 0 && cols[idx.endDate] ? cols[idx.endDate] : undefined,
      isbn,
      coverUrl: idx.coverUrl >= 0 ? cols[idx.coverUrl] || undefined : undefined,
      owned: idx.owned >= 0 ? ownedNum > 0 : undefined,
      highlights: quoteVal ? [{ quote: quoteVal }] : undefined,
    });
  }

  return results;
}

export function parseKindleClippings(text: string): ParsedImportItem[] {
  const blocks = text.split("==========").map((b) => b.trim()).filter(Boolean);
  const byBook = new Map<string, ParsedImportItem>();

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 3) continue;

    const headerLine = lines[0].replace(/^\uFEFF/, "");
    const authorMatch = /\(([^)]+)\)\s*$/.exec(headerLine);
    const author = authorMatch ? authorMatch[1].trim() : undefined;
    const title = authorMatch ? headerLine.replace(/\([^)]+\)\s*$/, "").trim() : headerLine;

    const metaLine = lines[1] || "";
    const pageMatch = /(?:página|page|pág\.?)\s+(\d+)/i.exec(metaLine);
    const page = pageMatch ? Number(pageMatch[1]) : undefined;
    const quote = lines.slice(2).join(" ").trim();
    if (!title || !quote) continue;

    const existing = byBook.get(title) || {
      title,
      author,
      status: "lido",
      highlights: [],
    };
    existing.highlights = [...(existing.highlights || []), { quote, page }];
    byBook.set(title, existing);
  }

  return Array.from(byBook.values());
}
