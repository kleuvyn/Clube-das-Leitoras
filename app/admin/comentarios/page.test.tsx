import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ComentariosAdmin from './page';
import ResenhasAdmin from '../resenhas/page';

test('a moderação continua disponível sem a gestão de resenhas', () => {
  const html = renderToStaticMarkup(<ComentariosAdmin />);
  assert.match(html, /Bate-Papo das/);
  assert.match(html, /Filtro de Palavras Ofensivas/);
  assert.doesNotMatch(html, /Publicar Resenha|Resenhas Publicadas/);
});

test('o endereço antigo leva para a moderação', () => {
  assert.throws(ResenhasAdmin, (error: unknown) =>
    typeof error === 'object' && error !== null && 'digest' in error &&
    typeof error.digest === 'string' && error.digest.includes(';/admin/comentarios;'),
  );
});
