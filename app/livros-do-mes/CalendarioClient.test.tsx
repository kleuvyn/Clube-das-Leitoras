import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CalendarioClient, { type RodaLiteraria } from './CalendarioClient';

test('a linha do tempo começa no ano atual mesmo sem livros novos', () => {
  const livroAnterior: RodaLiteraria = {
    id: 'anterior', mes: 'Dezembro', num: 12, ano: 2026,
    livro: 'Livro anterior', autora: 'Autora', foto: null, sinopse: '',
    tag: '', confirmado: true,
  };
  const html = renderToStaticMarkup(
    <CalendarioClient livros={[livroAnterior]} ativoInicial={null} anoAtual={2027} mesAtual={1} />,
  );
  assert.match(html, /Linha do Tempo dos Livros Lidos/);
  assert.match(html, /Ainda não há livros cadastrados para 2027/);
  assert.match(html, />2026<\/span>/);
  assert.doesNotMatch(html, /Livro anterior/);
});

test('a linha do tempo aparece mesmo sem livros cadastrados', () => {
  const html = renderToStaticMarkup(
    <CalendarioClient livros={[]} ativoInicial={null} anoAtual={2027} mesAtual={1} />,
  );
  assert.match(html, /Linha do Tempo dos Livros Lidos/);
  assert.match(html, /Ainda não há livros cadastrados para 2027/);
});
