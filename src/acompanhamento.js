// Acompanhamento para a coordenação e o professor:
// - resumo da semana de cada aluno, pronto para mandar no WhatsApp (para o aluno ou para o responsável);
// - quem sumiu: sem entrar nem fazer nada na área do aluno há mais de 7 dias.
import { PROD_HOST, PRIMEIRO, destinatario, utc, hojeBR } from './comum.js';
import { conteudoDo } from './conteudo.js';
import { encontrosDo } from './encontros.js';
import { trilhaDo } from './jogos.js';
import { estadoMotivacao, diaDe } from './motivacao.js';
import { FERRAMENTAS, minutos, progressoLicao } from './treino.js';

export const DIAS_SUMIDO = 7;
const somaDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const curto = (dia) => dia.split('-').reverse().slice(0, 2).join('/');
const STATUS = { presente: 'presente', falta: 'falta', justificada: 'falta justificada' };

// Lê de uma vez tudo o que entra no acompanhamento, já separado por aluno: { id: { placares, partidas, ... } }.
export async function carregarAcompanhamento(env) {
  const q = async (sql) => (await env.DB.prepare(sql).all()).results;
  const talvez = async (sql) => { try { return await q(sql); } catch { return []; } }; // tabelas de migrações novas
  const [placares, partidas, provas, progresso, vistas, presencas, atividade, gravacoes] = await Promise.all([
    q('SELECT id, aluno_id, jogo, valor, total, erros, estrelas, feita_em FROM placares'),
    q('SELECT id, aluno_id, fase, acertos, total, xp, concluida, feita_em FROM jogos_partidas'),
    q('SELECT aluno_id, prova, acertos, total, feita_em FROM provas'),
    q('SELECT aluno_id, item, feito_em FROM progresso'),
    q('SELECT aluno_id, encontro, versao, vezes, primeira_em, ultima_em FROM aulas_vistas'),
    q('SELECT aluno_id, data, status FROM presencas'),
    talvez("SELECT aluno_id, dia, tipo, item, segundos, vezes FROM atividade WHERE dia >= date('now', '-70 days')"),
    talvez('SELECT aluno_id, tipo, criada_em FROM gravacoes'),
  ]);
  const por = {};
  const de = (id) => (por[id] ||= vazio());
  for (const [nome, lista] of Object.entries({ placares, partidas, provas, progresso, vistas, presencas, atividade, gravacoes })) for (const r of lista) de(r.aluno_id)[nome].push(r);
  return por;
}
const vazio = () => ({ placares: [], partidas: [], provas: [], progresso: [], vistas: [], presencas: [], atividade: [], gravacoes: [] });

// Última coisa que o aluno fez (ou a última visita), em UTC "AAAA-MM-DD HH:MM:SS"; null se nunca entrou.
export function ultimaAtividade(aluno, dados = vazio()) {
  const datas = [aluno.ultimo_acesso,
    ...dados.placares.map((x) => x.feita_em), ...dados.partidas.map((x) => x.feita_em), ...dados.provas.map((x) => x.feita_em),
    ...dados.progresso.map((x) => x.feito_em), ...dados.vistas.map((x) => x.ultima_em)].filter(Boolean);
  return datas.length ? datas.sort().at(-1) : null;
}
// { dias, nunca } ou null quando o aluno está em dia. Quem nunca entrou só conta depois de 7 dias com o acesso criado.
export function sumido(aluno, dados, agora = new Date()) {
  const ult = ultimaAtividade(aluno, dados);
  const desde = ult || aluno.criado_em;
  const dias = desde ? Math.floor((agora - utc(desde)) / 864e5) : 0;
  return dias > DIAS_SUMIDO ? { dias, nunca: !ult } : null;
}

export function mensagemSumido(aluno, s) {
  const d = destinatario(aluno);
  const nome = PRIMEIRO(aluno.nome);
  return [
    d.nome ? `Oi, ${d.nome}!` : 'Olá!',
    d.aluno
      ? `Aqui é da coordenação das aulas de música. Faz ${s.dias} dias que você não entra na área do aluno. Tem a aula, os jogos e o desafio da semana esperando você por lá.`
      : `Aqui é da coordenação das aulas de música. Faz ${s.dias} dias que ${nome} não entra na área do aluno. Se puder, dê um lembrete para treinar um pouquinho esta semana.`,
    '',
    `https://${PROD_HOST}/aluno`,
    '',
    'Qualquer dúvida, é só chamar aqui. Deus abençoe!',
  ].join('\n');
}

// Resumo dos últimos 7 dias (hoje incluído). Devolve { linhas, texto, ativo }.
// licao: a lição de casa atual da turma (opcional).
export function resumoSemana(aluno, dados = vazio(), agora = new Date(), { licao = null } = {}) {
  const hoje = hojeBR(agora), ini = somaDias(hoje, -6);
  const naSemana = (s) => { if (!s) return false; const d = diaDe(s); return d >= ini && d <= hoje; };
  const p = {
    placares: dados.placares.filter((x) => naSemana(x.feita_em)),
    partidas: dados.partidas.filter((x) => naSemana(x.feita_em)),
    provas: dados.provas.filter((x) => naSemana(x.feita_em)),
    progresso: dados.progresso.filter((x) => naSemana(x.feito_em)),
    vistas: dados.vistas.filter((x) => naSemana(x.ultima_em) || naSemana(x.primeira_em)),
  };
  const dias = new Set([...p.placares.map((x) => x.feita_em), ...p.partidas.map((x) => x.feita_em), ...p.provas.map((x) => x.feita_em), ...p.progresso.map((x) => x.feito_em), ...p.vistas.map((x) => x.ultima_em)].map(diaDe));
  for (const x of dados.atividade || []) if (x.dia >= ini && x.dia <= hoje && x.segundos >= 30) dias.add(x.dia);
  const linhas = [];
  if (dias.size) linhas.push(`Treinou em ${dias.size === 1 ? '1 dia' : `${dias.size} dias`}`);
  for (const x of dados.presencas.filter((x) => x.data >= ini && x.data <= hoje).sort((a, b) => a.data.localeCompare(b.data))) linhas.push(`Presença no sábado ${curto(x.data)}: ${STATUS[x.status] || x.status}`);
  const encontros = Object.fromEntries(encontrosDo(aluno.modulo).map((e) => [e.id, e]));
  const aulas = [...new Set(p.vistas.map((v) => v.encontro))].map((id) => encontros[id]).filter(Boolean);
  if (aulas.length) linhas.push(`Abriu ${aulas.map((e) => `a aula ${e.numero}`).join(' e ')}`);
  if (p.progresso.length) linhas.push(`Marcou ${p.progresso.length === 1 ? '1 exercício' : `${p.progresso.length} exercícios`} como feito`);
  const nomesProva = Object.fromEntries(conteudoDo(aluno.modulo).provas.map((x) => [x.id, x.titulo]));
  const melhorProva = {};
  for (const x of p.provas) if (!melhorProva[x.prova] || x.acertos > melhorProva[x.prova].acertos) melhorProva[x.prova] = x;
  for (const x of Object.values(melhorProva)) linhas.push(`Fez a ${nomesProva[x.prova] || 'prova'}: ${x.acertos}/${x.total}`);
  const fases = trilhaDo(aluno.modulo).fases;
  if (p.partidas.some((x) => x.concluida)) {
    const feitas = new Set(dados.partidas.filter((x) => x.concluida).map((x) => x.fase));
    const ate = fases.reduce((m, f, i) => (feitas.has(f.id) ? i : m), -1);
    if (ate >= 0) linhas.push(`Chegou na fase ${ate + 1} de ${fases.length} da trilha (${fases[ate].titulo})`);
  }
  if (p.placares.length) linhas.push(`Jogou ${p.placares.length === 1 ? '1 partida' : `${p.placares.length} partidas`} no Fliperama e na Sala de som`);
  const ativ = (dados.atividade || []).filter((x) => x.dia >= ini && x.dia <= hoje);
  const segTreino = ativ.filter((x) => x.tipo === 'treino').reduce((t, x) => t + x.segundos, 0);
  if (segTreino >= 60) linhas.push(`Treinou ${minutos(segTreino)} minutos no Modo treino`);
  const segPag = ativ.filter((x) => x.tipo === 'pagina').reduce((t, x) => t + x.segundos, 0);
  if (segPag >= 60) linhas.push(`Ficou ${minutos(segPag)} minutos online no app`);
  const porFerr = {};
  for (const x of ativ.filter((x) => x.tipo === 'ferramenta')) porFerr[x.item] = (porFerr[x.item] || 0) + x.segundos;
  const ferr = Object.entries(porFerr).filter(([, s]) => s >= 60).sort((a, b) => b[1] - a[1]).map(([k, s]) => `${FERRAMENTAS[k] || k} ${minutos(s)} min`);
  if (ferr.length) linhas.push(`Ferramentas: ${ferr.join(', ')}`);
  if (licao) { const pl = progressoLicao(licao, dados); linhas.push(`Lição de casa (${licao.titulo}): ${pl.feitos} de ${pl.total}${pl.completa ? ', completa' : ''}`); }
  // XP e medalhas: o estado de agora comparado com o de antes da semana.
  const antesDe = (lista, campo) => lista.filter((x) => diaDe(x[campo]) < ini);
  const antes = estadoMotivacao(aluno, { ...dados, placares: antesDe(dados.placares, 'feita_em'), partidas: antesDe(dados.partidas, 'feita_em'), provas: antesDe(dados.provas, 'feita_em'), progresso: antesDe(dados.progresso, 'feito_em'), presencas: dados.presencas.filter((x) => x.data < ini) }, agora);
  const agoraE = estadoMotivacao(aluno, dados, agora);
  if (agoraE.xp > antes.xp) linhas.push(`Ganhou ${agoraE.xp - antes.xp} XP e está no nível ${agoraE.nivel.n}`);
  const tinha = new Set(antes.medalhas.filter((m) => m.ganha).map((m) => m.id));
  const novas = agoraE.medalhas.filter((m) => m.ganha && !tinha.has(m.id)).map((m) => m.nome);
  if (novas.length) linhas.push(`Medalha${novas.length > 1 ? 's' : ''} nova${novas.length > 1 ? 's' : ''}: ${novas.join(', ')}`);

  const d = destinatario(aluno);
  const nome = PRIMEIRO(aluno.nome);
  const periodo = `${curto(ini)} a ${curto(hoje)}`;
  const ativo = dias.size > 0;
  const texto = [
    d.nome ? `Oi, ${d.nome}!` : 'Olá!',
    d.aluno ? `Seu resumo da semana nas aulas de música (${periodo}):` : `Resumo da semana de ${nome} nas aulas de música (${periodo}):`,
    '',
    ...(linhas.length ? linhas.map((l) => `- ${l}`) : [d.aluno ? '- Nesta semana você não entrou na área do aluno.' : `- Nesta semana ${nome} não entrou na área do aluno.`]),
    '',
    ativo ? (d.aluno ? 'Continue assim! Qualquer dúvida, é só chamar aqui.' : 'Obrigado por acompanhar! Qualquer dúvida, é só chamar aqui.')
      : (d.aluno ? `Tem aula, jogos e o desafio da semana esperando você: https://${PROD_HOST}/aluno` : `Se puder, dê um lembrete para treinar um pouquinho: https://${PROD_HOST}/aluno`),
    'Deus abençoe!',
  ].join('\n');
  return { linhas, texto, ativo, periodo };
}
