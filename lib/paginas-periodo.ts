export function diaBrasilia(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function periodoPaginas(date = new Date()) {
  const ano = Math.max(2027, Number(diaBrasilia(date).slice(0, 4)));
  return { inicio: `${ano}-01-01`, fim: `${ano + 1}-01-01` };
}

export function pontosComentario(date = new Date()): number {
  const [ano, mes, dia] = diaBrasilia(date).split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  const ultimoDomingo = mes !== 12 && data.getUTCDay() === 0 && dia + 7 > new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return ultimoDomingo ? 10 : 5;
}
