// Sorteio sem repetição dos jogos (public/aluno/jogos.js): nada se repete até todos os itens saírem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const carregar = () => {
  const window = {};
  vm.runInNewContext(readFileSync(new URL('../public/aluno/jogos.js', import.meta.url), 'utf8'), { window, document: {} });
  return window.MUSICA;
};

test('a sacola tira cada item uma vez antes de repetir', () => {
  const { tira } = carregar();
  const lista = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
  for (let rodada = 0; rodada < 20; rodada++) {
    const saiu = Array.from({ length: 7 }, () => tira('notas', lista));
    assert.deepEqual([...saiu].sort(), [...lista].sort());
  }
});

test('ao encher de novo, o primeiro não é o último que saiu', () => {
  const { tira } = carregar();
  const lista = [1, 2, 3];
  let antes = null;
  for (let k = 0; k < 300; k++) { const x = tira('tres', lista); assert.notEqual(x, antes); antes = x; }
});

test('zerar as sacolas devolve todos os itens', () => {
  const { tira, zerarSacolas } = carregar();
  const lista = ['a', 'b', 'c', 'd'];
  tira('z', lista); tira('z', lista);
  zerarSacolas();
  assert.deepEqual(Array.from({ length: 4 }, () => tira('z', lista)).sort(), lista);
});

test('o gerador de letras passa pelas 7 notas em 7 perguntas', () => {
  const { GERADORES } = carregar();
  const vistas = new Set();
  for (let k = 0; k < 7; k++) {
    const q = GERADORES.letras();
    vistas.add(q.p.match(/<b>(.+?)<\/b>/)[1]);
  }
  assert.equal(vistas.size, 7);
});

test('fases 1, 2, 3 e partes: perguntas válidas e cobertura', async () => {
  const { GERADORES, zerarSacolas } = carregar();
  const { trilhaDo, PARTES, FRASES_RMH } = await import('../src/jogos.js');
  const { MODULOS } = await import('../src/conteudo.js');
  const valida = (q, nome) => {
    if (q.tipo === 'ordem') assert.ok(q.itens.length >= 4 && q.resposta, nome);
    else if (q.tipo === 'pares') assert.equal(new Set(q.pares.map((x) => x[0])).size, 4, nome);
    else if (q.tipo === 'alvo') assert.ok(q.figura.includes(`data-alvo="${q.certa}"`), nome);
    else if (q.tipo === 'tecla') assert.ok(q.multi?.length || (q.pc >= 0 && q.pc < 12), nome);
    else assert.ok(q.opcoes[q.certa] !== undefined && new Set(q.opcoes).size === q.opcoes.length, nome);
  };
  for (const m of ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Bateria']) {
    for (const f of trilhaDo(m).fases.filter((x) => x.roteiro || x.mistura)) {
      if (f.mistura) { for (const tipos of f.mistura) for (const t of tipos) assert.ok(GERADORES[t], `${m} desafio: ${t}`); continue; }
      for (let r = 0; r < 30; r++) {
        zerarSacolas();
        const dados = { cordas: f.cordas || MODULOS[m].cordas, partes: f.partes, frases: FRASES_RMH };
        const qs = f.roteiro.map((g) => GERADORES[g](dados));
        for (const q of qs) assert.ok(q.explica && q.p, `${m} ${f.id}: ${q.p}`);
        qs.forEach((q, k) => valida(q, `${m} ${f.id} ${f.roteiro[k]}`));
        if (f.partes) {
          // Todas as partes aparecem (a fase tem pelo menos uma pergunta por parte).
          const nomes = new Set(PARTES[m].partes.map((x) => x[1]));
          const vistas = new Set(qs.flatMap((q) => (q.pares ? q.pares.map((x) => x[0]) : [q.resposta || q.opcoes?.[q.certa]])).filter((x) => nomes.has(x)));
          assert.equal(vistas.size, nomes.size, `${m} partes: faltou ${[...nomes].filter((x) => !vistas.has(x))}`);
        }
        if (f.id === 'a1-cordas') {
          const n = f.cordas.length, alvo = qs.filter((q, k) => ['cordas', 'corda-toque'].includes(f.roteiro[k]));
          assert.equal(alvo.length, n);
        }
      }
    }
  }
});

test('"depois do Si" volta para o Dó e "antes da letra A" é G', () => {
  const { GERADORES, zerarSacolas } = carregar();
  for (let r = 0; r < 60; r++) {
    zerarSacolas();
    const q = GERADORES.depois();
    const alvo = q.p.match(/<b>(.+?)<\/b>/)[1];
    if (alvo === 'Si') assert.equal(q.opcoes[q.certa], 'Dó');
    const l = GERADORES['antes-letra']();
    if (l.p.includes('<b>A</b>')) assert.equal(l.opcoes[l.certa], 'G');
  }
});

test('aula 2: notas soletradas certo, sinais do caderno e trilha por aula', async () => {
  const { GERADORES, zerarSacolas } = carregar();
  const { trilhaDo } = await import('../src/jogos.js');
  const esperado = { 'C': 'Dó, Mi, Sol', 'D': 'Ré, Fá#, Lá', 'E': 'Mi, Sol#, Si', 'A': 'Lá, Dó#, Mi', 'Am': 'Lá, Dó, Mi', 'Dm': 'Ré, Fá, Lá', 'Bm': 'Si, Ré, Fá#', 'F': 'Fá, Lá, Dó' };
  const soma = { C7: 'Lá#', G7: 'Fá', D7: 'Dó', E7: 'Ré', A7: 'Sol', C9: 'Ré', E9: 'Fá#', A9: 'Si' };
  // só sustenido: nenhuma resposta ou alternativa com bemol
  for (let r = 0; r < 60; r++) for (const g of ['triade', 'triade-m', 'numero']) { const x = GERADORES[g](); assert.ok(!/♭/.test(x.opcoes.join(' ') + x.explica), `${g}: ${x.p}`); }
  for (let r = 0; r < 80; r++) {
    zerarSacolas();
    const t = GERADORES.triade(), c = t.p.match(/<b>(.+?)<\/b>/)[1];
    if (esperado[c]) assert.equal(t.opcoes[t.certa], esperado[c], c);
    const n = GERADORES.numero(), cn = n.p.match(/<b>(.+?)<\/b>/)[1];
    if (soma[cn]) assert.equal(n.opcoes[n.certa], soma[cn], cn);
    const d = GERADORES.distancia(), [a, b] = [...d.p.matchAll(/<b>(.+?)<\/b>/g)].map((x) => x[1]);
    if ((a === 'E' && b === 'F') || (a === 'B' && b === 'C')) assert.equal(d.opcoes[d.certa], '◡ meio tom');
    if (a === 'C' && b === 'D') assert.equal(d.opcoes[d.certa], 'V 1 tom');
    if (a === 'C' && b === 'E') assert.equal(d.opcoes[d.certa], 'Λ mais de 1 tom');
  }
  for (const m of ['Violão', 'Guitarra', 'Baixo', 'Teclado']) {
    const t = trilhaDo(m);
    assert.deepEqual(t.aulas.map((a) => a.n), [1, 2, 3], m);
    assert.ok(t.fases.filter((f) => f.aula === 2).at(-1).desafio, m);
    assert.ok(t.fases.every((f) => f.aula === Number(f.id[1])), m);
  }
  assert.deepEqual(trilhaDo('Bateria').aulas.map((a) => a.n), [1, 3]); // na aula 2 a bateria repetiu a 1; a 3 foi com a turma toda
});

test('aula 3: acordes difíceis soletrados certo, sem bemol, e ao subir ou descer só a letra anda', () => {
  const { GERADORES, zerarSacolas } = carregar();
  const notas = { B: 'Si, Ré#, Fá#', 'F#': 'Fá#, Lá#, Dó#', 'F#m': 'Fá#, Lá, Dó#', 'C#m': 'Dó#, Mi, Sol#', 'G#m': 'Sol#, Si, Ré#', 'D#m': 'Ré#, Fá#, Lá#',
    Am7: 'Lá, Dó, Mi, Sol', Em7: 'Mi, Sol, Si, Ré', Bm7: 'Si, Ré, Fá#, Lá', 'F#m7': 'Fá#, Lá, Dó#, Mi', 'C#m7': 'Dó#, Mi, Sol#, Si', G7: 'Sol, Si, Ré, Fá', D7: 'Ré, Fá#, Lá, Dó', E7: 'Mi, Sol#, Si, Ré', A7: 'Lá, Dó#, Mi, Sol', B7: 'Si, Ré#, Fá#, Lá',
    C9: 'Dó, Mi, Sol, Ré', D9: 'Ré, Fá#, Lá, Mi', E9: 'Mi, Sol#, Si, Fá#', G9: 'Sol, Si, Ré, Lá', A9: 'Lá, Dó#, Mi, Si' };
  const comuns = { C: 'Dó e Mi', G: 'Sol e Si', D: 'Ré e Fá#', A: 'Lá e Dó#', E: 'Mi e Sol#' };
  const sobe = { 'Em7|subindo|1 tom': 'F#m7', 'Em7|subindo|meio tom': 'Fm7', 'B7|subindo|meio tom': 'C7', 'C9|descendo|meio tom': 'B9', 'F|descendo|1 tom': 'D#', 'F#m|descendo|1 tom': 'Em', 'Bm|subindo|1 tom': 'C#m' };
  const seqs = { 'G, D, Em, C|1 tom': 'A, E, F#m, D', 'C, G, Am, F|1 tom': 'D, A, Bm, G', 'E, B, C#m, A|meio tom': 'F, C, Dm, A#' };
  const negritos = (x) => [...x.p.matchAll(/<b>(.+?)<\/b>/g)].map((y) => y[1]), certa = (x) => x.opcoes[x.certa];
  const vistos = new Set();
  for (let r = 0; r < 400; r++) {
    const [t, f, d, i, p, c, s, q, x] = ['triade-dificil', 'quatro-notas', 'detetive', 'intruso', 'papel', 'comum', 'sobe-cifra', 'sobe-seq', 'raiox'].map((g) => GERADORES[g]());
    for (const y of [t, f]) assert.equal(certa(y), notas[negritos(y)[0]], y.p);
    assert.equal(negritos(d)[0], notas[certa(d)], d.p);
    const doAcorde = notas[negritos(i)[1]].split(', ');
    assert.deepEqual([...i.opcoes].filter((o) => !doAcorde.includes(o)), [certa(i)], i.p);
    assert.equal(notas[negritos(p)[0]].split(', ')[p.certa], negritos(p)[1], p.p);
    assert.equal(certa(c), comuns[negritos(c)[0]], c.p);
    const ks = `${negritos(s)[0]}|${s.p.includes('subindo') ? 'subindo' : 'descendo'}|${negritos(s)[1]}`, kq = negritos(q).join('|');
    if (sobe[ks]) { assert.equal(certa(s), sobe[ks], ks); vistos.add(ks); }
    if (seqs[kq]) { assert.equal(certa(q), seqs[kq], kq); vistos.add(kq); }
    for (const y of [t, f, d, i, p, c, s, q, x]) { assert.equal(new Set(y.opcoes).size, 4, y.p); assert.ok(!/♭/.test(y.opcoes.join(' ') + y.explica), y.p); }
    if (Math.random() < 0.1) zerarSacolas(); // mistura os sorteios (sentido e tamanho andam juntos dentro da sacola)
  }
  assert.equal(vistos.size, Object.keys(sobe).length + Object.keys(seqs).length, 'algum caso não saiu no sorteio');
});
