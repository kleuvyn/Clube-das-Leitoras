import assert from 'node:assert/strict';
import test from 'node:test';
import { diaBrasilia, periodoPaginas, pontosComentario } from './paginas-periodo';

test('temporada começa em 2027 e muda à meia-noite de Brasília', () => {
  assert.deepEqual(periodoPaginas(new Date('2027-01-01T02:59:59Z')), { inicio: '2027-01-01', fim: '2028-01-01' });
  assert.deepEqual(periodoPaginas(new Date('2028-01-01T02:59:59Z')), { inicio: '2027-01-01', fim: '2028-01-01' });
  assert.deepEqual(periodoPaginas(new Date('2028-01-01T03:00:00Z')), { inicio: '2028-01-01', fim: '2029-01-01' });
});

test('comentários pontuam mais no último domingo, exceto em dezembro', () => {
  assert.equal(pontosComentario(new Date('2027-01-31T12:00:00Z')), 10);
  assert.equal(pontosComentario(new Date('2027-01-24T12:00:00Z')), 5);
  assert.equal(pontosComentario(new Date('2027-02-28T12:00:00Z')), 10);
  assert.equal(pontosComentario(new Date('2027-12-26T12:00:00Z')), 5);
  assert.equal(diaBrasilia(new Date('2027-02-01T02:59:59Z')), '2027-01-31');
  assert.equal(pontosComentario(new Date('2027-02-01T02:59:59Z')), 10);
  assert.equal(pontosComentario(new Date('2027-02-01T03:00:00Z')), 5);
});
