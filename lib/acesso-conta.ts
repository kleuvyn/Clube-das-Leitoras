export function statusRestringeAcesso(status: string | null) {
  const normalizado = (status ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return ['bloqueada', 'bloqueado', 'bloqueda', 'excluida', 'excluido'].includes(normalizado);
}

export function contaPodeAcessar(conta: { active: boolean | null; status: string | null }) {
  return conta.active !== false && !statusRestringeAcesso(conta.status);
}
