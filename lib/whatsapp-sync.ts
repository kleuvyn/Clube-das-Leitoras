export interface WhatsAppSuspensionCandidate {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
}

export function buildSuspensionReason(
  phone: string | null | undefined,
  importedCount: number,
) {
  return `Telefone cadastrado (${phone || 'não informado'}) não encontrado entre os ${importedCount} números da lista do WhatsApp.`;
}

export function selectAccountsForSuspension<T extends WhatsAppSuspensionCandidate>(
  removidas: T[],
  selectedIds?: string[],
) {
  if (!selectedIds) {
    return {
      aSuspender: removidas,
      mantidasAtivasCount: 0,
    };
  }

  const selectedSet = new Set(selectedIds);
  const aSuspender = removidas.filter((item) => selectedSet.has(item.id));
  return {
    aSuspender,
    mantidasAtivasCount: removidas.length - aSuspender.length,
  };
}
