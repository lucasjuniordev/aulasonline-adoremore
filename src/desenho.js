// Desenhos em SVG para a área do aluno: acorde no braço (violão, guitarra, baixo) e teclas marcadas no teclado.
// As cores vêm do CSS da área do aluno (classes .dg-*), para seguir o tema.
import { esc } from './comum.js';

export const NOTA_PT = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };

// casas: uma posição por corda, da mais grossa (esquerda) para a mais fina. 'x' = não toca, 0 = solta, null = sem marca.
export function braco(nome, casas, { legenda = '' } = {}) {
  const n = casas.length;
  const tocadas = casas.filter((c) => Number.isInteger(c) && c > 0);
  const max = Math.max(0, ...tocadas);
  const inicio = max > 4 ? Math.min(...tocadas) : 1; // acorde lá em cima: desenha a partir da primeira casa usada
  const W = 30 + (n - 1) * 20, X = (i) => 15 + i * 20, Y = (f) => 30 + f * 24;
  const linhas = [];
  for (let i = 0; i < n; i++) linhas.push(`<line class="dg-corda" x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(5)}"/>`);
  for (let f = 0; f <= 5; f++) linhas.push(`<line class="${f === 0 && inicio === 1 ? 'dg-pestana' : 'dg-traste'}" x1="${X(0)}" y1="${Y(f)}" x2="${X(n - 1)}" y2="${Y(f)}"/>`);
  const marcas = casas.map((c, i) => {
    if (c === 'x') return `<text class="dg-x" x="${X(i)}" y="22" text-anchor="middle">×</text>`;
    if (c === 0) return `<circle class="dg-solta" cx="${X(i)}" cy="17" r="5"/>`;
    if (!Number.isInteger(c)) return '';
    return `<circle class="dg-dedo" cx="${X(i)}" cy="${Y(c - inicio) + 12}" r="7.5"/>`;
  }).join('');
  const casaIni = inicio > 1 ? `<text class="dg-casa" x="${W + 2}" y="${Y(0) + 16}">${inicio}ª</text>` : '';
  return `<figure class="dg"><svg viewBox="0 0 ${W + 22} ${Y(5) + 6}" width="${W + 22}" role="img" aria-label="${esc(legenda || nome)}">${linhas.join('')}${marcas}${casaIni}</svg><figcaption>${esc(nome)}</figcaption></figure>`;
}

// 'x32010' → ['x', 3, 2, 0, 1, 0]
export const casasDe = (s) => [...String(s)].map((c) => (c === 'x' ? 'x' : Number(c)));

// Notas do baixo ([[corda, casa]], corda 4 = Mi grave): vira um braço de 4 cordas.
export function bracoBaixo(nome, notas) {
  const casas = [null, null, null, null];
  for (const [corda, casa] of notas) casas[4 - corda] = casa;
  return braco(nome, casas);
}

// Teclado de 2 oitavas (C4 a B5) com as notas marcadas. notas: ['C4', 'E4', 'G4'].
const BRANCAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const PRETAS = { C: 'C#', D: 'D#', F: 'F#', G: 'G#', A: 'A#' };
export function teclado(nome, notas, { oitavas = [4, 5] } = {}) {
  const marcadas = new Set(notas);
  const w = 22, h = 90;
  let brancas = '', pretas = '', x = 0;
  for (const o of oitavas) {
    for (const b of BRANCAS) {
      const id = `${b}${o}`, on = marcadas.has(id);
      brancas += `<rect class="dg-branca${on ? ' dg-on' : ''}" x="${x}" y="0" width="${w}" height="${h}" rx="3"/>`;
      if (on) brancas += `<text class="dg-nota" x="${x + w / 2}" y="${h - 9}" text-anchor="middle">${NOTA_PT[b]}</text>`;
      if (PRETAS[b]) {
        const pid = `${PRETAS[b]}${o}`;
        pretas += `<rect class="dg-preta${marcadas.has(pid) ? ' dg-on' : ''}" x="${x + w * 0.65}" y="0" width="${w * 0.7}" height="${h * 0.6}" rx="2"/>`;
      }
      x += w;
    }
  }
  return `<figure class="dg dg--teclado"><svg viewBox="-1 -1 ${x + 2} ${h + 2}" role="img" aria-label="${esc(`${nome}: ${notas.map((n) => NOTA_PT[n[0]] + (n[1] === '#' ? '#' : '')).join(', ')}`)}">${brancas}${pretas}</svg><figcaption>${esc(nome)}</figcaption></figure>`;
}

// Um desenho do conteúdo ({ violao } | { baixo } | { teclado }) vira SVG.
export function desenho(d) {
  if (d.violao) return braco(d.nome, casasDe(d.violao));
  if (d.baixo) return bracoBaixo(d.nome, d.baixo);
  if (d.teclado) return teclado(d.nome, d.teclado);
  return '';
}
