// Ver e ouvir: a demonstração de cada exercício. O desenho do instrumento acende passo a passo
// e o som toca junto, no andamento do exercício (quem toca é public/aluno/demo.js).
// Passo: { b: tempos que dura, on: [partes do desenho acesas], d: { parte: número do dedo }, s: [sons], r: legenda, e: atraso entre as cordas (batida) }
// Som: { m: nota MIDI, d: duração em s } ou { p: peça da bateria (ou 'palma'), v: volume }.
import { MODULOS, TONICA_BAIXO } from './conteudo.js';
import { NOTA_PT } from './desenho.js';
import { esc } from './comum.js';
import { ico } from './icone.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midiDe = (n) => { const [, l, s, o] = /^([A-G])(#?)(\d)$/.exec(n); return 12 * (Number(o) + 1) + PC[l] + (s ? 1 : 0); };
const repete = (l, n) => Array.from({ length: n }, () => l).flat();

// ---------- Cordas (violão, guitarra, baixo). Corda i: 0 = a mais grossa. ----------
// Mão esquerda: dedos 1 a 4 (o polegar fica atrás do braço). Mão direita: p, i, m, a no violão e no baixo; palheta na guitarra.
export const DEDO_ESQ = { 1: 'indicador', 2: 'médio', 3: 'anelar', 4: 'mínimo' };
const DEDO_DIR = { p: 'polegar', i: 'indicador', m: 'médio', a: 'anelar' };
const esq = (dedo) => `dedo ${dedo} (${DEDO_ESQ[dedo]})`;
const pos = (i, casa) => `c${i}f${casa}`;
const nota = (cordas, i, casa, d = 1.2) => ({ m: midiDe(cordas[i][0]) + casa, d });
// Dedos da mão esquerda em cada acorde, da corda mais grossa para a mais fina ('-' = sem dedo), como nos desenhos das aulas.
const DEDOS_ACORDE = { Em: '-23---', Am: '--231-', C: '-32-1-', G: '21---3', D: '---132', E: '-231--', A: '--123-', Dm: '---231', G5: '13----', A5: '13----', E5: '-1----', 'F#5': '13----', 'A#5': '-13---', E7: '-2-1--', A7: '--1-3-', Am7: '--2-1-', C9: '-32-4-', D4: '---134' };
// Um acorde: casas da mais grossa para a mais fina ('x' não toca).
function acorde(cordas, casas, cifra) {
  const tocadas = [...casas].map((c, i) => [i, c]).filter(([, c]) => c !== 'x').map(([i, c]) => [i, Number(c)]);
  const dedos = DEDOS_ACORDE[cifra] || '';
  const d = Object.fromEntries(tocadas.filter(([i, c]) => c > 0 && /\d/.test(dedos[i])).map(([i, c]) => [pos(i, c), dedos[i]]));
  const usados = [...new Set(Object.values(d))].sort();
  return {
    on: tocadas.flatMap(([i, c]) => [pos(i, c), `c${i}`]), s: tocadas.map(([i, c]) => nota(cordas, i, c, 2)), forma: tocadas.map(([i, c]) => pos(i, c)), d, tocadas,
    mao: usados.length ? `mão esquerda com ${usados.length > 1 ? 'os dedos' : 'o dedo'} ${usados.join(', ').replace(/, (\d)$/, ' e $1')}` : 'mão esquerda solta',
  };
}
const casasDoAcorde = (modulo, cifra) => MODULOS[modulo].acordes?.find((a) => a[0] === cifra)?.[2];

// 1-2-3-4 em cada corda, da mais grossa para a mais fina. dir: o que a mão direita faz na nota k.
const aranha = (cordas, dir) => cordas.flatMap(([, nome, ord], i) => [1, 2, 3, 4].map((c, k) => ({
  b: 1, on: [pos(i, c), `c${i}`], d: { [pos(i, c)]: String(c) }, s: [nota(cordas, i, c)],
  r: `${ord} corda (${nome}), casa ${c}. Mão esquerda: ${esq(c)}. Mão direita: ${dir(k)}`,
})));
const im = (k) => (k % 2 ? 'm (médio)' : 'i (indicador)');
const palheta = (k) => `palheta para ${k % 2 ? 'cima' : 'baixo'}`;
// Monte o acorde: corda por corda e depois todas juntas.
const montar = (modulo, cordas, cifras) => cifras.flatMap((cifra) => {
  const a = acorde(cordas, casasDoAcorde(modulo, cifra), cifra);
  return [
    ...a.tocadas.map(([i], k) => ({ b: 1, on: [...a.forma, `c${i}`], d: a.d, s: [a.s[k]], r: `${cifra}: ${a.mao}. Mão direita toca a ${cordas[i][2]} corda` })),
    { b: 2, on: a.on, d: a.d, s: a.s, e: 0.03, r: `${cifra}: mão direita toca todas juntas` },
  ];
});
// Batidas para baixo: n em cada acorde.
const batidas = (modulo, cordas, cifras, n, { comPalheta = false } = {}) => cifras.flatMap((cifra) => {
  const a = acorde(cordas, casasDoAcorde(modulo, cifra), cifra);
  return Array.from({ length: n }, (_, k) => ({ b: 1, on: a.on, d: a.d, s: a.s, e: 0.025, r: `${cifra} (${a.mao}). Mão direita: ${comPalheta ? 'palhetada' : 'batida'} ${k + 1} de ${n}, para baixo` }));
});
const afinar = (cordas) => cordas.map(([, nome, ord], i) => ({ b: 2, on: [pos(i, 0), `c${i}`], s: [nota(cordas, i, 0, 1.8)], r: `${ord} corda solta: ${nome}. A mão direita toca, a esquerda gira a tarraxa` }));
const tonica = (cordas, cifra) => { const [corda, casa] = TONICA_BAIXO[cifra]; const i = cordas.length - corda; return { i, casa, k: pos(i, casa) }; };

// ---------- Teclado ----------
// Dedos do teclado: a mesma conta nas duas mãos, do polegar (1) ao mínimo (5).
export const DEDO_TECLADO = { 1: 'polegar', 2: 'indicador', 3: 'médio', 4: 'anelar', 5: 'mínimo' };
const dt = (dedo) => `dedo ${dedo} (${DEDO_TECLADO[dedo]})`;
const tecla = (n, dedo, r, b = 1) => ({ b, on: [n], d: dedo ? { [n]: String(dedo) } : {}, s: [{ m: midiDe(n), d: 1 }], r });
const nomePT = (n) => NOTA_PT[n[0]] + (n[1] === '#' ? '#' : '');
const notasTeclado = (cifra) => MODULOS['Teclado'].acordesTeclado.find((a) => a[0] === cifra)[2];
// Acorde com a direita (1, 3 e 5); baixo: a tônica com o dedo 5 da esquerda, uma oitava abaixo.
const acordeTeclado = (cifra, b, r, baixo = null) => {
  const ns = [...(baixo ? [baixo] : []), ...notasTeclado(cifra)];
  const dedos = notasTeclado(cifra).length > 3 ? ['1', '2', '3', '5'] : ['1', '3', '5'];
  const d = Object.fromEntries(notasTeclado(cifra).map((n, k) => [n, dedos[k]]));
  if (baixo) d[baixo] = '5';
  return { b, on: ns, d, s: ns.map((n) => ({ m: midiDe(n), d: b * 0.9 })), r };
};
const ESCALA = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
// Escala de Dó subindo e descendo uma oitava. dedos: os da subida; a descida usa os mesmos ao contrário.
// dica: a nota da subida em que a mão faz a passagem.
function escala(oitava, dedos, nota, dica, mao) {
  const sobe = [...ESCALA.map((l) => `${l}${oitava}`), `C${oitava + 1}`];
  const ida = sobe.map((n, k) => tecla(n, dedos[k], `${nomePT(n)}: ${mao}, ${dt(dedos[k])}${n[0] === nota ? `. ${dica}` : ''}`));
  const volta = sobe.slice(0, -1).reverse().map((n, k) => { const d = dedos[sobe.length - 2 - k]; return tecla(n, d, `${nomePT(n)}: ${mao}, ${dt(d)}`); });
  return [...ida, ...volta];
}

// ---------- Bateria e palmas ----------
const MAOS = [['D', 'Mão direita'], ['E', 'Mão esquerda']];
const PECAS = [['chimbal', 'Chimbal', 'mão direita'], ['caixa', 'Caixa', 'mão esquerda'], ['bumbo', 'Bumbo', 'pé direito']];
const MAO = { D: 'Mão direita', E: 'Mão esquerda' };
const golpe = (mao, b, r = MAO[mao], v = 0.8) => ({ b, on: [mao], s: [{ p: 'caixa', v }], r });
const maos = (seq, b) => [...seq].map((m) => golpe(m, b));
const CONTA = ['1', 'e', '2', 'e', '3', 'e', '4', 'e'];

// Aula 2 (05/12): a escala cromática e os saltos de meio tom, 1 tom e 2 tons, no teclado.
const CROM_SOBE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CROM_DESCE = ['C', 'B', 'Bb', 'A', 'Ab', 'G', 'Gb', 'F', 'E', 'Eb', 'D', 'Db'];
const BEMOL_SUST = { Bb: 'A#', Ab: 'G#', Gb: 'F#', Eb: 'D#', Db: 'C#' };
const teclaDe = (nome, oit) => `${BEMOL_SUST[nome] || nome}${oit}`;
const salto = (notas, sinal, nome) => notas.map((n, k) => tecla(n, '', k ? `${sinal}: de ${notas[k - 1].replace(/\d/, '')} para ${n.replace(/\d/, '')}, ${nome}` : `Comece no ${n.replace(/\d/, '')}`));
const NUMEROS_A = { A: 'A: a tríade, 1, 3 e 5 (Lá, Dó#, Mi)', Am: 'Am: o m desce a 3 meio tom (Dó# vira Dó)', A7: 'A7: conte até 7 (Sol#) e volte meio tom: soma o Sol', A9: 'A9: soma o 9, o Si da oitava de cima' };

// Aula 3 (12/12): notas soltas no braço ([corda, casa, legenda]) e grupos de teclas sem dedo marcado.
const noBraco = (cordas, lista, dir) => lista.map(([i, casa, r], k) => ({
  b: 1, on: [pos(i, casa), `c${i}`], s: [nota(cordas, i, casa)], r: `${r}: ${cordas[i][2]} corda, ${casa ? `casa ${casa} (mão esquerda)` : 'solta'}. Mão direita: ${dir(k)}`,
}));
const TRIADE_CORDA = [[0, 0, 'E, a 1 (Mi)'], [0, 4, 'E, a 3 (Sol#)'], [0, 7, 'E, a 5 (Si)'], [0, 0, 'Em, a 1 (Mi)'], [0, 3, 'Em, a 3 desceu (Sol)'], [0, 7, 'Em, a 5 (Si)']];
const teclas = (ns, b, r) => ({ b, on: ns, d: {}, s: ns.map((n) => ({ m: midiDe(n), d: b * 0.9 })), r });
const numerosCordas = (c, m, opts) => [...batidas(m, c, ['Am7'], 4, opts), ...batidas(m, c, ['D4', 'D'], 2, opts), ...batidas(m, c, ['G'], 4, opts)];
// Groove: chimbal em todas as colcheias, caixa no 2 e no 4 e bumbo no 1 e no 3. usa: as peças que entram (o beat em camadas).
const passoGroove = (c, k, usa = ['chimbal', 'bumbo', 'caixa']) => {
  const on = ['chimbal', ...(k % 4 === 0 ? ['bumbo'] : []), ...(k % 4 === 2 ? ['caixa'] : [])].filter((p) => usa.includes(p));
  return { b: 0.5, on, s: on.map((p) => ({ p, v: p === 'chimbal' ? 0.5 : 0.9 })), r: `${c}: ${on.map((p) => PECAS.find((x) => x[0] === p)).map(([, nome, quem]) => `${nome.toLowerCase()} (${quem})`).join(' + ')}` };
};
const grooveDemo = (compassos = 2) => ({ desenho: { pads: PECAS }, bpm: 60, clique: true, passos: repete(CONTA, compassos).map((c, k) => passoGroove(c, k)) });

const POSTURA = ['Sente na ponta da cadeira', 'Costas retas, ombros soltos', 'O violão apoiado na perna', 'O braço do violão um pouco para cima', 'Agora fique assim 5 minutos, sem tocar, só se acostumando'];

// Cada exercício: { desenho, bpm, clique (metrônomo junto), passos }.
const DEMOS = {
  'teoria-1-cifras': () => ({ desenho: { teclado: [4] }, bpm: 70, passos: [...ESCALA.map((l) => tecla(`${l}4`, l, `${l} = ${NOTA_PT[l]}`)), ...[...ESCALA].reverse().map((l) => tecla(`${l}4`, l, `${l} = ${NOTA_PT[l]}`))] }),
  'teoria-1-musica': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: ['C', 'G', 'Am', 'F'].map((c) => acordeTeclado(c, 3, `Na cifra, ${c} quer dizer ${MODULOS['Teclado'].acordesTeclado.find((x) => x[0] === c)[1]}`)) }),
  'teoria-3-cromatica': () => ({ desenho: { teclado: [4, 5] }, bpm: 70, passos: [
    ...[...CROM_SOBE, 'C'].map((n, k) => tecla(teclaDe(n, k === 12 ? 5 : 4), '', k ? `${n}: subindo meio tom (com #)` : 'C: comece no Dó')),
    ...CROM_DESCE.slice(1).map((n) => tecla(teclaDe(n, 4), '', `${n}: descendo meio tom (com b)`)), tecla('C4', '', 'C: o Dó de novo'),
  ] }),
  'teoria-3-ligar': () => ({ desenho: { teclado: [4, 5] }, bpm: 70, passos: [
    ...salto(['C4', 'C#4', 'D4'], '◡', 'meio tom'), ...salto(['C4', 'D4', 'E4', 'F#4', 'G#4', 'A#4', 'C5'], 'V', '1 tom'), ...salto(['C4', 'E4', 'G#4', 'C5'], 'Λ', '2 tons'),
  ] }),
  'teoria-3-cifra': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: ['A', 'Am', 'A7', 'A9'].map((c) => acordeTeclado(c, 3, NUMEROS_A[c])) }),
  'teoria-4-raiox': () => ({ desenho: { teclado: [4, 5] }, bpm: 60, passos: [
    teclas(['F#4'], 3, 'A tônica: Fá#'), teclas(['F#4', 'A#4', 'C#5'], 3, 'F#: 4 + 3 meios tons, Fá#, Lá#, Dó#'),
    teclas(['F#4', 'A4', 'C#5'], 3, 'F#m: a 3 desce meio tom, Lá# vira Lá'), teclas(['F#4', 'A4', 'C#5', 'E5'], 3, 'F#m7: soma o Mi, 1 tom abaixo do Fá#'),
  ] }),
  'teoria-4-detetive': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: [['D7', 'Ré, Fá#, Lá, Dó'], ['Em7', 'Mi, Sol, Si, Ré'], ['C9', 'Dó, Mi, Sol, Ré'], ['F#m', 'Fá#, Lá, Dó#']].map(([c, notas], k) => acordeTeclado(c, 4, `(${k + 1}) ${notas}: é o ${c}`)) }),
  'teoria-4-subir': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: [...['D', 'A', 'Bm', 'G'].map((c) => acordeTeclado(c, 2, `Antes: ${c}`)), ...[['E', 'D'], ['B', 'A'], ['C#m', 'Bm'], ['A', 'G']].map(([c, de]) => acordeTeclado(c, 2, `1 tom acima: ${de} vira ${c}`))] }),
  'teoria-2-palmas': () => ({ desenho: { pads: [['palma', 'Palma']] }, bpm: 60, clique: true, passos: repete(['1', '2', '3', '4'], 2).map((c) => ({ b: 1, on: ['palma'], s: [{ p: 'palma' }], r: c })) }),
  'teoria-2-colcheias': () => ({ desenho: { pads: [['palma', 'Palma']] }, bpm: 60, clique: true, passos: repete(CONTA, 2).map((c) => ({ b: 0.5, on: ['palma'], s: [{ p: 'palma', v: c === 'e' ? 0.6 : 0.9 }], r: c })) }),

  'violao-1-postura': () => ({ desenho: { lista: POSTURA }, bpm: 60, passos: POSTURA.map((t, k) => ({ b: k === POSTURA.length - 1 ? 4 : 3, on: [`p${k}`], s: [{ m: 64, d: 1.5, v: 0.5 }], r: t })) }),
  'violao-1-afinar': (c) => ({ bpm: 60, passos: afinar(c) }),
  'violao-1-aranha': (c) => ({ bpm: 60, clique: true, passos: aranha(c, im) }),
  'violao-2-em': (c, m) => ({ bpm: 60, passos: montar(m, c, ['Em']) }),
  'violao-2-am': (c, m) => ({ bpm: 60, passos: montar(m, c, ['Am']) }),
  'violao-2-troca': (c, m) => ({ bpm: 60, clique: true, passos: batidas(m, c, ['Em', 'Am', 'Em', 'Am'], 4) }),
  'violao-3-acordes': (c, m) => ({ bpm: 60, passos: montar(m, c, ['G', 'D', 'C']) }),
  'violao-3-sequencia': (c, m) => ({ bpm: 60, clique: true, passos: batidas(m, c, ['G', 'D', 'Em', 'C'], 4) }),

  'violao-4-sete': (c, m) => ({ bpm: 60, clique: true, passos: batidas(m, c, ['E', 'E7', 'A', 'A7'], 2) }),
  'violao-4-menor': (c, m) => ({ bpm: 60, clique: true, passos: batidas(m, c, ['Am', 'Am7', 'C', 'C9'], 2) }),
  'violao-4-quatro': (c, m) => ({ bpm: 60, clique: true, passos: batidas(m, c, ['D4', 'D', 'D4', 'D'], 2) }),

  'violao-5-corda': (c) => ({ bpm: 60, clique: true, passos: noBraco(c, TRIADE_CORDA, im) }),
  'violao-5-subir': (c, m) => ({ bpm: 60, clique: true, passos: batidas(m, c, ['G', 'C', 'D', 'A', 'D', 'E'], 4) }),
  'violao-5-numeros': (c, m) => ({ bpm: 70, clique: true, passos: numerosCordas(c, m) }),

  'guitarra-1-afinar': (c) => ({ bpm: 60, passos: afinar(c) }),
  'guitarra-1-alternada': (c) => ({ bpm: 60, clique: true, passos: [0, 1].flatMap((i) => Array.from({ length: 8 }, (_, k) => ({ b: 0.5, on: [pos(i, 0), `c${i}`], s: [nota(c, i, 0, 0.5)], r: `${c[i][2]} corda solta. Mão direita: ${palheta(k)}` }))) }),
  'guitarra-1-aranha': (c) => ({ bpm: 60, clique: true, passos: aranha(c, palheta) }),
  'guitarra-2-desenho': (c, m) => ({ bpm: 60, passos: montar(m, c, ['G5', 'A5']) }),
  'guitarra-2-riff': (c, m) => ({ bpm: 70, clique: true, passos: batidas(m, c, ['G5', 'A5', 'E5'], 4, { comPalheta: true }) }),

  'guitarra-3-sustenido': (c, m) => ({ bpm: 70, clique: true, passos: batidas(m, c, ['G5', 'F#5', 'E5'], 4, { comPalheta: true }) }),
  'guitarra-3-bemol': (c, m) => ({ bpm: 70, clique: true, passos: batidas(m, c, ['A5', 'A#5'], 4, { comPalheta: true }) }),
  'guitarra-3-sete': (c, m) => ({ bpm: 60, clique: true, passos: batidas(m, c, ['E', 'E7', 'A', 'A7'], 2, { comPalheta: true }) }),

  'guitarra-4-corda': (c) => ({ bpm: 60, clique: true, passos: noBraco(c, TRIADE_CORDA, palheta) }),
  'guitarra-4-subir': (c, m) => ({ bpm: 80, clique: true, passos: batidas(m, c, ['E5', 'G5', 'F#5', 'A5'], 4, { comPalheta: true }) }),
  'guitarra-4-numeros': (c, m) => ({ bpm: 70, clique: true, passos: numerosCordas(c, m, { comPalheta: true }) }),

  'baixo-1-afinar': (c) => ({ bpm: 60, passos: afinar(c) }),
  'baixo-1-dedilhado': (c) => ({ bpm: 60, clique: true, passos: c.flatMap(([, nome, ord], i) => Array.from({ length: 4 }, (_, k) => ({ b: 1, on: [pos(i, 0), `c${i}`], d: { [pos(i, 0)]: k % 2 ? 'm' : 'i' }, s: [nota(c, i, 0)], r: `${ord} corda solta (${nome}). Mão direita: ${im(k)}` }))) }),
  'baixo-1-aranha': (c) => ({ bpm: 60, clique: true, passos: aranha(c, im) }),
  'baixo-2-notas': (c) => ({ bpm: 60, passos: ['G', 'D', 'Em', 'C'].map((cifra) => { const t = tonica(c, cifra); return { b: 2, on: [t.k, `c${t.i}`], s: [nota(c, t.i, t.casa, 1.8)], r: `${NOTA_PT[cifra[0]]}: ${c[t.i][2]} corda, ${t.casa ? `casa ${t.casa} (mão esquerda)` : 'solta'}. Mão direita toca` }; }) }),
  'baixo-2-sequencia': (c) => ({ bpm: 70, clique: true, passos: ['G', 'D', 'Em', 'C'].flatMap((cifra) => { const t = tonica(c, cifra); return [1, 2, 3, 4].map((k) => ({ b: 1, on: [t.k, `c${t.i}`], s: [nota(c, t.i, t.casa, 0.8)], r: `${cifra}: nota ${k} de 4, ${c[t.i][2]} corda ${t.casa ? `casa ${t.casa}` : 'solta'}. Mão direita: ${im(k - 1)}` })); }) }),

  'baixo-3-cromatica': (c) => ({ bpm: 60, clique: true, passos: ['Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá'].map((nome, casa) => ({ b: 1, on: [pos(0, casa), 'c0'], d: casa ? { [pos(0, casa)]: String(Math.min(casa, 4)) } : {}, s: [nota(c, 0, casa)], r: `${nome}: corda Mi, ${casa ? `casa ${casa} (mão esquerda)` : 'solta'}. Mão direita: ${im(casa)}` })) }),
  'baixo-3-acidentes': (c) => ({ bpm: 60, passos: [['Fá#', 0, 2], ['Lá#', 1, 1], ['Dó#', 1, 4], ['Ré#', 2, 1]].map(([nome, i, casa]) => ({ b: 2, on: [pos(i, casa), `c${i}`], s: [nota(c, i, casa, 1.6)], r: `${nome}: corda ${c[i][1]}, casa ${casa} (mão esquerda). Mão direita toca` })) }),

  'baixo-4-letras': (c) => ({ bpm: 70, clique: true, passos: noBraco(c, [[0, 2, 'F#m7, toque Fá#'], [1, 2, 'Bm, toque Si'], [0, 0, 'E7, toque Mi'], [1, 0, 'A9, toque Lá']].flatMap((x) => repete([x], 4)), im) }),
  'baixo-4-triade': (c) => ({ bpm: 60, clique: true, passos: noBraco(c, [[1, 0, 'A, a 1 (Lá)'], [1, 4, 'A, a 3 (Dó#)'], [2, 2, 'A, a 5 (Mi)'], [1, 0, 'Am, a 1 (Lá)'], [1, 3, 'Am, a 3 desceu (Dó)'], [2, 2, 'Am, a 5 (Mi)']], im) }),
  'baixo-4-subir': (c) => ({ bpm: 70, clique: true, passos: noBraco(c, [[0, 3, 'G: Sol'], [1, 3, 'C: Dó'], [1, 5, 'D: Ré'], [0, 5, '1 tom acima, A: Lá'], [1, 5, '1 tom acima, D: Ré'], [1, 7, '1 tom acima, E: Mi']].flatMap((x) => repete([x], 4)), im) }),

  'teclado-1-dos': () => ({ desenho: { teclado: [3, 4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: [...[3, 4, 5].map((o) => tecla(`C${o}`, 2, `Dó: à esquerda das 2 pretas. Mão direita, ${dt(2)}`)), ...[3, 4, 5].map((o) => tecla(`F${o}`, 2, `Fá: à esquerda das 3 pretas. Mão direita, ${dt(2)}`))] }),
  'teclado-1-cinco': () => ({ desenho: { teclado: [4], dedos: DEDO_TECLADO }, bpm: 60, clique: true, passos: [0, 1, 2, 3, 4, 3, 2, 1, 0].map((k) => tecla(`${ESCALA[k]}4`, k + 1, `${nomePT(ESCALA[k])}: mão direita, ${dt(k + 1)}`)) }),
  'teclado-2-md': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, clique: true, passos: escala(4, [1, 2, 3, 1, 2, 3, 4, 5], 'F', 'O polegar passa por baixo', 'mão direita') }),
  'teclado-2-me': () => ({ desenho: { teclado: [3, 4], dedos: DEDO_TECLADO }, bpm: 60, clique: true, passos: escala(3, [5, 4, 3, 2, 1, 3, 2, 1], 'A', 'O dedo 3 passa por cima do polegar', 'mão esquerda') }),
  'teclado-3-acordes': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: ['C', 'F', 'G', 'Am'].map((c) => acordeTeclado(c, 3, `${c}: mão direita, dedos 1, 3 e 5 (polegar, médio e mínimo)`)) }),
  'teclado-3-sequencia': () => ({ desenho: { teclado: [3, 4, 5], dedos: DEDO_TECLADO }, bpm: 60, clique: true, passos: ['C', 'G', 'Am', 'F'].flatMap((c) => [1, 2, 3, 4].map((k) => acordeTeclado(c, 1, `${c}, tempo ${k}: mão direita com 1, 3 e 5; mão esquerda toca ${NOTA_PT[c[0]]} com o ${dt(5)}`, `${c[0]}3`))) }),

  'teclado-4-pretas': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: [['D', 'Ré, Fá#, Lá'], ['E', 'Mi, Sol#, Si'], ['A', 'Lá, Dó#, Mi']].map(([c, notas]) => acordeTeclado(c, 3, `${c}: mão direita, dedos 1, 3 e 5. Conte 4 + 3: ${notas}`)) }),
  'teclado-4-numeros': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: ['A', 'Am', 'A7', 'A9'].map((c) => acordeTeclado(c, 3, `${NUMEROS_A[c]}. Mão direita`)) }),

  'teclado-5-pretas': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: [['B', '4 + 3: Si, Ré#, Fá#'], ['F#m', '3 + 4: Fá#, Lá, Dó#'], ['C#m', '3 + 4: Dó#, Mi, Sol#']].map(([c, conta]) => acordeTeclado(c, 3, `${c}: mão direita, dedos 1, 3 e 5. ${conta}`)) }),
  'teclado-5-parentes': () => ({ desenho: { teclado: [3, 4, 5], dedos: DEDO_TECLADO }, bpm: 60, passos: [['C', 'C3', 'C'], ['C', 'A3', 'Am7'], ['G', 'G3', 'G'], ['G', 'E3', 'Em7']].map(([c, baixo, vira]) => acordeTeclado(c, 4, `${vira}: mão direita no ${c}, mão esquerda no ${nomePT(baixo)} com o ${dt(5)}`, baixo)) }),
  'teclado-5-subir': () => ({ desenho: { teclado: [4, 5], dedos: DEDO_TECLADO }, bpm: 60, clique: true, passos: ['G', 'C', 'D', 'A', 'D', 'E'].flatMap((c, k) => [1, 2, 3, 4].map((t) => acordeTeclado(c, 1, `${k > 2 ? '1 tom acima, ' : ''}${c}, tempo ${t}: mão direita`))) }),

  'bateria-1-pegada': () => ({ desenho: { pads: MAOS }, bpm: 80, passos: [...repete(['D'], 10), ...repete(['E'], 10)].map((m, k) => golpe(m, 1, `${MAO[m]}: toque ${k % 10 + 1} de 10`, 0.6)) }),
  'bateria-1-simples': () => ({ desenho: { pads: MAOS }, bpm: 60, clique: true, passos: [...maos('DEDEDEDE', 1), ...maos('DEDEDEDE', 0.5)] }),
  'bateria-1-duplo': () => ({ desenho: { pads: MAOS }, bpm: 60, clique: true, passos: maos('DDEEDDEEDDEE', 1) }),
  'bateria-2-paradiddle': () => ({ desenho: { pads: MAOS }, bpm: 60, clique: true, passos: [...'DEDDEDEEDEDDEDEE'].map((m, k) => golpe(m, 1, `${MAO[m]}${k % 4 ? '' : ' (forte)'}`, k % 4 ? 0.5 : 1)) }),
  'bateria-2-groove': () => grooveDemo(),
  'bateria-3-camadas': () => ({ desenho: { pads: PECAS }, bpm: 60, clique: true, passos: [['chimbal'], ['chimbal', 'bumbo'], ['chimbal', 'bumbo', 'caixa']].flatMap((usa) => CONTA.map((c, k) => passoGroove(c, k, usa))) }),
  'bateria-3-beat': () => grooveDemo(4),
};

// A demonstração do exercício para o módulo do aluno, ou null.
export function demoDe(modulo, id) {
  const f = DEMOS[id];
  const cordas = MODULOS[modulo]?.cordas;
  if (!f || (!cordas && /^(violao|guitarra|baixo)-/.test(id))) return null;
  const d = f(cordas, modulo);
  // o braço mostra da casa 1 até a mais alta usada (pelo menos 5; o A5 da guitarra vai até a 7)
  const casas = Math.max(5, ...d.passos.flatMap((p) => p.on.map((k) => Number(/f(\d+)$/.exec(k)?.[1] || 0))));
  return { desenho: d.desenho || { cordas: cordas.map((c) => c[1]), casas, dedos: DEDO_ESQ }, bpm: d.bpm, clique: Boolean(d.clique), passos: d.passos };
}

// ---------- Desenhos com partes que acendem (data-k) ----------
function bracoDemo(nomes, total = 5) {
  const n = nomes.length, X = (i) => 15 + i * 22, Y = (f) => 30 + f * 26, W = X(n - 1) + 15;
  const linhas = [];
  for (let f = 0; f <= total; f++) linhas.push(`<line class="${f ? 'dg-traste' : 'dg-pestana'}" x1="${X(0)}" y1="${Y(f)}" x2="${X(n - 1)}" y2="${Y(f)}"/>`);
  for (let i = 0; i < n; i++) linhas.push(`<line class="dg-corda dm-corda" data-k="c${i}" x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(total)}"/>`);
  const casas = [];
  for (let i = 0; i < n; i++) for (let c = 0; c <= total; c++) {
    const cy = c ? Y(c - 1) + 13 : 16;
    casas.push(`<g class="dm-p${c ? '' : ' dm-p--solta'}" data-k="c${i}f${c}"><circle cx="${X(i)}" cy="${cy}" r="${c ? 9 : 6.5}"/><text x="${X(i)}" y="${cy + 4}" text-anchor="middle"></text></g>`);
  }
  const rot = nomes.map((nm, i) => `<text class="dg-casa" x="${X(i)}" y="${Y(total) + 16}" text-anchor="middle">${esc(nm)}</text>`).join('');
  const num = Array.from({ length: total }, (_, k) => k + 1).map((c) => `<text class="dg-casa" x="${W + 4}" y="${Y(c - 1) + 17}">${c}</text>`).join('');
  return `<svg class="dm-svg dm-svg--braco" viewBox="0 0 ${W + 16} ${Y(total) + 22}" role="img" aria-label="Braço do instrumento, casas 1 a ${total}">${linhas.join('')}${casas.join('')}${rot}${num}</svg>`;
}
function tecladoDemo(oitavas) {
  const w = 24, h = 96, PRETAS = { C: 'C#', D: 'D#', F: 'F#', G: 'G#', A: 'A#' };
  let brancas = '', pretas = '', x = 0;
  for (const o of oitavas) for (const b of ESCALA) {
    brancas += `<g class="dm-tecla" data-k="${b}${o}"><rect class="dg-branca" x="${x}" y="0" width="${w}" height="${h}" rx="3"/><text x="${x + w / 2}" y="${h - 9}" text-anchor="middle"></text></g>`;
    if (b === 'C') brancas += `<text class="dg-casa" x="${x + 2}" y="${h + 13}">Dó${o === 4 ? ' central' : ''}</text>`;
    if (PRETAS[b]) pretas += `<g class="dm-tecla dm-tecla--preta" data-k="${PRETAS[b]}${o}"><rect class="dg-preta" x="${x + w * 0.65}" y="0" width="${w * 0.7}" height="${h * 0.6}" rx="2"/></g>`;
    x += w;
  }
  const svg = `<svg class="dm-svg dm-svg--teclado" viewBox="-1 -1 ${x + 2} ${h + 18}" role="img" aria-label="Teclado">${brancas}${pretas}</svg>`;
  // 3 oitavas não cabem num celular com tecla legível: o teclado rola para o lado e o demo.js leva até a tecla acesa.
  return oitavas.length > 2 ? `<div class="dm-rolar" style="--teclas:${oitavas.length * 7}">${svg}</div>` : svg;
}
function padsDemo(lista) {
  const W = lista.length * 84;
  return `<svg class="dm-svg dm-svg--pads" viewBox="0 0 ${W} ${lista.some((p) => p[2]) ? 114 : 100}" role="img" aria-label="${esc(lista.map((p) => p[1]).join(', '))}">${lista.map(([k, nome, quem], i) => `<g class="dm-pad" data-k="${esc(k)}"><circle cx="${42 + i * 84}" cy="40" r="32"/><text x="${42 + i * 84}" y="47" text-anchor="middle">${k.length === 1 ? esc(k) : ''}</text></g><text class="dg-casa" x="${42 + i * 84}" y="92" text-anchor="middle">${esc(nome)}</text>${quem ? `<text class="dm-quem" x="${42 + i * 84}" y="108" text-anchor="middle">${esc(quem)}</text>` : ''}`).join('')}</svg>`;
}

// Botão e painel do exercício (o painel abre pelo demo.js).
export function demoHTML(modulo, id) {
  const d = demoDe(modulo, id);
  if (!d) return '';
  const desenho = d.desenho.cordas ? bracoDemo(d.desenho.cordas, d.desenho.casas) : d.desenho.teclado ? tecladoDemo(d.desenho.teclado)
    : d.desenho.lista ? `<ol class="dm-svg dm-lista">${d.desenho.lista.map((t, k) => `<li data-k="p${k}">${esc(t)}</li>`).join('')}</ol>` : padsDemo(d.desenho.pads);
  const dados = { bpm: d.bpm, clique: d.clique, passos: d.passos };
  const regua = d.desenho.dedos ? `<p class="demo__dedos">${d.desenho.cordas ? '<b>Mão esquerda:</b> ' : '<b>Dedos:</b> '}${Object.entries(d.desenho.dedos).map(([n, nome]) => `<span><b class="num">${n}</b> ${nome}</span>`).join('')}${d.desenho.cordas ? '<span>polegar atrás do braço</span>' : ''}</p>${d.desenho.cordas ? `<p class="demo__dedos"><b>Mão direita:</b> ${modulo === 'Guitarra' ? '<span>palheta</span>' : Object.entries(DEDO_DIR).map(([l, nome]) => `<span><b>${l}</b> ${nome}</span>`).join('')}</p>` : ''}` : '';
  const canhoto = d.passos.some((p) => /m[ãa]o|pé/i.test(p.r || '')) ? '<p class="demo__canhoto">Canhoto? Troque as mãos.</p>' : '';
  return `<div class="demo" data-demo="${esc(JSON.stringify(dados))}">
  <button type="button" class="btn btn--leve demo__btn" aria-expanded="false">${ico('tocar')} Ver e ouvir</button>
  <div class="demo__painel" hidden>${desenho}${regua}<p class="demo__leg" aria-live="polite">Aperte Tocar para ver e ouvir, em ${d.bpm} BPM.</p>
  <div class="demo__ctrl"><button type="button" class="btn btn--leve demo__inicio">Do início</button><button type="button" class="btn btn--leve" data-passo="-1" aria-label="Passo anterior" disabled>${ico('anterior')}</button><button type="button" class="btn demo__tocar">${ico('tocar')} Tocar</button><button type="button" class="btn btn--leve" data-passo="1" aria-label="Próximo passo">${ico('proximo')}</button></div>
  <p class="demo__conta num" aria-hidden="true"></p>${canhoto}</div>
</div>`;
}
