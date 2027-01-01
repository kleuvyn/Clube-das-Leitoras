import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSkoobOrGenericCsv } from './calendario-import-parsers';

test('parseSkoobOrGenericCsv mantém resenhas com quebras de linha no mesmo livro', () => {
  const csv = [
    'Título;Autor;Páginas;Nota;Resenha;Status',
    '"Dom Casmurro";"Machado de Assis";256;5;"Primeiro parágrafo da resenha.\n\nSegundo parágrafo da resenha; com ponto e vírgula.";"Lido"',
    '"A Hora da Estrela";"Clarice Lispector";88;4.5;"Resenha curta";"Quero Ler"',
  ].join('\n');

  const items = parseSkoobOrGenericCsv(csv);

  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Dom Casmurro');
  assert.equal(items[0].author, 'Machado de Assis');
  assert.equal(items[0].pages, 256);
  assert.equal(items[0].rating, 5);
  assert.equal(
    items[0].review,
    'Primeiro parágrafo da resenha.\n\nSegundo parágrafo da resenha; com ponto e vírgula.'
  );
  assert.equal(items[0].status, 'lido');

  assert.equal(items[1].title, 'A Hora da Estrela');
  assert.equal(items[1].status, 'planejado');
});
