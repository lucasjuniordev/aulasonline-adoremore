// Certificado do módulo: sai quando o aluno fez todos os exercícios do módulo e passou (70% ou mais) em todas as provas.
// É uma página pronta para imprimir em A4 deitado; o botão "Salvar em PDF" abre a impressão do navegador.
// O aluno vê o dele em /aluno/certificado; a coordenação vê o de qualquer aluno em /admin/alunos/certificado?id=.
import { esc, utc, TZ } from './comum.js';
import { MODULOS, conteudoDo, exerciciosDo } from './conteudo.js';

export const NOTA_MINIMA = 0.7;
const fmtLongo = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' });
const fmtCodigo = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

// dados: { progresso: [{ item, feito_em }], provas: [{ prova, acertos, total, feita_em }] } do aluno.
export function requisitosCertificado(aluno, { progresso = [], provas = [] } = {}) {
  const ex = exerciciosDo(aluno.modulo);
  const ids = new Set(ex.map((e) => e.id));
  const feitos = progresso.filter((p) => ids.has(p.item));
  const lista = conteudoDo(aluno.modulo).provas;
  const melhor = {}, passouEm = {};
  for (const p of [...provas].sort((a, b) => a.feita_em.localeCompare(b.feita_em))) {
    const n = p.acertos / p.total;
    melhor[p.prova] = Math.max(melhor[p.prova] ?? 0, n);
    if (n >= NOTA_MINIMA && !passouEm[p.prova]) passouEm[p.prova] = p.feita_em;
  }
  const aprovadas = lista.filter((p) => passouEm[p.id]);
  const completo = ex.length > 0 && feitos.length === ex.length && aprovadas.length === lista.length;
  const datas = [...feitos.map((p) => p.feito_em), ...aprovadas.map((p) => passouEm[p.id])].filter(Boolean).sort();
  const notas = lista.map((p) => melhor[p.id]).filter((n) => n != null);
  return {
    completo,
    exercicios: feitos.length, totalExercicios: ex.length,
    provas: aprovadas.length, totalProvas: lista.length,
    faltamProvas: lista.filter((p) => !passouEm[p.id]).map((p) => p.titulo),
    media: notas.length ? Math.round((notas.reduce((t, n) => t + n, 0) / notas.length) * 100) : null,
    concluidoEm: completo ? datas.at(-1) : null,
  };
}

// Cartão da aba Eu.
export function cartaoCertificado(r) {
  const barra = (a, b) => `<span class="cert-barra" style="--p:${b ? Math.round((a / b) * 100) : 0}%"><i></i></span>`;
  return `<section class="cartao certificado" id="certificado" aria-labelledby="cert-titulo">
  <h2 id="cert-titulo">Certificado do módulo</h2>
  ${r.completo
    ? `<p>Parabéns! Você fez todos os exercícios e passou em todas as provas. O seu certificado está pronto.</p>
  <a class="btn btn--cheio" href="/aluno/certificado">Ver o certificado</a>`
    : `<p class="dica">Sai quando você fizer todos os exercícios do módulo e tirar 70% ou mais em todas as provas.</p>
  <ul class="cert-lista">
    <li><span>Exercícios</span><b class="num">${r.exercicios}/${r.totalExercicios}</b>${barra(r.exercicios, r.totalExercicios)}</li>
    <li><span>Provas com 70% ou mais</span><b class="num">${r.provas}/${r.totalProvas}</b>${barra(r.provas, r.totalProvas)}</li>
  </ul>
  ${r.faltamProvas.length ? `<p class="dica">Falta${r.faltamProvas.length > 1 ? 'm' : ''}: ${r.faltamProvas.map(esc).join(', ')}.</p>` : ''}`}
</section>`;
}

// A página do certificado. voltar: para onde o botão volta. aviso: texto que não sai na impressão.
export function paginaCertificado(aluno, r, { voltar = '/aluno/conta#certificado', aviso = '', agora = new Date() } = {}) {
  const m = MODULOS[aluno.modulo];
  const quando = r.concluidoEm ? utc(r.concluidoEm) : agora;
  const codigo = `${String(m.slug).slice(0, 3).toUpperCase()}-${String(aluno.id).padStart(4, '0')}-${fmtCodigo.format(quando).replace(/-/g, '')}`;
  const detalhe = [r.exercicios ? `${r.exercicios} ${r.exercicios === 1 ? "exercício" : "exercícios"}` : '', r.media != null ? `média de ${r.media}% nas provas` : ''].filter(Boolean).join(' e ');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Certificado de ${esc(aluno.nome)}</title><meta name="theme-color" content="#f7f3e8">
<link rel="preconnect" href="https://api.fontshare.com"><link href="https://api.fontshare.com/v2/css?f[]=chillax@500,600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/base.css">
<style>
@page { size: A4 landscape; margin: 0; }
html, body { background: var(--color-paper-2); }
body { margin: 0; font-weight: 500; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.barra { display: flex; flex-wrap: wrap; gap: var(--space-sm); align-items: center; justify-content: center; padding: var(--space-md); }
.barra a, .barra button { display: inline-flex; align-items: center; min-height: 48px; padding: 0 var(--space-lg); border: 0; border-radius: var(--radius-stock); font: inherit; font-weight: 600; text-decoration: none; color: var(--color-ink); cursor: pointer; }
.barra button { background: var(--color-accent); box-shadow: 0 4px 0 var(--color-accent-deep); }
.barra a { background: var(--color-card); box-shadow: inset 0 0 0 1px var(--color-rule); }
.barra p { flex-basis: 100%; text-align: center; color: var(--color-muted); font-size: var(--text-sm); }
.barra .aviso { flex-basis: 100%; max-width: 720px; margin: 0 auto; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-input); background: var(--color-sand); color: var(--color-ink); font-weight: 600; text-align: center; }
.folha-area { overflow-x: auto; padding: 0 var(--space-sm) var(--space-xl); }
.folha { position: relative; width: 297mm; height: 210mm; margin: 0 auto; padding: 14mm; box-sizing: border-box; background: var(--color-card); box-shadow: var(--shadow-card); }
.moldura { display: grid; grid-template-rows: auto 1fr auto; height: 100%; padding: 12mm 18mm; box-sizing: border-box; border: 2.5mm solid var(--color-accent); border-radius: 8mm; text-align: center; }
.topo { display: flex; align-items: center; justify-content: space-between; }
.topo img.logo { width: 52mm; height: auto; }
.topo img.mod { width: 22mm; height: 22mm; border-radius: 6mm; object-fit: cover; }
.meio { display: grid; align-content: center; gap: 5mm; }
.sobre { font-size: 13pt; color: var(--color-muted); }
h1 { font-family: var(--font-display); font-size: 46pt; line-height: 1; letter-spacing: var(--tracking-display); }
.nome { font-family: var(--font-display); font-size: 34pt; line-height: 1.1; font-weight: 600; padding-bottom: 3mm; border-bottom: 0.6mm solid var(--color-rule); margin: 0 18mm; }
.texto { font-size: 14pt; line-height: 1.5; color: var(--color-ink-2); max-width: 200mm; margin: 0 auto; }
.texto b { color: var(--color-ink); }
.data { font-size: 12pt; color: var(--color-muted); }
.assinaturas { display: grid; grid-template-columns: 1fr 1fr; gap: 30mm; padding: 0 20mm; }
.assinaturas div { padding-top: 2mm; border-top: 0.4mm solid var(--color-ink); font-size: 11pt; }
.codigo { position: absolute; right: 20mm; bottom: 9mm; font-size: 8pt; color: var(--color-muted); font-variant-numeric: tabular-nums; }
@media print {
  html, body { background: var(--color-card); }
  .barra { display: none; }
  .folha-area { padding: 0; overflow: visible; }
  .folha { box-shadow: none; margin: 0; zoom: 1 !important; }
}
</style></head><body>
<div class="barra">
  ${aviso ? `<p class="aviso">${esc(aviso)}</p>` : ''}
  <button type="button" onclick="print()">Salvar em PDF</button><a href="${esc(voltar)}">Voltar</a>
  <p>Na janela que abrir, escolha “Salvar como PDF”. No iPhone, toque em Compartilhar e depois em Imprimir.</p>
</div>
<div class="folha-area"><article class="folha" aria-label="Certificado">
  <div class="moldura">
    <div class="topo"><img class="logo" src="/img/adoremore.svg" width="633" height="100" alt="AdoreMore"><img class="mod" src="${esc(m.img)}" alt="" width="512" height="512"></div>
    <div class="meio">
      <h1>Certificado</h1>
      <p class="sobre">Certificamos que</p>
      <p class="nome">${esc(aluno.nome)}</p>
      <p class="texto">concluiu o <b>módulo de ${esc(aluno.modulo)}</b> das aulas de música da Igreja Metodista em Ceilândia Norte${detalhe ? `, com ${esc(detalhe)}` : ''}.</p>
      <p class="data">Ceilândia, ${esc(fmtLongo.format(quando))}</p>
    </div>
    <div class="assinaturas"><div>Coordenação das aulas de música</div><div>Professor de ${esc(aluno.modulo)}</div></div>
  </div>
  <p class="codigo">Código ${esc(codigo)}</p>
</article></div>
<script>
// No celular e no tablet, a prévia diminui para caber na tela; na impressão volta ao tamanho A4.
const folha = document.querySelector('.folha');
const caber = () => { folha.style.zoom = ''; const z = Math.min(1, (document.documentElement.clientWidth - 24) / folha.offsetWidth); folha.style.zoom = z < 1 ? z.toFixed(3) : ''; };
caber(); addEventListener('resize', caber);
</script>
</body></html>`;
}
