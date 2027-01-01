export function normalizeWhatsAppPhone(value?: string | null) {
  let digits = (value ?? '').split('@')[0].split(':')[0].replace(/\D/g, '');
  if ((digits.length === 13 || digits.length === 14) && digits.startsWith('550')) {
    digits = digits.slice(3);
  } else if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  } else if ((digits.length === 11 || digits.length === 12) && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.length === 10 || digits.length === 11 ? digits : '';
}

export function getWhatsAppPhoneVariants(value?: string | null): string[] {
  const digits = normalizeWhatsAppPhone(value);
  if (!digits) return [];

  if (digits.length === 11 && digits[2] === '9' && /^[6-9]$/.test(digits[3])) {
    return [digits, `${digits.slice(0, 2)}${digits.slice(3)}`];
  }
  if (digits.length === 10 && /^[6-9]$/.test(digits[2])) {
    return [digits, `${digits.slice(0, 2)}9${digits.slice(2)}`];
  }
  return [digits];
}

export function getCanonicalWhatsAppPhone(value?: string | null) {
  const digits = normalizeWhatsAppPhone(value);
  if (!digits) return '';
  if (digits.length === 11 && digits[2] === '9' && /^[6-9]$/.test(digits[3])) {
    return `${digits.slice(0, 2)}${digits.slice(3)}`;
  }
  return digits;
}

export function whatsAppPhoneMatches(a?: string | null, b?: string | null) {
  const variantsA = getWhatsAppPhoneVariants(a);
  if (variantsA.length === 0) return false;
  const variantsB = getWhatsAppPhoneVariants(b);
  return variantsA.some((variant) => variantsB.includes(variant));
}
