import assert from 'node:assert/strict';
import test from 'node:test';
import { missaoColetiva, progressoColetivo } from './missoes-coletivas';

test('60 semanas têm missões compartilhadas, distintas e sem repetição após o esgotamento', () => {
  const inicio = Date.parse('2027-01-04T12:00:00Z');
  const ids = new Set<string>();
  for (let semana = 0; semana < 60; semana++) {
    const data = new Date(inicio + semana * 7 * 86400000);
    const segunda = missaoColetiva(data);
    const domingo = missaoColetiva(new Date(data.getTime() + 6 * 86400000));
    assert.ok(segunda.missao);
    assert.equal(domingo.missao?.id, segunda.missao.id);
    ids.add(segunda.missao.id);
  }
  assert.equal(ids.size, 60);
  assert.equal(missaoColetiva(new Date('2027-01-01T12:00:00Z')).missao, null);
  const esgotadas = missaoColetiva(new Date(inicio + 60 * 7 * 86400000));
  assert.equal(esgotadas.missao, null);
  assert.equal(esgotadas.encerradas, true);
});

test('progresso conta referências e dias distintos, não repetições', () => {
  const data = Date.parse('2027-01-04T12:00:00Z');
  const missao = Array.from({ length: 60 }, (_, i) => missaoColetiva(new Date(data + i * 7 * 86400000)).missao)
    .find((item) => item?.objetivos.some((objetivo) => objetivo.indicador === 'comentarios' && objetivo.quantidade === 2));
  assert.ok(missao);
  const eventos = Array.from({ length: 4 }, () => ({ tipo: 'comentario', referencia: 'blog:1', dia_ref: '2027-01-04' }));
  const progresso = progressoColetivo(missao, eventos).find((item) => item.indicador === 'comentarios');
  assert.equal(progresso?.atual, 1);
});
