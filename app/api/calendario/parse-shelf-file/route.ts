import { NextResponse } from "next/server";
import zlib from "node:zlib";
import ExcelJS from "exceljs";
import { isAuthError, requireMember } from "@/lib/auth";
import { parseSkoobOrGenericCsv, type ParsedImportItem } from "@/lib/calendario-import-parsers";

export const dynamic = "force-dynamic";

function normalizeText(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function normalizeStatus(raw?: string): "lido" | "lendo" | "planejado" | "abandonado" | undefined {
  if (!raw) return undefined;
  const s = normalizeHeader(raw);
  if (["lido", "read", "concluido", "finalizado", "finished"].includes(s)) return "lido";
  if (["lendo", "reading", "em andamento"].includes(s)) return "lendo";
  if (["abandonado", "abandoned", "desistido", "nao concluido", "dnf"].includes(s)) return "abandonado";
  if (["nao lido", "na estante", "estante", "planejado", "quero ler", "planned", "unread"].includes(s)) return "planejado";
  return undefined;
}

function parsePlainLines(text: string): ParsedImportItem[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length >= 2 && l.length <= 220);

  const items: ParsedImportItem[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    // Ignorar cabeçalhos comuns ou numeração isolada
    if (/^(página|pagina|page|\d+\s*\/\s*\d+|\d+|lista de livros|minha estante|estante|título|titulo)$/i.test(line)) {
      continue;
    }

    const cleaned = line.replace(/^\d+[.)\-–\s]+/, "").trim();
    if (cleaned.length < 2) continue;

    let title = cleaned;
    let author: string | undefined;

    if (cleaned.includes(" - ")) {
      const parts = cleaned.split(" - ");
      title = parts[0].trim();
      author = parts.slice(1).join(" - ").trim() || undefined;
    } else if (cleaned.includes(" — ")) {
      const parts = cleaned.split(" — ");
      title = parts[0].trim();
      author = parts.slice(1).join(" — ").trim() || undefined;
    } else if (cleaned.includes(";")) {
      const parts = cleaned.split(";");
      title = parts[0].trim();
      author = parts[1]?.trim() || undefined;
    }

    const yearMatch = cleaned.match(/\b(19\d{2}|20[0-3]\d)\b/);
    const year = yearMatch ? Number(yearMatch[1]) : undefined;

    if (!title || title.length < 2) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      title,
      author,
      year,
      status: "planejado",
    });
  }

  return items;
}

function decodePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "")
    .replace(/\\t/g, " ")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextFromPdfBuffer(buffer: Buffer): string {
  const rawLatin = buffer.toString("latin1");
  const chunks: string[] = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;

  while ((match = streamRegex.exec(rawLatin)) !== null) {
    const streamBytes = Buffer.from(match[1], "latin1");
    let content = "";

    try {
      content = zlib.inflateSync(streamBytes).toString("latin1");
    } catch {
      content = streamBytes.toString("latin1");
    }

    // Extrai operadores de texto PDF: (texto) Tj e [(texto)] TJ
    const tjMatches = content.match(/\((?:\\.|[^\\()])*\)\s*Tj/g);
    if (tjMatches) {
      for (const m of tjMatches) {
        const inner = m.replace(/\)\s*Tj$/, "").slice(1);
        chunks.push(decodePdfString(inner));
      }
      chunks.push("\n");
    }

    const tjArrayMatches = content.match(/\[([\s\S]*?)\]\s*TJ/g);
    if (tjArrayMatches) {
      for (const arr of tjArrayMatches) {
        const parts = arr.match(/\((?:\\.|[^\\()])*\)/g) || [];
        const line = parts.map((p) => decodePdfString(p.slice(1, -1))).join("");
        if (line.trim()) chunks.push(line);
      }
      chunks.push("\n");
    }
  }

  const combined = chunks.join(" ").replace(/[ \t]+\n/g, "\n").trim();
  if (combined.length > 20) return combined;

  // Fallback para PDFs com texto plano não comprimido
  return rawLatin.replace(/[^\x20-\x7E\xC0-\xFF\n]/g, " ");
}

async function parseExcelBuffer(buffer: Buffer): Promise<ParsedImportItem[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const rows: string[][] = [];
  sheet.eachRow((row) => {
    const values = (row.values as unknown[]).slice(1).map((cell) => {
      if (cell && typeof cell === "object" && "text" in (cell as Record<string, unknown>)) {
        return normalizeText((cell as Record<string, unknown>).text);
      }
      if (cell && typeof cell === "object" && "result" in (cell as Record<string, unknown>)) {
        return normalizeText((cell as Record<string, unknown>).result);
      }
      return normalizeText(cell);
    });
    if (values.some((v) => v.length > 0)) {
      rows.push(values);
    }
  });

  if (rows.length === 0) return [];

  const firstRowNorm = rows[0].map(normalizeHeader);
  const findCol = (aliases: string[]) =>
    firstRowNorm.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

  const titleCol = findCol(["titulo", "title", "livro", "book", "nome"]);
  const authorCol = findCol(["autor", "author", "autora"]);
  const pagesCol = findCol(["paginas", "pages", "total_pages", "pag"]);
  const yearCol = findCol(["ano", "year", "lido em"]);
  const statusCol = findCol(["status", "situacao", "estante", "prateleira"]);
  const genreCol = findCol(["genero", "genre", "categoria"]);
  const ratingCol = findCol(["nota", "rating", "avaliacao"]);

  const hasHeader = titleCol >= 0;
  const startIdx = hasHeader ? 1 : 0;
  const effectiveTitleCol = hasHeader ? titleCol : 0;
  const effectiveAuthorCol = hasHeader ? authorCol : rows[0].length > 1 ? 1 : -1;

  const items: ParsedImportItem[] = [];
  for (let i = startIdx; i < rows.length; i++) {
    const row = rows[i];
    const title = normalizeText(row[effectiveTitleCol]);
    if (!title) continue;

    const author = effectiveAuthorCol >= 0 ? normalizeText(row[effectiveAuthorCol]) || undefined : undefined;
    const pages = pagesCol >= 0 ? Number(row[pagesCol]?.replace(/\D/g, "")) || undefined : undefined;
    const yearRaw = yearCol >= 0 ? Number(row[yearCol]?.replace(/\D/g, "")) : undefined;
    const year = yearRaw && yearRaw >= 1900 && yearRaw <= 2100 ? yearRaw : undefined;
    const status = statusCol >= 0 ? normalizeStatus(row[statusCol]) : undefined;
    const genre = genreCol >= 0 ? normalizeText(row[genreCol]) || undefined : undefined;
    const ratingRaw = ratingCol >= 0 ? Number(row[ratingCol]?.replace(",", ".")) : undefined;
    const rating = ratingRaw && !isNaN(ratingRaw) ? Math.min(5, Math.max(0, ratingRaw)) : undefined;

    items.push({
      title,
      author,
      pages,
      year,
      status: status || "planejado",
      genre,
      rating,
    });
  }

  return items;
}

export async function POST(request: Request) {
  try {
    await requireMember(request);
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Envie um arquivo PDF, CSV ou Excel (.xlsx)." }, { status: 400 });
    }

    const fileName = file.name || "estante";
    const ext = fileName.split(".").pop()?.toLowerCase() || "";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let items: ParsedImportItem[] = [];

    if (ext === "csv" || ext === "txt") {
      const text = buffer.toString("utf-8");
      items = parseSkoobOrGenericCsv(text);
      if (items.length === 0) {
        items = parsePlainLines(text);
      }
    } else if (ext === "xlsx" || ext === "xls") {
      items = await parseExcelBuffer(buffer);
    } else if (ext === "pdf") {
      const extractedText = extractTextFromPdfBuffer(buffer);
      items = parseSkoobOrGenericCsv(extractedText);
      if (items.length === 0) {
        items = parsePlainLines(extractedText);
      }
    } else {
      return NextResponse.json(
        { error: "Formato não suportado. Use .pdf, .csv, .xlsx ou .txt." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      fileName,
      items: items.slice(0, 500),
      total: items.length,
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao processar arquivo de estante:", error);
    return NextResponse.json(
      { error: "Não foi possível ler os livros deste arquivo. Tente CSV ou Excel (.xlsx) se o PDF for imagem." },
      { status: 500 }
    );
  }
}
