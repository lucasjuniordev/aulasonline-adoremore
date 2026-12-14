// Sons gravados (public/sons) e o Confere o acorde (public/aluno/acorde.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { paginaJogos, paginaFerramentas } from '../src/aluno.js';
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

test('crédito do violão só onde o violão toca; Conferir no instrumento dentro de Acordes, só nos módulos com acordes', () => {
  for (const m of NOMES_MODULOS) {
    const aluno = { id: 1, nome: 'Teste', login: 't', modulo: m };
    const j = paginaJogos(aluno), f = paginaFerramentas(aluno);
    for (const h of [j, f]) {
      assert.match(h, /<script src="\/aluno\/sons\.js" defer>/, m);
      if (m === 'Violão') assert.match(h, /class="creditos">Sons do violão:.*quartertone.*CC BY 4\.0/, m);
      else assert.doesNotMatch(h, /class="creditos"/, m);
    }
    const temAcordes = Boolean(MODULOS[m].acordes || MODULOS[m].acordesTeclado);
    assert.equal(/data-confere/.test(f), temAcordes, `${m}: Conferir no instrumento`);
    if (temAcordes) {
      assert.match(f, /<script src="\/aluno\/acorde\.js" defer>/);
      assert.match(f, /<section class="cartao ferramenta" id="acordes" data-confere>/);
      assert.match(f, /data-confere-ligar>Conferir no instrumento</);
      assert.match(f, /<label class="desenho-opcao"><input type="radio" name="confere-acorde"/); // o desenho do acorde é a opção
      for (const [cifra] of MODULOS[m].acordes || MODULOS[m].acordesTeclado) assert.match(f, new RegExp(`name="confere-acorde" value="${cifra}"`), `${m}: ${cifra}`);
      assert.match(f, /Nada é gravado/);
    }
  }
});

test('Confere o acorde: notas de cada cifra e reconhecimento pelo croma', () => {
  const janela = { document: { querySelector: () => null } };
  vm.runInNewContext(readFileSync('public/aluno/acorde.js', 'utf8'), { window: janela, document: janela.document, addEventListener() {} });
  const A = janela.ACORDE;
  assert.deepEqual([...A.notasDe('C').tons], [0, 4, 7]);
  assert.deepEqual([...A.notasDe('Am').tons], [9, 0, 4]);
  assert.deepEqual([...A.notasDe('Bb').tons], [10, 2, 5]);
  assert.deepEqual([...A.notasDe('F#m').tons], [6, 9, 1]);
  assert.deepEqual([...A.notasDe('E5').tons], [4, 11]);
  assert.equal(A.notasDe('X9'), null);
  assert.equal(A.nomeDe('Em'), 'Mi menor');
  assert.equal(A.nomeDe('G5'), 'Sol com quinta');
  // croma de mentira: as notas do acorde fortes, um pouco de tudo o mais
  const croma = (tons, grave) => { const c = new Array(12).fill(0.02); tons.forEach((t, i) => { c[t] += i === 0 ? 0.35 : 0.25; }); const s = c.reduce((x, y) => x + y); return { c: c.map((x) => x / s), grave }; };
  for (const cifra of ['C', 'G', 'D', 'Em', 'Am', 'Dm', 'F', 'Bm', 'A', 'E']) {
    const a = A.notasDe(cifra);
    assert.equal(A.reconhecer(croma(a.tons, a.raiz)).cifra, cifra, cifra);
  }
  const todos = [...new Set(['E5', 'G5', 'A5', ...A.TODOS])];
  assert.equal(A.reconhecer(croma([4, 11], 4), todos).cifra, 'E5'); // só raiz e quinta: com quinta
  assert.equal(A.reconhecer(croma([4, 8, 11], 4), todos).cifra, 'E'); // com a terça maior: Mi maior
  // espectro de verdade (em dB), com os harmônicos de um Sol maior em cordas: G2 B2 D3 G3 B3 G4
  const sr = 44100, n = 16384, db = new Float32Array(n / 2).fill(-140);
  for (const m of [43, 47, 50, 55, 59, 67]) for (let h = 1; h <= 6; h++) {
    const f = 440 * 2 ** ((m - 69) / 12) * h, i = Math.round(f / (sr / n));
    if (i < db.length - 1) { db[i] = Math.max(db[i], -20 - 9 * (h - 1)); db[i - 1] = Math.max(db[i - 1], -32 - 9 * (h - 1)); db[i + 1] = Math.max(db[i + 1], -32 - 9 * (h - 1)); }
  }
  const cr = A.croma(db, sr, n);
  assert.equal(cr.grave, 7, 'a nota mais grave é Sol');
  assert.equal(A.reconhecer(cr).cifra, 'G');
});
