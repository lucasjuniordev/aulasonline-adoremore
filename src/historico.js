// Histórico do aluno: presença, aulas de sábado abertas, exercícios, provas, fases da trilha e partidas dos jogos.
// Tudo vem do D1. O aluno vê o dele em /aluno/conta; a coordenação em /admin/alunos/historico; o professor, só da turma dele.
import { esc, utc, fmt, fmtHora, TZ, hojeBR } from './comum.js';
import { NOMES_MODULOS, conteudoDo, exerciciosDo } from './conteudo.js';
import { encontrosDo } from './encontros.js';
import { arcadeDo, jogosDo, trilhaDo, resumoJogos } from './jogos.js';

// ---------- Jogos que guardam placar ----------
// melhor: 'maior' (pontos, acertos) ou 'menor' (jogadas, tempo). tempo: valor em décimos de segundo, recorde só sem erro.
const pts = (v) => `${v} pts`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const FLIPERAMA = {
  memoria: { nome: 'Memória de som', melhor: 'menor', min: 6, max: 500, fmt: (v) => plural(v, 'jogada', 'jogadas') },
  relampago: { nome: 'Quiz relâmpago', melhor: 'maior', min: 0, max: 100000, fmt: pts },
};
const segundos = (v) => `${(v / 10).toFixed(1).replace('.', ',')} s`;
const deTotal = (v, t) => `${v}/${t}`;

// Jogos que valem para um módulo: id → definição. Só estes aceitam partidas novas.
export function catalogoJogos(modulo) {
  const cat = {};
  for (const [id, d] of Object.entries(FLIPERAMA)) cat[`fliperama:${id}`] = { ...d, grupo: 'Fliperama' };
  const arcade = arcadeDo(modulo);
  // Ritmo: cada música na tela e no instrumento (o celular escuta pelo microfone).
  for (const m of arcade.ritmo.musicas) {
    cat[`fliperama:ritmo-${m.id}`] = { nome: `Ritmo: ${m.titulo}`, grupo: 'Fliperama', melhor: 'maior', min: 0, max: 1000000, fmt: pts };
    cat[`fliperama:ritmo-mic-${m.id}`] = { nome: `Ritmo no instrumento: ${m.titulo}`, grupo: 'Fliperama', melhor: 'maior', min: 0, max: 1000000, fmt: pts, mic: true };
  }
  // Sala de som: Ouvido e Genius para todos, o jogo do instrumento e os jogos no instrumento.
  const som = arcade.som, sala = 'Sala de som';
  cat['fliperama:ouvido'] = { nome: 'Ouvido', grupo: sala, melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal };
  cat['fliperama:genius'] = { nome: 'Genius', grupo: sala, melhor: 'maior', min: 0, max: 200, fmt: (v) => `sequência de ${v}` };
  if (som.tipo !== 'bateria') cat['fliperama:genius-mic'] = { nome: 'Genius no instrumento', grupo: sala, melhor: 'maior', min: 0, max: 200, fmt: (v) => `sequência de ${v}`, mic: true };
  const e = som.especial;
  for (const m of e.musicas || []) cat[`fliperama:${e.id}-${m.id}`] = { nome: `${e.nome}: ${m.titulo}`, grupo: sala, melhor: 'maior', min: 0, max: 1000000, fmt: pts };
  if (e.id === 'guiado') cat['fliperama:guiado'] = { nome: e.nome, grupo: sala, melhor: 'maior', min: 0, max: 100, fmt: (v) => `${v}% de primeira` };
  if (e.id === 'groove') cat['fliperama:groove'] = { nome: e.nome, grupo: sala, melhor: 'maior', min: 0, max: 50, fmt: (v) => plural(v, 'groove montado', 'grooves montados') };
  const d = som.desafios || { jogos: [] };
  if (d.jogos.includes('microfone')) cat['fliperama:microfone'] = { nome: 'Segure o tempo', grupo: sala, melhor: 'maior', min: 0, max: 100, fmt: (v, t) => (t ? deTotal(v, t) : `${v}% no tempo`), mic: true };
  for (const r of som.rudimentos || []) cat[`fliperama:microfone-${r.id}`] = { nome: `Segure o tempo: ${r.nome}`, grupo: sala, melhor: 'maior', min: 0, max: 100, fmt: (v) => `${v}% no tempo`, mic: true };
  if (d.jogos.includes('ouvir')) {
    cat['fliperama:ouvir-mic'] = { nome: 'Tirar de ouvido', grupo: sala, melhor: 'maior', min: 0, max: 1000, fmt: pts, mic: true };
    cat['fliperama:ouvir'] = { nome: 'Tirar de ouvido (na tela)', grupo: sala, melhor: 'maior', min: 0, max: 1000, fmt: pts };
  }
  if (d.jogos.includes('acorde')) {
    cat['fliperama:acorde-mic'] = { nome: 'Toque o acorde', grupo: sala, melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal, mic: true };
    cat['fliperama:acorde'] = { nome: 'Monte o acorde (na tela)', grupo: sala, melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal };
  }
  return cat;
}
// Jogos que saíram (entraram em outros): não aceitam partida nova, mas as antigas continuam no histórico.
function antigosDe(modulo) {
  const cat = {
    'fliperama:forca': { nome: 'Forca musical', grupo: 'Fliperama', melhor: 'maior', min: 0, max: 500, fmt: (v) => `${plural(v, 'palavra', 'palavras')} seguidas` },
    'fliperama:vf': { nome: 'Verdadeiro ou falso', grupo: 'Fliperama', melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal },
    'fliperama:toque': { nome: { Teclado: 'Toque a tecla', Bateria: 'Toque a peça' }[modulo] || 'Toque no braço', grupo: 'Sala de som', melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal },
    'fliperama:ditado': { nome: 'Ditado de ritmo', grupo: 'Sala de som', melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal },
  };
  if (modulo !== 'Bateria') cat['fliperama:microfone'] = { nome: 'No instrumento', grupo: 'Sala de som', melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal };
  for (const j of jogosDo(modulo)) {
    cat[`treino:${j.id}`] = j.tipo === 'ordem'
      ? { nome: j.titulo, grupo: 'Treino livre', melhor: 'menor', min: 1, max: 36000, tempo: true, fmt: segundos }
      : { nome: j.titulo, grupo: 'Treino livre', melhor: 'maior', min: 0, max: 50, comTotal: true, fmt: deTotal };
  }
  return cat;
}
// Para mostrar partidas antigas de outro módulo (a coordenação pode trocar o módulo do aluno).
const TODOS_JOGOS = Object.assign({}, ...NOMES_MODULOS.map(antigosDe), ...NOMES_MODULOS.map(catalogoJogos));

const inteiro = (v, min, max) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};
// Confere o placar que o navegador mandou. Devolve o que gravar ou null se algo não bate.
export function validarPlacar(modulo, dados) {
  const jogo = String(dados.jogo ?? '');
  const d = catalogoJogos(modulo)[jogo];
  if (!d) return null;
  const valor = inteiro(dados.valor, d.min, d.max);
  const total = d.comTotal ? inteiro(dados.total, 1, 50) : null;
  const erros = d.tempo ? inteiro(dados.erros, 0, 500) : null;
  const estrelas = inteiro(dados.estrelas, 0, 3);
  if (valor == null || estrelas === undefined) return null;
  if (d.comTotal && (total == null || valor > total)) return null;
  if (d.tempo && erros == null) return null;
  return { jogo, valor, total, erros, estrelas: estrelas ?? null };
}

const melhorQue = (d, a, b) => (b == null || (d.melhor === 'menor' ? a < b : a > b));
const valeRecorde = (d, p) => !d.tempo || p.erros === 0;
// Melhor placar de cada jogo: { jogo: { valor, total, vezes, ultima } }.
export function recordesDe(placares) {
  const r = {};
  for (const p of placares) {
    const d = TODOS_JOGOS[p.jogo];
    if (!d) continue;
    const x = (r[p.jogo] ||= { vezes: 0, valor: null, total: null, ultima: p.feita_em });
    x.vezes++;
    if (p.feita_em > x.ultima) x.ultima = p.feita_em;
    if (valeRecorde(d, p) && melhorQue(d, p.valor, x.valor)) { x.valor = p.valor; x.total = p.total; }
  }
  return r;
}

// ---------- Montar o histórico ----------
const diaHora = (iso) => `${iso} 19:00:00`; // 16h em Brasília: a hora da aula, para ordenar a presença no dia certo
const STATUS = { presente: 'Presente', falta: 'Falta', justificada: 'Falta justificada' };
const VERSAO = { resumo: 'o resumo', completo: 'o conteúdo completo' };

function nomes() {
  const ex = {}, pr = {}, fa = {}, en = {};
  for (const m of NOMES_MODULOS) {
    for (const e of exerciciosDo(m)) ex[e.id] ||= e.titulo;
    for (const p of conteudoDo(m).provas) pr[p.id] ||= p.titulo;
    for (const f of trilhaDo(m).fases) fa[f.id] ||= f.titulo;
    for (const e of encontrosDo(m)) en[e.id] ||= e;
  }
  return { ex, pr, fa, en };
}
let NOMES = null;

// dados: { presencas, vistas, progresso, provas, partidas, placares } como vêm do banco.
export function montarHistorico(aluno, dados, agora = new Date()) {
  NOMES ||= nomes();
  const { presencas = [], vistas = [], progresso = [], provas = [], partidas = [], placares = [] } = dados;
  // O nome do jogo no módulo do aluno (o mesmo id pode ter outro nome em outro instrumento).
  const doModulo = { ...antigosDe(aluno.modulo), ...catalogoJogos(aluno.modulo) };
  const defDe = (jogo) => doModulo[jogo] || TODOS_JOGOS[jogo];
  const eventos = [];
  for (const p of presencas) eventos.push({ em: diaHora(p.data), tipo: `presenca presenca--${p.status}`, texto: `Aula de ${p.data.slice(8, 10)}/${p.data.slice(5, 7)}: <b>${STATUS[p.status] || esc(p.status)}</b>` });
  for (const v of vistas) {
    const e = NOMES.en[v.encontro];
    eventos.push({ em: v.primeira_em, tipo: 'aula', texto: `Abriu ${VERSAO[v.versao] || 'a aula'} da <b>${e ? `aula ${e.numero}` : esc(v.encontro)}</b>${e ? `: ${esc(e.titulo)}` : ''}${v.vezes > 1 ? ` <small>(${v.vezes} vezes)</small>` : ''}` });
  }
  for (const p of progresso) eventos.push({ em: p.feito_em, tipo: 'exercicio', texto: `Fez o exercício <b>${esc(NOMES.ex[p.item] || p.item)}</b>` });
  for (const p of provas) eventos.push({ em: p.feita_em, tipo: 'prova', texto: `Fez a <b>${esc(NOMES.pr[p.prova] || p.prova)}</b>: <b class="num">${p.acertos}/${p.total}</b>` });
  for (const p of partidas) eventos.push({ em: p.feita_em, tipo: 'fase', texto: `Concluiu a fase <b>${esc(NOMES.fa[p.fase] || p.fase)}</b> da trilha: <span class="num">${p.acertos}/${p.total}</span>, +${p.xp} XP` });
  // Placar: marca quando foi recorde naquele momento.
  const ate = {};
  for (const p of [...placares].sort((a, b) => a.feita_em.localeCompare(b.feita_em) || a.id - b.id)) {
    const d = defDe(p.jogo);
    if (!d) continue;
    const antes = ate[p.jogo]; // undefined: primeira partida desse jogo
    const vale = valeRecorde(d, p) && melhorQue(d, p.valor, antes ?? null);
    const recorde = vale && antes !== undefined;
    if (vale) ate[p.jogo] = p.valor; else ate[p.jogo] ??= null;
    eventos.push({ em: p.feita_em, tipo: 'jogo', texto: `Jogou <b>${esc(d.nome)}</b>: <span class="num">${d.fmt(p.valor, p.total)}</span>${d.tempo && p.erros ? ` <small>(${plural(p.erros, 'erro', 'erros')})</small>` : ''}${recorde ? ' <span class="hist-selo">recorde</span>' : ''}` });
  }
  eventos.sort((a, b) => b.em.localeCompare(a.em));

  const modulo = aluno.modulo;
  const encontros = encontrosDo(modulo).filter((e) => e.data <= hojeBR(agora));
  const lidas = new Set(vistas.map((v) => v.encontro));
  const idsEx = new Set(exerciciosDo(modulo).map((e) => e.id));
  const melhoresProva = {};
  for (const p of provas) melhoresProva[p.prova] = Math.max(melhoresProva[p.prova] ?? 0, p.acertos / p.total);
  const notas = Object.values(melhoresProva);
  const jogos = resumoJogos(partidas, agora);
  const dias = new Set(eventos.filter((e) => !e.tipo.startsWith('presenca')).map((e) => diaBR(e.em)));
  const recordes = recordesDe(placares);
  return {
    eventos,
    presencas: [...presencas].sort((a, b) => b.data.localeCompare(a.data)),
    provas: [...provas].sort((a, b) => b.feita_em.localeCompare(a.feita_em)).map((p) => ({ ...p, nome: NOMES.pr[p.prova] || p.prova })),
    recordes: Object.entries(recordes).map(([jogo, r]) => ({ jogo, ...r, def: defDe(jogo) })).sort((a, b) => b.ultima.localeCompare(a.ultima)),
    resumo: {
      presentes: presencas.filter((p) => p.status === 'presente').length,
      chamadas: presencas.length,
      aulasLidas: encontros.filter((e) => lidas.has(e.id)).length,
      aulas: encontros.length,
      exercicios: progresso.filter((p) => idsEx.has(p.item)).length,
      totalExercicios: idsEx.size,
      provas: notas.length,
      media: notas.length ? Math.round((notas.reduce((t, x) => t + x, 0) / notas.length) * 100) : null,
      xp: jogos.xp,
      ofensiva: jogos.ofensiva,
      partidas: partidas.length + placares.length,
      diasAtivos: dias.size,
    },
  };
}

// Lê do banco tudo o que entra no histórico de um aluno.
export async function carregarHistorico(env, alunoId) {
  const q = async (sql) => (await env.DB.prepare(sql).bind(alunoId).all()).results;
  const [presencas, vistas, progresso, provas, partidas, placares] = await Promise.all([
    q('SELECT data, status FROM presencas WHERE aluno_id = ?'),
    q('SELECT encontro, versao, vezes, primeira_em, ultima_em FROM aulas_vistas WHERE aluno_id = ?'),
    q('SELECT item, feito_em FROM progresso WHERE aluno_id = ?'),
    q('SELECT prova, acertos, total, feita_em FROM provas WHERE aluno_id = ?'),
    q('SELECT id, fase, acertos, total, xp, concluida, feita_em FROM jogos_partidas WHERE aluno_id = ?'),
    q('SELECT id, jogo, valor, total, erros, estrelas, feita_em FROM placares WHERE aluno_id = ?'),
  ]);
  return { presencas, vistas, progresso, provas, partidas, placares };
}

// ---------- HTML ----------
const diaBR = (s) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(utc(s));
const fmtDiaLongo = fmt({ weekday: 'long', day: '2-digit', month: '2-digit' });
const fmtDiaCurto = fmt({ day: '2-digit', month: '2-digit', year: '2-digit' });
const ICONES = {
  presenca: '<path d="M8 3v3M16 3v3M4 8h16M5 5h14v15H5z"/><path d="m9 14 2 2 4-4"/>',
  aula: '<path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3Z"/><path d="M18 8h2v13H7"/>',
  exercicio: '<circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  prova: '<path d="M9 4h6v3H9z"/><path d="M7 5H5v16h14V5h-2"/><path d="m9 14 2 2 4-4"/>',
  fase: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7Z"/>',
  jogo: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="15.5" cy="11.5" r="1"/><circle cx="17.5" cy="13.5" r="1"/>',
};
const icone = (tipo) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[tipo.split(' ')[0]]}</svg>`;

// opcoes: { limite: eventos na linha do tempo (0 = todos), tudo: link "ver tudo" }
export function historicoHTML(h, { limite = 40, tudo = '' } = {}) {
  const r = h.resumo;
  const tile = (valor, rotulo, sub = '') => `<div class="hist-tile"><b class="num">${valor}</b><span>${rotulo}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const resumo = `<div class="hist-resumo">
  ${tile(r.chamadas ? `${r.presentes}/${r.chamadas}` : '0', 'presença')}
  ${tile(r.aulas ? `${r.aulasLidas}/${r.aulas}` : '0', 'aulas lidas')}
  ${tile(`${r.exercicios}/${r.totalExercicios}`, 'exercícios')}
  ${tile(r.provas ? `${r.media}%` : '—', r.provas ? 'média nas provas' : 'provas', r.provas ? `em ${plural(r.provas, 'prova feita', 'provas feitas')}` : 'nenhuma feita ainda')}
  ${tile(r.xp, 'XP', r.ofensiva ? `ofensiva de ${plural(r.ofensiva, 'dia', 'dias')}` : '')}
  ${tile(r.partidas, 'partidas', r.diasAtivos ? `em ${plural(r.diasAtivos, 'dia', 'dias')}` : '')}
</div>`;

  const recordes = h.recordes.length ? `<ul class="hist-recordes">${h.recordes.map((x) => `<li><span class="hist-recordes__jogo"><b>${esc(x.def.nome)}</b><small>${esc(x.def.grupo)}, ${plural(x.vezes, 'partida', 'partidas')}</small></span><span class="hist-recordes__valor num">${x.valor == null ? '0' : x.def.fmt(x.valor, x.total)}</span></li>`).join('')}</ul>`
    : '<p class="dica">Os recordes aparecem aqui depois da primeira partida no Fliperama ou na Sala de som.</p>';

  const provas = h.provas.length ? `<ul class="hist-lista">${h.provas.map((p) => `<li><span>${esc(p.nome)}<small>${fmtDiaCurto.format(utc(p.feita_em))}, ${fmtHora.format(utc(p.feita_em))}</small></span><b class="num${p.acertos / p.total >= 0.7 ? ' hist-ok' : ''}">${p.acertos}/${p.total}</b></li>`).join('')}</ul>`
    : '<p class="dica">Nenhuma prova feita ainda.</p>';

  const presencas = h.presencas.length ? `<ul class="hist-lista">${h.presencas.map((p) => `<li><span class="num">${p.data.split('-').reverse().join('/')}</span><span class="st st--${esc(p.status)}">${STATUS[p.status] || esc(p.status)}</span></li>`).join('')}</ul>`
    : '<p class="dica">A presença aparece aqui depois que o professor marcar a chamada.</p>';

  const lista = limite ? h.eventos.slice(0, limite) : h.eventos;
  const grupos = [];
  for (const e of lista) {
    const d = diaBR(e.em);
    if (grupos.at(-1)?.dia !== d) grupos.push({ dia: d, itens: [] });
    grupos.at(-1).itens.push(e);
  }
  const hora = (e) => (e.tipo.startsWith('presenca') ? '16h' : fmtHora.format(utc(e.em)));
  const linha = grupos.length ? `<ol class="hist-tempo">${grupos.map((g) => `<li><h3>${fmtDiaLongo.format(utc(diaHora(g.dia)))}</h3><ul>${g.itens.map((e) => `<li class="hist-ev hist-ev--${e.tipo}">${icone(e.tipo)}<p>${e.texto}</p><time>${hora(e)}</time></li>`).join('')}</ul></li>`).join('')}</ol>
${limite && h.eventos.length > limite && tudo ? `<p><a class="hist-tudo" href="${esc(tudo)}">Ver as ${h.eventos.length} atividades</a></p>` : ''}`
    : '<p class="dica">Ainda não tem nada aqui. Abra a aula, faça um exercício ou jogue uma partida.</p>';

  return `<link rel="stylesheet" href="/historico.css">
<section class="hist" aria-labelledby="hist-titulo">
<h2 class="hist-titulo" id="hist-titulo">Histórico</h2>
${resumo}
<div class="hist-grade">
  <section class="hist-cartao"><h3>Linha do tempo</h3>${linha}</section>
  <div>
    <section class="hist-cartao"><h3>Recordes</h3>${recordes}</section>
    <section class="hist-cartao"><h3>Provas</h3>${provas}</section>
    <section class="hist-cartao"><h3>Presença</h3>${presencas}</section>
  </div>
</div>
</section>`;
}
