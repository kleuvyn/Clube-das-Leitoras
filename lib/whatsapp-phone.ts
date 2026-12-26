export function normalizeWhatsAppPhone(value?: string | null) {
  let digits = (value ?? '').split('@')[0].split(':')[0].replace(/\D/g, '');
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  return digits.length === 10 || digits.length === 11 ? digits : '';
}
