// Sons gravados (public/sons), usados no Ver e ouvir das aulas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { NOMES_MODULOS, MODULOS } from '../src/conteudo.js';

test('bancos de som: cada nota e peça tem .ogg e .m4a, e cobrem o alcance de cada instrumento', () => {
  const b = JSON.parse(readFileSync('public/sons/bancos.json', 'utf8'));
  assert.deepEqual(Object.keys(b).sort(), ['baixo', 'bateria', 'guitarra', 'piano', 'violao']);
  for (const [nome, banco] of Object.entries(b)) {
    const arquivos = banco.notas ? Object.keys(banco.notas) : banco.pecas;
    for (const a of arquivos) for (const ext of ['ogg', 'm4a']) assert.ok(existsSync(`public/sons/${nome}/${a}.${ext}`), `${nome}/${a}.${ext}`);
    if (banco.notas) {
      const n = Object.keys(banco.notas).map(Number);
      for (const c of Object.values(banco.notas)) assert.ok(Math.abs(c) <= 50, `${nome}: correção de afinação grande demais`);
      // sem buraco maior que 4 semitons: cada nota é afinada a partir de uma gravação a no máximo 2 semitons
      for (let i = 1; i < n.length; i++) assert.ok(n[i] - n[i - 1] <= 4, `${nome}: buraco entre ${n[i - 1]} e ${n[i]}`);
    }
  }
  const alcance = (nome) => [Math.min(...Object.keys(b[nome].notas).map(Number)), Math.max(...Object.keys(b[nome].notas).map(Number))];
  assert.ok(alcance('violao')[0] <= 40 && alcance('violao')[1] >= 76, 'violão: do Mi grave à 12ª casa da 1ª corda');
  assert.ok(alcance('baixo')[0] <= 28 && alcance('baixo')[1] >= 55, 'baixo: do Mi grave em diante');
  assert.ok(alcance('piano')[0] <= 48 && alcance('piano')[1] >= 84, 'piano: as oitavas do teclado virtual e dos jogos');
  for (const p of ['bumbo', 'caixa', 'chimbal', 'prato', 'tom']) assert.ok(b.bateria.pecas.includes(p), p); // as peças que os jogos usam
  const creditos = readFileSync('public/sons/CREDITOS.md', 'utf8');
  for (const nome of Object.keys(b)) assert.match(creditos, new RegExp(`\`${nome}/\``));
});

