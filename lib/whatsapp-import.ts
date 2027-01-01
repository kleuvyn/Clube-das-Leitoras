import { normalizeWhatsAppPhone } from './whatsapp-phone';

const MAX_IMPORT_SIZE = 8 * 1024 * 1024;
const PHONE_PATTERN =
  /(?<!\d)(?:\+?55[\s().-]*)?(?:0[\s().-]*)?\(?\d{2}\)?[\s().-]*(?:9[\s.-]?\d{4}|\d{4,5})[\s.-]?\d{4}(?!\d)/g;

export class WhatsAppImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WhatsAppImportError';
  }
}

function extractPhones(text: string) {
  const phones = new Set<string>();
  for (const match of text.matchAll(PHONE_PATTERN)) {
    const phone = normalizeWhatsAppPhone(match[0]);
    if (phone) phones.add(phone);
  }
  return [...phones];
}

export async function extractWhatsAppPhones(file: File) {
  if (file.size === 0) {
    throw new WhatsAppImportError('O arquivo está vazio.');
  }
  if (file.size > MAX_IMPORT_SIZE) {
    throw new WhatsAppImportError('O arquivo deve ter no máximo 8 MB.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const extension = file.name.toLowerCase().split('.').pop();
  let text: string;

  try {
    if (extension === 'xlsx') {
      const excelMod = await import('exceljs');
      const ExcelJS = (excelMod as any).default ?? excelMod;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as any);
      const cells: string[] = [];

      workbook.eachSheet((worksheet: any) => {
        const sheetName = String(worksheet.name || '')
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (sheetName === 'excluidas e inativas') {
          return;
        }
        worksheet.eachRow((row: any) => {
          row.eachCell((cell: any) => {
            if (cell.text) cells.push(cell.text);
            if (typeof cell.value === 'number') cells.push(String(cell.value));
          });
        });
      });
      text = cells.join('\n');
    } else if (extension === 'docx') {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (extension === 'pdf') {
      const { PDFParse } = await import('pdf-parse');
      let parser: InstanceType<typeof PDFParse> | null = null;
      try {
        parser = new PDFParse({ data: buffer });
        const parsed = await parser.getText();
        text = parsed.text || '';
      } finally {
        if (parser && typeof parser.destroy === 'function') {
          await parser.destroy().catch(() => undefined);
        }
      }
    } else {
      throw new WhatsAppImportError('Formato não aceito. Envie um arquivo .xlsx, .docx ou .pdf.');
    }
  } catch (error) {
    if (error instanceof WhatsAppImportError) throw error;
    throw new WhatsAppImportError('Não foi possível ler o arquivo. Confira se ele está íntegro e tente novamente.');
  }

  const phones = extractPhones(text);
  if (phones.length === 0) {
    throw new WhatsAppImportError(
      'Não encontrei números com DDD. Inclua telefones brasileiros completos, com DDD, no arquivo.',
    );
  }
  if (phones.length > 10000) {
    throw new WhatsAppImportError('O arquivo contém mais de 10.000 telefones.');
  }

  return phones;
}
