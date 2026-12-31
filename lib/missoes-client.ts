import { toast } from 'sonner';

export async function registrarVisitaMissao(referencia: string) {
  try {
    const response = await fetch(referencia, {
      method: 'HEAD',
      cache: 'no-store',
      headers: { 'X-Missao-Visita': '1' },
    });
    if (response.status === 401) return;
    if (!response.ok) throw new Error('Não foi possível registrar a atividade da missão.');
    if (response.headers.get('X-Missoes-Concluidas') === '1') {
      toast.success('Missão concluída! Suas Páginas Literárias foram atualizadas.');
      window.dispatchEvent(new Event('missoes:atualizadas'));
    }
  } catch (error) {
    console.error('[missoes] Erro ao registrar atividade:', error);
    toast.error('Não foi possível registrar a atividade da missão.');
  }
}
