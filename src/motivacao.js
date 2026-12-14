// Motivação: missões do dia, XP e nível, medalhas e o desafio da semana da turma.
// Quase tudo sai do que o histórico já guarda (fases da trilha, placares, provas, presença, exercícios):
// nada de tabela nova para missão ou medalha. Só o jeito de aparecer no placar da turma fica em alunos
// (placar_mostrar e apelido, migração 0010).
import { esc, utc, TZ, PRIMEIRO, hojeBR } from './comum.js';
import { NOMES_MODULOS } from './conteudo.js';
import { catalogoJogos, montarHistorico } from './historico.js';
import { trilhaDo, resumoJogos, estrelasFase } from './jogos.js';

// ---------- Dias e semanas (horário de Brasília) ----------
const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
export const diaDe = (s) => fmtDia.format(utc(s));
const somaDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const diaSemana = (dia) => new Date(`${dia}T12:00:00Z`).getUTCDay(); // 0 domingo
export const segundaDe = (dia) => somaDias(dia, -((diaSemana(dia) + 6) % 7));
// Brasília não tem horário de verão desde 2019: meia-noite aqui é 03:00 em UTC, o formato do D1.
const inicioUTC = (dia) => `${dia} 03:00:00`;

// ---------- Desafio da semana ----------
// Jogos que existem em todos os módulos, num rodízio fixo a partir da semana de 23/11/2026.
const RODIZIO = [
  { jogo: 'fliperama:genius', arcade: 'genius', regra: 'Quem repetir a maior sequência fica no topo.' },
  { jogo: 'fliperama:relampago', arcade: 'relampago', regra: 'Quem fizer mais pontos em 60 segundos fica no topo.' },
  { jogo: 'fliperama:ouvido', arcade: 'ouvido', regra: 'Quem acertar mais notas de ouvido fica no topo.' },
  { jogo: 'fliperama:memoria', arcade: 'memoria', regra: 'Quem achar todos os pares de som com menos jogadas fica no topo.' },
];
const SEMANA_ZERO = '2026-11-23';
export function desafioDaSemana(dia = hojeBR()) {
  const segunda = segundaDe(dia);
  const n = Math.round((Date.parse(segunda) - Date.parse(SEMANA_ZERO)) / (7 * 864e5));
  const r = RODIZIO[((n % RODIZIO.length) + RODIZIO.length) % RODIZIO.length];
  return { ...r, segunda, domingo: somaDias(segunda, 6), de: inicioUTC(segunda), ate: inicioUTC(somaDias(segunda, 7)) };
}

// ---------- Catálogo de todos os módulos (para saber o grupo de cada jogo) ----------
let CATALOGO = null;
const catalogo = () => (CATALOGO ||= Object.assign({}, ...NOMES_MODULOS.map(catalogoJogos)));
// Jogos no instrumento de verdade (o celular escuta): os do catálogo marcados com mic.
const noInstrumento = (jogo) => Boolean(catalogo()[jogo]?.mic);

// ---------- Missões do dia ----------
// A primeira é sempre a fase da trilha (é ela que mantém a ofensiva). As outras duas mudam todo dia,
// sorteadas pelo aluno e pela data: o mesmo dia mostra as mesmas missões em qualquer aparelho.
export const XP_MISSAO = 10;
export const XP_DIA_COMPLETO = 20;
const doGrupo = (g) => (d) => d.placares.filter((p) => catalogo()[p.jogo]?.grupo === g).length;
const FIXA = { id: 'fase', texto: 'Conclua uma fase da trilha', sub: 'mantém a ofensiva', meta: 1, conta: (d) => d.fases };
const SORTEIO = [
  { id: 'sala', texto: 'Jogue uma partida na Sala de som', meta: 1, conta: doGrupo('Sala de som') },
  { id: 'fliperama', texto: 'Jogue 2 partidas no Fliperama', meta: 2, conta: doGrupo('Fliperama') },
  { id: 'ritmo', texto: 'Toque uma música no Ritmo', meta: 1, conta: (d) => d.placares.filter((p) => p.jogo.startsWith('fliperama:ritmo-')).length },
  { id: 'estrelas', texto: 'Ganhe 3 estrelas num jogo ou numa fase', sub: 'na trilha, 3 estrelas é terminar sem errar', meta: 1, conta: (d) => d.placares.filter((p) => p.estrelas === 3).length + (d.fases3 || 0) },
  { id: 'memoria', texto: 'Ache todos os pares na Memória de som', meta: 1, conta: (d) => d.placares.filter((p) => p.jogo === 'fliperama:memoria').length },
  { id: 'desafio', texto: 'Jogue no seu instrumento de verdade', sub: 'Ritmo, Genius, Tirar de ouvido ou acorde, com o microfone', meta: 1, conta: (d) => d.placares.filter((p) => noInstrumento(p.jogo)).length },
  { id: 'semana', texto: 'Jogue o desafio da semana', meta: 1, conta: (d) => d.placares.filter((p) => p.jogo === desafioDaSemana(d.dia).jogo).length },
  { id: 'genius', texto: 'Chegue à sequência 5 no Genius', meta: 1, conta: (d) => d.placares.filter((p) => p.jogo === 'fliperama:genius' && p.valor >= 5).length },
];
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function missoesDoDia(alunoId, dia) {
  const sorteadas = [...SORTEIO].sort((a, b) => hash(`${alunoId}:${dia}:${a.id}`) - hash(`${alunoId}:${dia}:${b.id}`)).slice(0, 2);
  return [FIXA, ...sorteadas];
}
const NOME_SEMANA = (dia) => catalogo()[desafioDaSemana(dia).jogo]?.nome;

// Agrupa as atividades por dia: { dia: { dia, fases, placares } }.
function porDia(partidas, placares) {
  const dias = {};
  const de = (dia) => (dias[dia] ||= { dia, fases: 0, placares: [] });
  for (const p of partidas) if (p.concluida) { const d = de(diaDe(p.feita_em)); d.fases++; if (estrelasFase(p.acertos, p.total) === 3) d.fases3 = (d.fases3 || 0) + 1; }
  for (const p of placares) de(diaDe(p.feita_em)).placares.push(p);
  return dias;
}
function avaliar(alunoId, d) {
  return missoesDoDia(alunoId, d.dia).map((m) => {
    const atual = Math.min(m.conta(d), m.meta);
    return { id: m.id, texto: m.texto, sub: m.id === 'semana' ? NOME_SEMANA(d.dia) : m.sub || '', meta: m.meta, atual, feita: atual >= m.meta };
  });
}

// ---------- Nível ----------
// Nível 2 com 100 XP, 3 com 300, 4 com 600, 5 com 1000: cada nível pede 100 XP a mais que o anterior.
const baseNivel = (n) => 50 * n * (n - 1);
export function nivelDe(xp) {
  let n = 1;
  while (xp >= baseNivel(n + 1)) n++;
  return { n, de: baseNivel(n), ate: baseNivel(n + 1) };
}

// ---------- Medalhas ----------
function maiorSequencia(dias) {
  const ord = [...dias].sort();
  let maior = 0, atual = 0, antes = null;
  for (const d of ord) { atual = antes && somaDias(antes, 1) === d ? atual + 1 : 1; maior = Math.max(maior, atual); antes = d; }
  return maior;
}
const ICONES = {
  fogo: '<path d="M12 22c4.4 0 7-3 7-6.8 0-4.2-3.2-6.6-4.6-10.2-.3-.8-1.3-1-1.8-.3-1 1.4-1.4 3.3-1.4 4.6-.8-.9-1.4-2-1.6-3-.2-.7-1.1-.9-1.5-.3C6.6 8.3 5 10.8 5 15.2 5 19 7.6 22 12 22Z"/>',
  estrela: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  alvo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  nota: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  prova: '<path d="M9 4h6v3H9z"/><path d="M7 5H5v16h14V5h-2"/><path d="m9 14 2 2 4-4"/>',
  trilha: '<path d="M4 20c4 0 4-6 8-6s4-6 8-6"/><circle cx="4" cy="20" r="1.5"/><circle cx="20" cy="8" r="1.5"/><path d="M20 3v5"/>',
  fone: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="2"/><rect x="17" y="14" width="4" height="6" rx="2"/>',
  microfone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  calendario: '<path d="M8 3v3M16 3v3M4 8h16M5 5h14v15H5z"/><path d="m9 14 2 2 4-4"/>',
  mao: '<circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  trofeu: '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z"/>',
  missao: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8.5 10 1.5 1.5 3-3M8.5 16l1.5 1.5 3-3M15 10h1M15 16h1"/>',
  nivel: '<path d="M12 3 4 7v6c0 4 3.5 7 8 8 4.5-1 8-4 8-8V7Z"/><path d="m8.5 12.5 3.5-3.5 3.5 3.5"/>',
};
export const iconeMedalha = (nome) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome] || ICONES.estrela}</svg>`;

// ---------- Estado completo ----------
// dados: o que carregarHistorico devolve ({ presencas, vistas, progresso, provas, partidas, placares }).
export function estadoMotivacao(aluno, dados, agora = new Date()) {
  const { presencas = [], progresso = [], provas = [], partidas = [], placares = [] } = dados;
  const hoje = hojeBR(agora);
  const dias = porDia(partidas, placares);
  // XP: o da trilha mais o das missões cumpridas em todos os dias.
  let xpMissoes = 0, diasCompletos = 0;
  for (const d of Object.values(dias)) {
    const ms = avaliar(aluno.id, d);
    xpMissoes += ms.filter((m) => m.feita).length * XP_MISSAO;
    if (ms.every((m) => m.feita)) { xpMissoes += XP_DIA_COMPLETO; diasCompletos++; }
  }
  const trilha = resumoJogos(partidas, agora);
  const xp = trilha.xp + xpMissoes;
  const missoes = avaliar(aluno.id, dias[hoje] || { dia: hoje, fases: 0, placares: [] });
  const nivel = nivelDe(xp);

  // Medalhas: { id, nome, desc, icone, atual, meta }. Ganha quando atual chega na meta.
  const dosJogos = (f) => placares.filter(f);
  const melhor = (jogo) => Math.max(0, ...dosJogos((p) => p.jogo === jogo).map((p) => p.valor));
  const fasesModulo = trilhaDo(aluno.modulo).fases.map((f) => f.id);
  const salaModulo = Object.entries(catalogoJogos(aluno.modulo)).filter(([, d]) => d.grupo === 'Sala de som').map(([k]) => k);
  // A Sala de som conta cada jogo uma vez: as músicas da Batida (ou da Linha de baixo) valem como um jogo só,
  // e jogar na tela ou no instrumento é o mesmo jogo.
  const base = (k) => k.replace(/^(fliperama:(?:batida|linha))-.+$/, '$1').replace(/-mic$/, '');
  const salaMeta = new Set(salaModulo.map(base));
  const jogadosSala = new Set(dosJogos((p) => salaModulo.includes(p.jogo)).map((p) => base(p.jogo)));
  // No instrumento: 2 estrelas num jogo com o microfone (as partidas antigas do "No instrumento" valem pelos 70%).
  const microOk = dosJogos((p) => noInstrumento(p.jogo) || p.jogo === 'fliperama:microfone').some((p) => p.estrelas >= 2 || (p.jogo === 'fliperama:microfone' && (p.total ? p.valor / p.total >= 0.7 : p.valor >= 70)));
  const semanasDesafio = new Set(dosJogos((p) => p.jogo === desafioDaSemana(diaDe(p.feita_em)).jogo).map((p) => segundaDe(diaDe(p.feita_em))));
  const ritmo3 = new Set(dosJogos((p) => p.jogo.startsWith('fliperama:ritmo-') && p.estrelas === 3).map((p) => p.jogo));
  const feitasModulo = trilha.feitas.filter((f) => fasesModulo.includes(f)).length;
  const ofensiva = maiorSequencia(new Set(partidas.filter((p) => p.concluida).map((p) => diaDe(p.feita_em))));
  const M = (id, nome, desc, icone, atual, meta) => ({ id, nome, desc, icone, atual: Math.min(atual, meta), meta, ganha: atual >= meta });
  const medalhas = [
    M('ofensiva-3', '3 dias seguidos', 'Uma fase por dia, 3 dias.', 'fogo', ofensiva, 3),
    M('ofensiva-7', '7 dias seguidos', 'Uma fase por dia, 7 dias.', 'fogo', ofensiva, 7),
    M('ofensiva-30', '30 dias seguidos', 'Uma fase por dia, 30 dias.', 'fogo', ofensiva, 30),
    M('dia-completo', 'Dia completo', 'As 3 missões num dia.', 'missao', diasCompletos, 1),
    M('semana-missoes', 'Missão cumprida', 'As 3 missões em 7 dias.', 'missao', diasCompletos, 7),
    M('nivel-5', 'Nível 5', 'Chegue a 1000 XP.', 'nivel', nivel.n, 5),
    M('trilha', 'Trilha completa', 'Todas as fases da trilha.', 'trilha', feitasModulo, fasesModulo.length || 1),
    M('prova-10', 'Prova gabaritada', 'Uma prova sem nenhum erro.', 'prova', provas.some((p) => p.acertos === p.total) ? 1 : 0, 1),
    M('genius-10', 'Genius 10', 'Sequência de 10 no Genius.', 'raio', melhor('fliperama:genius'), 10),
    M('tres-estrelas', 'Três estrelas', '3 estrelas num jogo ou numa fase.', 'estrela', dosJogos((p) => p.estrelas === 3).length + partidas.filter((p) => p.concluida && estrelasFase(p.acertos, p.total) === 3).length, 1),
    M('maestro', 'Maestro', '3 estrelas em 3 músicas do Ritmo.', 'nota', ritmo3.size, 3),
    M('sala', 'Explorador da Sala de som', 'Todos os jogos da Sala de som.', 'fone', [...salaMeta].filter((k) => jogadosSala.has(k)).length, salaMeta.size || 1),
    M('microfone', 'No instrumento', '2 estrelas num jogo no instrumento.', 'microfone', microOk ? 1 : 0, 1),
    M('desafiante', 'Desafiante', 'Desafio da semana em 4 semanas.', 'trofeu', semanasDesafio.size, 4),
    M('presenca', 'Sempre presente', 'Presente em 4 sábados.', 'calendario', presencas.filter((p) => p.status === 'presente').length, 4),
    M('exercicios', 'Mão na massa', '10 exercícios feitos.', 'mao', progresso.length, 10),
  ];
  return { xp, xpTrilha: trilha.xp, xpMissoes, nivel, missoes, diasCompletos, medalhas, trilha };
}

// O histórico com o XP total (trilha e missões), para a área do aluno, o painel e o professor.
export function historicoComXP(aluno, dados, agora = new Date()) {
  const h = montarHistorico(aluno, dados, agora);
  const mot = estadoMotivacao(aluno, dados, agora);
  h.resumo.xp = mot.xp;
  return { h, mot };
}

// ---------- Placar da turma ----------
const idadeAdulta = (a) => Number(a.idade) >= 18;
// NULL: o padrão pela idade (maiores de 18 aparecem, menores não). 1 aparece, 0 não.
export const apareceNoPlacar = (a) => (a.placar_mostrar == null ? idadeAdulta(a) : Number(a.placar_mostrar) === 1);
export function validarApelido(v) {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return { apelido: null };
  if (s.length < 2 || s.length > 20) return { erro: 'O apelido precisa ter de 2 a 20 letras.' };
  if (!/^[\p{L}\p{N} ._-]+$/u.test(s)) return { erro: 'Use só letras, números, espaço, ponto, hífen ou sublinhado no apelido.' };
  if ((s.match(/\d/g) || []).length > 4) return { erro: 'O apelido não pode ter tantos números.' };
  return { apelido: s };
}

// placares: as partidas da semana naquele jogo e módulo; alunos: quem jogou (com nome, idade e preferências).
export function montarPlacar(def, placares, alunos, euId) {
  const menor = def?.melhor === 'menor';
  const porAluno = {};
  for (const p of placares) {
    const x = porAluno[p.aluno_id];
    if (!x || (menor ? p.valor < x.valor : p.valor > x.valor) || (p.valor === x.valor && p.feita_em < x.feita_em)) porAluno[p.aluno_id] = p;
  }
  const quem = Object.fromEntries(alunos.map((a) => [a.id, a]));
  const linhas = Object.values(porAluno).filter((p) => quem[p.aluno_id])
    .sort((a, b) => (menor ? a.valor - b.valor : b.valor - a.valor) || a.feita_em.localeCompare(b.feita_em))
    .map((p, i) => ({ pos: i + 1, alunoId: p.aluno_id, valor: p.valor, total: p.total, aluno: quem[p.aluno_id] }));
  // Nome no placar: o apelido ou o primeiro nome; com dois iguais, a inicial do sobrenome.
  const visiveis = linhas.filter((l) => apareceNoPlacar(l.aluno));
  const primeiros = {};
  for (const l of visiveis) if (!l.aluno.apelido) primeiros[PRIMEIRO(l.aluno.nome)] = (primeiros[PRIMEIRO(l.aluno.nome)] || 0) + 1;
  const nome = (a) => {
    if (a.apelido) return a.apelido;
    const p = PRIMEIRO(a.nome), partes = String(a.nome).trim().split(/\s+/);
    return primeiros[p] > 1 && partes.length > 1 ? `${p} ${partes.at(-1)[0]}.` : p;
  };
  // Quem não aparece some do placar dos outros. Ele mesmo vê a própria posição, marcada como só dele.
  const mostradas = linhas.filter((l) => apareceNoPlacar(l.aluno) || l.alunoId === euId);
  let pos = 0;
  const comPos = mostradas.map((l) => ({ ...l, pos: apareceNoPlacar(l.aluno) ? ++pos : null, nome: nome(l.aluno), eu: l.alunoId === euId, escondido: !apareceNoPlacar(l.aluno) }));
  // Posição de quem está escondido: onde ficaria entre os que aparecem.
  for (const l of comPos) if (l.escondido) l.pos = comPos.filter((x) => !x.escondido && linhas.findIndex((y) => y.alunoId === x.alunoId) < linhas.findIndex((y) => y.alunoId === l.alunoId)).length + 1;
  return comPos;
}

export async function carregarSemana(env, aluno, agora = new Date()) {
  const s = desafioDaSemana(hojeBR(agora));
  const def = catalogoJogos(aluno.modulo)[s.jogo];
  const { results: placares } = await env.DB.prepare('SELECT aluno_id, valor, total, feita_em FROM placares WHERE jogo = ? AND modulo = ? AND feita_em >= ? AND feita_em < ?')
    .bind(s.jogo, aluno.modulo, s.de, s.ate).all();
  const ids = [...new Set(placares.map((p) => p.aluno_id))];
  const alunos = ids.length
    ? (await env.DB.prepare(`SELECT a.*, i.nome, i.idade FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id WHERE a.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results
    : [];
  return { ...s, def, linhas: montarPlacar(def, placares, alunos, aluno.id) };
}

// ---------- HTML ----------
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>';

export function missoesHTML(mot) {
  const feitas = mot.missoes.filter((m) => m.feita).length;
  const todas = feitas === mot.missoes.length;
  return `<section class="missoes${todas ? ' missoes--todas' : ''}" data-missoes aria-labelledby="missoes-titulo">
  <div class="missoes__topo"><h2 id="missoes-titulo">Missões do dia</h2><span class="missoes__conta num">${feitas} de ${mot.missoes.length}</span></div>
  <ul>${mot.missoes.map((m) => `<li class="missao${m.feita ? ' missao--feita' : ''}" data-missao="${m.id}"><a class="missao__ir" href="/aluno/jogos?ir=${m.id}" data-ir="${m.id}" aria-label="${esc(m.texto)}: mostrar onde fazer">
    <span class="missao__check">${m.feita ? CHECK : ''}</span>
    <span class="missao__txt"><b>${esc(m.texto)}</b>${m.sub ? `<small>${esc(m.sub)}</small>` : ''}${m.meta > 1 ? `<span class="missao__barra" style="--p:${Math.round((m.atual / m.meta) * 100)}%"><i></i></span>` : ''}</span>
    <span class="missao__xp num">${m.meta > 1 && !m.feita ? `${m.atual}/${m.meta}` : `+${XP_MISSAO} XP`}</span><svg class="missao__seta" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>
  </li>`).join('')}</ul>
  <p class="missoes__bonus">${todas ? `Missões cumpridas! Você ganhou mais ${XP_DIA_COMPLETO} XP hoje. Amanhã tem outras.` : `Cumpra as 3 e ganhe mais ${XP_DIA_COMPLETO} XP.`}</p>
</section>`;
}

export function nivelHTML(mot) {
  const { n, de, ate } = mot.nivel;
  const p = Math.round(((mot.xp - de) / (ate - de)) * 100);
  return `<section class="nivel" aria-label="Seu nível">
  <span class="nivel__selo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3.5 6v6.5c0 4.3 3.6 7.7 8.5 9.5 4.9-1.8 8.5-5.2 8.5-9.5V6Z"/></svg><b class="num">${n}</b></span>
  <div class="nivel__info">
    <p class="nivel__nome">Nível ${n}</p>
    <span class="nivel__barra" style="--p:${p}%" role="progressbar" aria-valuemin="${de}" aria-valuemax="${ate}" aria-valuenow="${mot.xp}" aria-label="XP até o próximo nível"><i></i></span>
    <p class="nivel__falta"><b class="num">${mot.xp} XP</b>, faltam <span class="num">${ate - mot.xp}</span> para o nível ${n + 1}</p>
  </div>
</section>`;
}

export function medalhasHTML(mot) {
  const ganhas = mot.medalhas.filter((m) => m.ganha).length;
  const ord = [...mot.medalhas].sort((a, b) => Number(b.ganha) - Number(a.ganha));
  return `<section class="cartao medalhas" aria-labelledby="medalhas-titulo">
  <div class="medalhas__topo"><h2 id="medalhas-titulo">Medalhas</h2><span class="num">${ganhas} de ${mot.medalhas.length}</span></div>
  <ul>${ord.map((m) => `<li class="medalha${m.ganha ? ' medalha--ganha' : ''}" data-icone="${m.icone}">
    <span class="medalha__selo">${iconeMedalha(m.icone)}</span>
    <b>${esc(m.nome)}</b>
    <small>${esc(m.desc)}</small>
    ${m.ganha ? '<span class="medalha__ok">Conquistada</span>' : m.meta > 1 ? `<span class="medalha__barra" style="--p:${Math.round((m.atual / m.meta) * 100)}%" aria-label="${m.atual} de ${m.meta}"><i></i></span>` : ''}
  </li>`).join('')}</ul>
</section>`;
}

const fmtCurto = (dia) => dia.split('-').reverse().slice(0, 2).join('/');
// revisao: no modo revisão da coordenação não tem placar (não é um aluno de verdade).
export function semanaHTML(s, aluno, { revisao = false, conta = '/aluno/conta#placar' } = {}) {
  const def = s.def || {};
  const linhas = s.linhas || [];
  const eu = linhas.find((l) => l.eu);
  // Os 10 primeiros que aparecem e, no lugar dele, o próprio aluno (mesmo fora dos 10 ou escondido).
  const top = new Set(linhas.filter((l) => !l.escondido).slice(0, 10));
  const lista = linhas.filter((l) => top.has(l) || l.eu);
  const valor = (l) => (def.fmt ? def.fmt(l.valor, l.total) : l.valor);
  const html = lista.length
    ? `<ol class="turma">${lista.map((l) => `<li class="${l.eu ? `eu${l.escondido ? ' escondido' : ''}` : ''}"><span class="turma__pos turma__pos--${l.pos} num">${l.pos}</span><span class="turma__nome">${l.escondido ? 'Você <small>só você vê</small>' : `${esc(l.nome)}${l.eu ? ' <small>você</small>' : ''}`}</span><b class="num">${valor(l)}</b></li>`).join('')}</ol>`
    : `<p class="dica">${revisao ? 'Na área do aluno, aqui aparece o placar da turma desta semana.' : 'Ninguém jogou ainda esta semana. Que tal ser o primeiro?'}</p>`;
  return `<section class="semana" data-semana aria-labelledby="semana-titulo">
  <div class="semana__topo">
    <span class="semana__selo">${iconeMedalha('trofeu')}</span>
    <div><p class="semana__rotulo">Desafio da semana</p><h2 id="semana-titulo">${esc(def.nome || 'Jogo')}</h2><small>de ${fmtCurto(s.segunda)} até domingo, ${fmtCurto(s.domingo)}</small></div>
  </div>
  <p class="semana__regra">${esc(s.regra)} Vale o melhor de cada um, na turma de ${esc(aluno.modulo)}.</p>
  ${html}
  <div class="semana__pe"><button type="button" class="btn" data-arcade="${esc(s.arcade)}">Jogar agora</button>${revisao ? '' : `<a href="${esc(conta)}">Como eu apareço</a>`}</div>
</section>`;
}

export function placarFormHTML(aluno) {
  const mostra = apareceNoPlacar(aluno);
  return `<section class="cartao" id="placar" aria-labelledby="placar-titulo">
  <h2 id="placar-titulo">Placar da turma</h2>
  <p class="dica">No desafio da semana, a turma vê só o primeiro nome ou o apelido que você escolher. ${idadeAdulta(aluno) ? '' : 'Para quem tem menos de 18 anos, o padrão é não aparecer.'}</p>
  <form method="post" action="/aluno/placar" class="form">
    <label class="form__check"><input type="checkbox" name="mostrar" value="1"${mostra ? ' checked' : ''}> Aparecer no placar da turma</label>
    <label><span>Apelido <small>opcional</small></span><input name="apelido" maxlength="20" autocomplete="off" value="${esc(aluno.apelido || '')}" placeholder="${esc(PRIMEIRO(aluno.nome))}"></label>
    <button class="btn" type="submit">Salvar</button>
  </form>
</section>`;
}

export const resumoMedalhas = (mot) => plural(mot.medalhas.filter((m) => m.ganha).length, 'medalha', 'medalhas');
