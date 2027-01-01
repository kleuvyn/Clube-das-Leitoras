import { NextResponse } from "next/server";
import JSZip from "jszip";
import { PDFParse } from "pdf-parse";
import { isAuthError, requireMember } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface ChapterData {
  title: string;
  paragraphs: string[];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function splitPageTextToParagraphs(pageText: string): string[] {
  const normalized = pageText.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ").trim();
  if (!normalized) return [];

  // Junta linhas quebradas no meio de frases, preservando parágrafos reais
  const rawBlocks = normalized.split(/\n{2,}/);
  const paragraphs: string[] = [];

  for (const block of rawBlocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    let current = "";
    for (const line of lines) {
      // Ignora número de página isolado
      if (/^\d{1,4}$/.test(line)) continue;

      if (!current) {
        current = line;
      } else if (/[.!?:»”"…]$/.test(current) && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ“"0-9—–-]/.test(line)) {
        paragraphs.push(current);
        current = line;
      } else if (current.endsWith("-")) {
        current = current.slice(0, -1) + line;
      } else {
        current += " " + line;
      }
    }
    if (current.trim()) paragraphs.push(current.trim());
  }

  return paragraphs;
}

function buildChaptersFromPages(pagesText: string[], bookTitle: string): ChapterData[] {
  const chapterHeadingRegex = /^(cap[íi]tulo|chapter|parte|part|pr[óo]logo|ep[íi]logo)\b[\s\dIVXLCM.:–-]*/i;
  const detected: ChapterData[] = [];
  let currentChapter: ChapterData | null = null;

  for (let i = 0; i < pagesText.length; i++) {
    const paras = splitPageTextToParagraphs(pagesText[i]);
    if (paras.length === 0) continue;

    for (const p of paras) {
      if (p.length <= 85 && chapterHeadingRegex.test(p)) {
        if (currentChapter && currentChapter.paragraphs.length > 0) {
          detected.push(currentChapter);
        }
        currentChapter = { title: p, paragraphs: [] };
      } else {
        if (!currentChapter) {
          currentChapter = { title: `Início`, paragraphs: [] };
        }
        currentChapter.paragraphs.push(p);
      }
    }
  }

  if (currentChapter && currentChapter.paragraphs.length > 0) {
    detected.push(currentChapter);
  }

  // Se detectou capítulos reais (mais de 1), usa-os
  if (detected.length > 1) {
    return detected;
  }

  // Caso contrário, agrupa páginas em seções confortáveis (~8 páginas por capítulo)
  const allParagraphs = pagesText.flatMap(splitPageTextToParagraphs);
  if (allParagraphs.length === 0) return [];

  const chunkSize = 35;
  const grouped: ChapterData[] = [];
  for (let i = 0; i < allParagraphs.length; i += chunkSize) {
    grouped.push({
      title: grouped.length === 0 ? bookTitle : `Parte ${grouped.length + 1}`,
      paragraphs: allParagraphs.slice(i, i + chunkSize),
    });
  }
  return grouped;
}

async function generateEpubBase64(bookTitle: string, chapters: ChapterData[]): Promise<string> {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const manifestItems = chapters
    .map(
      (_, i) =>
        `    <item id="chap${i + 1}" href="chapter_${i + 1}.xhtml" media-type="application/xhtml+xml"/>`
    )
    .join("\n");

  const spineItems = chapters.map((_, i) => `    <itemref idref="chap${i + 1}"/>`).join("\n");

  const navPoints = chapters
    .map(
      (ch, i) => `    <navPoint id="navPoint-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${escapeXml(ch.title)}</text></navLabel>
      <content src="chapter_${i + 1}.xhtml"/>
    </navPoint>`
    )
    .join("\n");

  zip.file(
    "OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(bookTitle)}</dc:title>
    <dc:language>pt</dc:language>
    <dc:identifier id="BookId">urn:uuid:clube-${Date.now()}</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
${manifestItems}
  </manifest>
  <spine toc="ncx">
${spineItems}
  </spine>
</package>`
  );

  zip.file(
    "OEBPS/toc.ncx",
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:clube-book"/>
  </head>
  <docTitle><text>${escapeXml(bookTitle)}</text></docTitle>
  <navMap>
${navPoints}
  </navMap>
</ncx>`
  );

  chapters.forEach((ch, i) => {
    const bodyHtml = ch.paragraphs.map((p) => `    <p>${escapeXml(p)}</p>`).join("\n");
    zip.file(
      `OEBPS/chapter_${i + 1}.xhtml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>${escapeXml(ch.title)}</title>
</head>
<body>
  <h1>${escapeXml(ch.title)}</h1>
${bodyHtml}
</body>
</html>`
    );
  });

  return zip.generateAsync({ type: "base64" });
}

export async function POST(request: Request) {
  let parser: PDFParse | null = null;
  try {
    await requireMember(request);
    const formData = await request.formData();
    const file = formData.get("file");
    const customTitle = String(formData.get("title") || "").trim();

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Envie um arquivo PDF válido." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    parser = new PDFParse({ data: buffer });
    const parsed = await parser.getText();

    const bookTitle =
      customTitle ||
      file.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").trim() ||
      "Livro convertido";

    const pagesText =
      Array.isArray(parsed.pages) && parsed.pages.length > 0
        ? parsed.pages.map((p) => p.text || "")
        : [parsed.text || ""];

    const chapters = buildChaptersFromPages(pagesText, bookTitle);

    if (chapters.length === 0) {
      return NextResponse.json({
        scanned: true,
        title: bookTitle,
        totalPages: parsed.total || pagesText.length || 0,
        chapters: [],
      });
    }

    const epubBase64 = await generateEpubBase64(bookTitle, chapters);

    return NextResponse.json({
      scanned: false,
      title: bookTitle,
      totalPages: parsed.total || pagesText.length,
      chapters,
      epubBase64,
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Erro ao converter PDF para EPUB:", error);
    return NextResponse.json(
      { error: "Não foi possível converter o PDF para EPUB." },
      { status: 500 }
    );
  } finally {
    await parser?.destroy().catch(() => {});
  }
}
