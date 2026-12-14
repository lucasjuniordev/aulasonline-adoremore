// Acompanhamento do treino (tabela atividade), com dois números separados:
// - minutos de treino: o tempo do Modo treino (o cronômetro), contado no relógio mesmo com a tela apagada,
//   porque o aluno larga o celular para tocar. Linha tipo 'treino', item 'foco'.
// - minutos online: o tempo com o app aberto e em uso, por página (tipo 'pagina') e por ferramenta.
// Também cuida da
// lição de casa da turma (tabela licoes) e do painel da coordenação e do professor. Migração 0014.
// Tudo funciona antes da migração: sem as tabelas, o uso não é guardado e as telas mostram zero.
import { provasLiberadas } from './liberadas.js';
import { avisarTurma } from './push.js';
import { esc, json, ehProducao, hojeBR, quando, PRIMEIRO, utc } from './comum.js';
import { INICIO_AULAS } from './calendario.js';
import { MODULOS, NOMES_MODULOS, conteudoDo, exerciciosDo } from './conteudo.js';
import { ico } from './icone.js';
import { encontrosDo } from './encontros.js';
import { trilhaDo } from './jogos.js';
import { catalogoJogos } from './historico.js';
import { diaDe, segundaDe } from './motivacao.js';

export const PAGINAS = { aulas: 'Aulas', jogos: 'Jogos', provas: 'Provas', ferramentas: 'Ferramentas', conta: 'Eu' };
export const FERRAMENTAS = { afinador: 'Afinador', teclado: 'Teclado e notas', metronomo: 'Metrônomo', troca: 'Troca de acordes', acordes: 'Acordes', braco: 'Notas no braço', notas: 'Notas', groove: 'Groove', confere: 'Confere o acorde', gravar: 'Gravador' };
const somaDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const curto = (dia) => dia.split('-').reverse().slice(0, 2).join('/');
export const minutos = (s) => Math.round((s || 0) / 60);
// Soma os segundos de um tipo (treino, pagina, ferramenta) entre dois dias (inclusive).
export const somaSeg = (atividade = [], tipo, desde = '', ate = '9999') => atividade.filter((a) => a.tipo === tipo && a.dia >= desde && a.dia <= ate).reduce((t, a) => t + (a.segundos || 0), 0);
const fmtMin = (s) => { const m = minutos(s); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };

// ---------- Uso (POST /aluno/uso, mandado pelo uso.js) ----------
export function validarUso(corpo) {
  let d;
  try { d = JSON.parse(corpo); } catch { return []; }
  const itens = [];
  let total = 0;
  for (const x of Array.isArray(d?.itens) ? d.itens.slice(0, 40) : []) {
    const tipo = x?.tipo, item = x?.item;
    if (!((tipo === 'pagina' && PAGINAS[item]) || (tipo === 'ferramenta' && FERRAMENTAS[item]) || (tipo === 'treino' && item === 'foco'))) continue;
    // O Modo treino pode chegar de uma vez só (o aluno treinou com o app fechado): até 2 horas.
    const s = Math.max(0, Math.min(tipo === 'treino' ? 7200 : 3600, Math.round(Number(x.s) || 0)));
    const n = Math.max(0, Math.min(100, Math.round(Number(x.n) || 0)));
    if (!s && !n) continue;
    if (tipo === 'pagina') total += s;
    itens.push({ tipo, item, s, n });
  }
  return total > 4 * 3600 ? [] : itens; // mais de 4 horas num envio só não é treino de verdade
}
export async function salvarUso(req, env, url, aluno) {
  const origem = req.headers.get('origin');
  if (origem ? origem !== url.origin : req.headers.get('sec-fetch-site') !== 'same-origin') return new Response('Origem inválida.', { status: 403 });
  const corpo = (await req.text()).slice(0, 16000);
  const itens = validarUso(corpo);
  if (!itens.length || !ehProducao(req.url)) return new Response(null, { status: 204 });
  const dia = hojeBR();
  const sql = `INSERT INTO atividade (aluno_id, dia, tipo, item, segundos, vezes) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (aluno_id, dia, tipo, item) DO UPDATE SET segundos = min(86400, segundos + excluded.segundos), vezes = vezes + excluded.vezes`;
  try {
    await env.DB.batch(itens.map((x) => env.DB.prepare(sql).bind(aluno.id, dia, x.tipo, x.item, x.s, x.n)));
  } catch { /* antes da migração 0014 */ }
  return new Response(null, { status: 204 });
}

// ---------- Lição de casa ----------
const MAX_MIN = 240;
// Ferramentas que viraram abas de outra: cada parte continua contando no acompanhamento e na lição de casa.
const PARTES = { metronomo: ['metronomo', 'troca'], acordes: ['acordes', 'confere'], 'acordes-teclado': ['acordes', 'confere'], groove: ['groove', 'metronomo'] };
export function itensDisponiveis(modulo) {
  const m = MODULOS[modulo];
  const cat = catalogoJogos(modulo);
  return {
    exercicio: exerciciosDo(modulo).map((e) => ({ id: e.id, nome: e.titulo })),
    aula: encontrosDo(modulo).map((e) => ({ id: e.id, nome: `Aula ${e.numero}: ${e.titulo}` })),
    fase: trilhaDo(modulo).fases.map((f, i) => ({ id: f.id, nome: `Fase ${i + 1}: ${f.titulo}` })),
    prova: conteudoDo(modulo).provas.map((p) => ({ id: p.id, nome: p.titulo })),
    jogo: Object.entries(cat).map(([id, d]) => ({ id, nome: d.nome, grupo: d.grupo })),
    ferramenta: [...new Set((m?.ferramentas || []).flatMap((f) => PARTES[f] || [f]))].filter((f) => FERRAMENTAS[f]).map((id) => ({ id, nome: FERRAMENTAS[id] })),
  };
}
const nomeDe = (disp, tipo, id) => disp[tipo]?.find((x) => x.id === id)?.nome || id;

export function validarLicao(form, modulos) {
  const t = (k) => String(form.get(k) ?? '').trim();
  const modulo = t('modulo');
  if (!modulos.includes(modulo)) return { erro: 'Escolha o instrumento da turma.' };
  const titulo = t('titulo').replace(/\s+/g, ' ').slice(0, 80);
  if (titulo.length < 2) return { erro: 'Dê um nome para a lição (por exemplo, “Lição da aula 2”).' };
  const prazo = t('prazo');
  if (prazo && !/^\d{4}-\d{2}-\d{2}$/.test(prazo)) return { erro: 'Prazo inválido.' };
  const inicio = t('inicio');
  if (inicio && !/^\d{4}-\d{2}-\d{2}$/.test(inicio)) return { erro: 'Data de início inválida.' };
  if (inicio && prazo && prazo < inicio) return { erro: 'O prazo vem antes do início.' };
  const disp = itensDisponiveis(modulo);
  const itens = [];
  for (const v of form.getAll('item')) {
    const [tipo, ...resto] = String(v).split(':');
    const id = resto.join(':');
    if (['exercicio', 'aula', 'fase', 'prova', 'jogo'].includes(tipo) && disp[tipo].some((x) => x.id === id)) itens.push({ tipo, id, meta: 1 });
  }
  for (const f of disp.ferramenta) {
    const min = Math.round(Number(form.get(`min:${f.id}`)) || 0);
    if (min > 0) itens.push({ tipo: 'ferramenta', id: f.id, meta: Math.min(min, MAX_MIN) });
  }
  if (form.get('gravacao') === '1') itens.push({ tipo: 'gravacao', id: 'gravacao', meta: 1 });
  const treino = Math.round(Number(form.get('treino')) || 0);
  if (treino > 0) itens.push({ tipo: 'treino', id: 'treino', meta: Math.min(treino, 1000) });
  if (!itens.length) return { erro: 'Marque pelo menos uma coisa para a turma fazer.' };
  if (itens.length > 30) return { erro: 'São itens demais para uma lição só.' };
  return { dados: { modulo, titulo, prazo: prazo || null, inicio: inicio || null, rascunho: form.get('rascunho') === '1' ? 1 : 0, itens } };
}

const lerItens = (l) => { try { return JSON.parse(l.itens) || []; } catch { return []; } };
// Jogos que entraram em outros: a lição que pedia o antigo passa a contar o jogo novo.
const JOGO_NOVO = { 'fliperama:vf': 'fliperama:relampago', 'fliperama:forca': 'fliperama:relampago', 'fliperama:toque': 'fliperama:genius', 'fliperama:ditado': 'fliperama:ouvido' };
const jogoDaLicao = (modulo, id) => {
  if (id === 'fliperama:microfone' && modulo !== 'Bateria') return 'fliperama:genius-mic';
  return JOGO_NOVO[id] || id;
};
// Para onde cada item da lição leva: o lugar exato na tela (app.js abre o que estiver fechado e aponta "É aqui!").
function linkDoItem(modulo, it) {
  if (it.tipo === 'exercicio') return `/aluno#ex-${it.id}`;
  if (it.tipo === 'aula') return `/aluno#enc-${it.id}`;
  if (it.tipo === 'fase') return `/aluno/jogos#fase-${it.id}`; // trilha.js aponta a fase (ou a anterior, se ela ainda estiver trancada)
  if (it.tipo === 'prova') return `/aluno/prova/${it.id}`;
  if (it.tipo === 'jogo') return it.id.startsWith('treino:') ? '/aluno/jogos#trilha' : `/aluno/jogos#jogo-${jogoDaLicao(modulo, it.id).split(':')[1]}`;
  if (it.tipo === 'gravacao') return '/aluno/ferramentas#gravar';
  if (it.tipo === 'treino') return '/aluno#modo-treino';
  // Ferramentas: a Troca de acordes é a 2ª aba do Metrônomo, e na bateria o metrônomo é a 2ª aba do Groove.
  const semMetronomo = !MODULOS[modulo]?.ferramentas.includes('metronomo');
  const ancora = { troca: 'metronomo-aba-1', metronomo: semMetronomo ? 'groove-aba-1' : 'metronomo', teclado: 'teclado-virtual', braco: 'notas', confere: 'acordes' }[it.id] || it.id;
  return `/aluno/ferramentas#${ancora}`;
}
// dados do aluno: { progresso, partidas, vistas, provas, placares, gravacoes, atividade }
export function progressoLicao(licao, dados = {}) {
  const desde = licao.criada_em, diaDesde = diaDe(licao.criada_em);
  const disp = itensDisponiveis(licao.modulo);
  const { progresso = [], partidas = [], vistas = [], provas = [], placares = [], gravacoes = [], atividade = [] } = dados;
  const itens = lerItens(licao).map((it) => {
    let atual = 0, nota = null;
    if (it.tipo === 'exercicio') atual = progresso.some((p) => p.item === it.id) ? 1 : 0;
    else if (it.tipo === 'aula') atual = vistas.some((v) => v.encontro === it.id) ? 1 : 0;
    else if (it.tipo === 'fase') atual = partidas.some((p) => p.fase === it.id && p.concluida) ? 1 : 0;
    else if (it.tipo === 'prova') {
      const feitas = provas.filter((p) => p.prova === it.id);
      atual = feitas.length ? 1 : 0;
      if (feitas.length) { const m = feitas.reduce((a, b) => (b.acertos / b.total > a.acertos / a.total ? b : a)); nota = `${m.acertos}/${m.total}`; }
    } else if (it.tipo === 'jogo' && it.id.startsWith('treino:')) atual = partidas.filter((p) => p.concluida && p.feita_em >= desde).length; // o Treino livre entrou na trilha
    else if (it.tipo === 'jogo') { const j = jogoDaLicao(licao.modulo, it.id); atual = placares.filter((p) => (p.jogo === j || p.jogo === it.id) && p.feita_em >= desde).length; }
    else if (it.tipo === 'gravacao') atual = gravacoes.filter((g) => g.criada_em >= desde).length;
    else if (it.tipo === 'ferramenta') atual = minutos(atividade.filter((a) => a.tipo === 'ferramenta' && a.item === it.id && a.dia >= diaDesde).reduce((t, a) => t + a.segundos, 0));
    else if (it.tipo === 'treino') atual = minutos(somaSeg(atividade, 'treino', diaDesde));
    const nome = it.tipo === 'ferramenta' ? `${FERRAMENTAS[it.id] || it.id}: ${it.meta} min`
      : it.tipo === 'gravacao' ? 'Mandar uma gravação para o Prof Júnior'
      : it.tipo === 'treino' ? `Treinar ${it.meta} min no Modo treino`
      : it.tipo === 'jogo' && it.id.startsWith('treino:') ? 'Jogar uma fase da trilha'
      : it.tipo === 'jogo' ? `Jogar ${nomeDe(disp, 'jogo', jogoDaLicao(licao.modulo, it.id))}`
      : it.tipo === 'exercicio' ? `Exercício: ${nomeDe(disp, 'exercicio', it.id)}`
      : it.tipo === 'aula' ? `Ler a ${nomeDe(disp, 'aula', it.id)}`
      : it.tipo === 'prova' ? `Fazer a ${nomeDe(disp, 'prova', it.id)}`
      : nomeDe(disp, 'fase', it.id);
    const link = linkDoItem(licao.modulo, it);
    return { ...it, nome, atual: Math.min(atual, it.meta), feito: atual >= it.meta, nota, link };
  });
  const feitos = itens.filter((i) => i.feito).length;
  return { itens, feitos, total: itens.length, completa: itens.length > 0 && feitos === itens.length };
}

// A lição já começou para este aluno: publicada, no dia de início ou depois, da turma dele e,
// se for de um professor, só para os alunos desse professor (a da coordenação vale para a turma toda).
export const valePara = (l, aluno, hoje) => l.modulo === aluno.modulo && !l.rascunho && (!l.inicio || l.inicio <= hoje)
  && (l.professor_id == null || l.professor_id === aluno.professor_id);
const comeco = (l) => l.inicio || l.criada_em.slice(0, 10);
// A lição que vale agora para o aluno: a que começou por último e não passou do prazo há mais de 7 dias.
export function licaoAtual(licoes = [], aluno, agora = new Date()) {
  const hoje = hojeBR(agora), limite = somaDias(hoje, -7);
  return licoes.filter((l) => valePara(l, aluno, hoje) && (!l.prazo || l.prazo >= limite))
    .sort((a, b) => comeco(b).localeCompare(comeco(a)) || b.criada_em.localeCompare(a.criada_em) || b.id - a.id)[0] || null;
}
// Provas que o aluno vê: as que a coordenação liberou, as que o professor dele liberou e as das lições que já começaram para ele.
export async function provasDoAluno(env, aluno, agora = new Date()) {
  const [geral, doProf, licoes] = await Promise.all([provasLiberadas(env), aluno.professor_id ? provasLiberadas(env, aluno.professor_id) : new Set(), carregarLicoes(env)]);
  const s = new Set([...geral, ...doProf]);
  const hoje = hojeBR(agora);
  for (const l of licoes) if (valePara(l, aluno, hoje)) for (const it of lerItens(l)) if (it.tipo === 'prova') s.add(it.id);
  return s;
}
export async function carregarLicoes(env) {
  try { return (await env.DB.prepare('SELECT * FROM licoes ORDER BY criada_em DESC, id DESC LIMIT 200').all()).results; } catch { return []; }
}
export async function carregarDoAluno(env, alunoId) {
  const q = async (sql) => { try { return (await env.DB.prepare(sql).bind(alunoId).all()).results; } catch { return []; } };
  const [atividade, gravacoes] = await Promise.all([
    q("SELECT dia, tipo, item, segundos, vezes FROM atividade WHERE aluno_id = ? AND dia >= date('now', '-70 days')"),
    q('SELECT tipo, criada_em FROM gravacoes WHERE aluno_id = ?'),
  ]);
  return { atividade, gravacoes };
}

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>';
// O cartão separa os itens por onde se fazem, e cada grupo diz como o item fica marcado.
const GRUPOS_LICAO = [
  ['instrumento', ['exercicio'], 'violao', 'No instrumento', 'Toque em cada um para ver e ouvir como faz. Depois, marque a caixinha do exercício.'],
  ['ler', ['aula'], 'info', 'Para ler', 'Marca sozinho quando você abre a aula.'],
  ['jogos', ['fase', 'jogo', 'prova'], 'trofeu', 'Jogos e provas', 'Marca sozinho quando você termina.'],
  ['ferramentas', ['ferramenta'], 'cronometro', 'Ferramentas', 'O tempo conta sozinho com a ferramenta aberta.'],
  ['treino', ['gravacao', 'treino'], 'microfone', 'Gravar e treinar', 'Marca sozinho quando você grava ou treina.'],
];
const rotuloItem = (i) => (i.tipo === 'exercicio' ? i.nome.replace(/^Exercício: /, '') : i.nome);
// Cartão da página de aulas.
export function licaoHTML(licao, prog) {
  if (!licao) return '';
  const proximo = prog.itens.find((i) => !i.feito);
  const item = (i) => `<li class="${i.feito ? 'feito' : ''}"><a href="${esc(i.link)}"><span class="dever__check">${i.feito ? CHECK : ''}</span><span class="dever__nome">${esc(rotuloItem(i))}</span>${i.meta > 1 ? `<small class="num">${i.atual}/${i.meta}${i.tipo === 'ferramenta' || i.tipo === 'treino' ? ' min' : ''}</small>` : i.nota ? `<small class="num">${esc(i.nota)}</small>` : ''}${ico('proximo', 'dever__seta')}</a></li>`;
  const grupos = GRUPOS_LICAO.map(([id, tipos, icone, titulo, dica]) => {
    const itens = prog.itens.filter((i) => tipos.includes(i.tipo));
    if (!itens.length) return '';
    const feitos = itens.filter((i) => i.feito).length;
    return `<section class="dever__grupo dever__grupo--${id}"><h3>${ico(icone)} ${titulo} <small class="num">${feitos} de ${itens.length}</small></h3><p class="dever__dica">${dica}</p><ul>${itens.map(item).join('')}</ul></section>`;
  }).join('');
  return `<section class="dever${prog.completa ? ' dever--feita' : ''}" id="licao-de-casa" aria-labelledby="dever-titulo">
  <div class="dever__topo"><div><p class="dever__rotulo">Lição de casa</p><h2 id="dever-titulo">${esc(licao.titulo)}</h2>${licao.prazo ? `<small>até ${esc(curto(licao.prazo))}</small>` : ''}</div><span class="dever__conta num">${prog.feitos} de ${prog.total}</span></div>
  <div class="dever__barra" role="progressbar" aria-label="Lição de casa" aria-valuemin="0" aria-valuemax="${prog.total}" aria-valuenow="${prog.feitos}"><div style="width:${prog.total ? Math.round((prog.feitos / prog.total) * 100) : 0}%"></div></div>
  ${proximo ? `<a class="btn btn--cheio dever__proximo" href="${esc(proximo.link)}"><span><small>Próximo</small>${esc(rotuloItem(proximo))}</span>${ico('proximo')}</a>` : '<p class="dever__fim">Lição completa! O Prof Júnior vê no painel.</p>'}
  ${grupos}
</section>`;
}

// Modo treino: o cronômetro de estudo, em destaque no topo da página de aulas e das Ferramentas.
// Os minutos de hoje e da semana saem do banco; o modo-treino.js soma o que o aluno treina com a página aberta.
// prog: progresso da lição de casa (se ela pede minutos de treino, aparece a barra da meta).
// ferramentas: o endereço da aba Ferramentas (no modo revisão do painel, o da revisão).
export function modoTreinoHTML(atividade = [], prog = null, agora = new Date(), { ferramentas = '/aluno/ferramentas' } = {}) {
  const hoje = hojeBR(agora);
  const meta = prog?.itens.find((i) => i.tipo === 'treino');
  const metaHTML = meta ? `<div class="mt__meta" data-mt-meta="${meta.meta}" data-mt-meta-feito="${meta.atual}">
    <p>Lição de casa: <b class="num" data-mt-meta-txt>${meta.atual} de ${meta.meta} min</b></p>
    <div class="mt__barra"><div data-mt-meta-barra style="width:${Math.min(100, Math.round((meta.atual / meta.meta) * 100))}%"></div></div>
  </div>` : '';
  return `<section class="modo-treino" id="modo-treino" data-modo-treino data-hoje="${somaSeg(atividade, 'treino', hoje, hoje)}" data-semana="${somaSeg(atividade, 'treino', segundaDe(hoje), hoje)}" aria-labelledby="mt-titulo">
  <div class="mt__topo">
    <div><p class="mt__rotulo">Modo treino</p><h2 id="mt-titulo">Hora de pegar o instrumento</h2></div>
    <dl class="mt__numeros"><div><dt>hoje</dt><dd><b class="num" data-mt-hoje>${minutos(somaSeg(atividade, 'treino', hoje, hoje))}</b> min</dd></div><div><dt>na semana</dt><dd><b class="num" data-mt-semana>${minutos(somaSeg(atividade, 'treino', segundaDe(hoje), hoje))}</b> min</dd></div></dl>
  </div>
  ${metaHTML}
  <div class="mt__parado" data-mt-parado>
    <fieldset class="escolhas escolhas--tempo"><legend class="visually-hidden">Quanto tempo vai treinar</legend>${[10, 15, 20, 30].map((m) => `<label><input type="radio" name="mt-min" value="${m}"${m === 15 ? ' checked' : ''}><span>${m} min</span></label>`).join('')}<label><input type="radio" name="mt-min" value="0"><span>Livre</span></label></fieldset>
    <button type="button" class="btn btn--cheio mt__comecar" data-mt-comecar>Começar a treinar</button>
  </div>
  <div class="mt__rodando" data-mt-rodando hidden>
    <p class="mt__estado" data-mt-estado>Faltam</p>
    <output class="mt__relogio num" data-mt-relogio>15:00</output>
    <div class="botoes"><button type="button" class="btn" data-mt-pausar>Pausar</button><button type="button" class="btn btn--leve" data-mt-parar>Terminar</button></div>
    <p class="dica" data-mt-dica>Pode deixar o celular de lado: o tempo conta mesmo com a tela apagada. Precisa do metrônomo? Abra as <a href="${esc(ferramentas)}#metronomo">Ferramentas</a> e o treino continua.</p>
  </div>
</section>`;
}

// Texto da aba Eu: o que fica registrado.
export const transparenciaHTML = `<section class="cartao" id="registro" aria-labelledby="registro-titulo">
  <h2 id="registro-titulo">O que fica registrado</h2>
  <p class="dica">Para o Prof Júnior e o seu professor acompanharem o seu treino, a área do aluno guarda:</p>
  <ul class="registro">
    <li>os minutos do Modo treino (contam mesmo com a tela apagada, enquanto o cronômetro corre);</li>
    <li>os minutos online: quanto tempo usa cada página e cada ferramenta (só os minutos);</li>
    <li>as aulas que abriu, os exercícios marcados, as provas e as partidas dos jogos;</li>
    <li>as gravações que você manda (o vídeo é apagado depois que o professor vê, ou sozinho em até 14 dias).</li>
  </ul>
  <p class="dica">O afinador, o Confere o acorde e os jogos com microfone não gravam nada: o som fica só no seu celular. Só a coordenação e os professores veem esses dados.</p>
</section>`;

// ---------- Painel (coordenação e professor) ----------
// semanas: as últimas n semanas (segunda a domingo), da mais antiga para a atual.
function semanas(agora, n) {
  const seg = segundaDe(hojeBR(agora));
  return Array.from({ length: n }, (_, i) => somaDias(seg, -7 * (n - 1 - i)));
}
// Minutos de treino (Modo treino), minutos online e dias ativos de um aluno numa semana.
// Dia ativo: teve uso registrado ou fez qualquer coisa.
export function semanaDo(dados = {}, segunda) {
  const fim = somaDias(segunda, 6);
  const dentro = (d) => d >= segunda && d <= fim;
  const treino = somaSeg(dados.atividade, 'treino', segunda, fim);
  const online = somaSeg(dados.atividade, 'pagina', segunda, fim);
  const dias = new Set([
    ...(dados.atividade || []).filter((a) => dentro(a.dia) && a.segundos >= 30).map((a) => a.dia),
    ...[...(dados.placares || []), ...(dados.partidas || []), ...(dados.provas || [])].map((x) => diaDe(x.feita_em)).filter(dentro),
    ...(dados.progresso || []).map((x) => diaDe(x.feito_em)).filter(dentro),
  ]);
  return { treino, online, dias: dias.size };
}
const nivelCor = (s) => (s < 60 ? 0 : s < 15 * 60 ? 1 : s < 60 * 60 ? 2 : 3);

export function painelHTML(alunos, acomp, licoes, { base, modulos, filtro = '', agora = new Date() }) {
  // A semana atual primeiro (no celular aparece sem rolar), e nada antes da 1ª aula (semanas zeradas não dizem nada).
  const sems = semanas(agora, 6).reverse().filter((s, i) => i === 0 || somaDias(s, 6) >= INICIO_AULAS);
  const lista = alunos.filter((a) => modulos.includes(a.modulo) && (!filtro || a.modulo === filtro)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const mods = modulos.filter((m) => alunos.some((a) => a.modulo === m));
  const linha = (a) => {
    const d = acomp[a.id] || {};
    const cels = sems.map((s) => { const x = semanaDo(d, s); if (!x.treino && !x.online && !x.dias) return `<td class="cel cel--0" title="Semana de ${curto(s)}: nada"><span aria-label="nada">0</span></td>`; return `<td class="cel cel--${nivelCor(x.treino)}" title="Semana de ${curto(s)}: ${minutos(x.treino)} min de treino, ${minutos(x.online)} min online, ${x.dias} ${x.dias === 1 ? 'dia' : 'dias'}"><b class="num">${fmtMin(x.treino)}</b><small>de treino</small><small class="num">${fmtMin(x.online)} no app</small><small>${x.dias} ${x.dias === 1 ? 'dia' : 'dias'}</small></td>`; }).join('');
    const l = licaoAtual(licoes, a, agora);
    const p = l ? progressoLicao(l, d) : null;
    return `<tr><th scope="row"><a href="${base}/acompanhamento/aluno?id=${a.id}">${esc(a.nome)}</a><small>${esc(a.modulo)}</small></th>${cels}<td class="cel-licao">${p ? `<span class="tag${p.completa ? ' tag--ok' : ''}">${p.feitos}/${p.total}</span>` : '<small>sem lição</small>'}</td></tr>`;
  };
  return `<header><div><h1>Treino da turma</h1><p>Por semana: o número grande é o tempo de treino (o Modo treino do app), em minutos (min) ou horas (h). Embaixo, o tempo com o app aberto e em quantos dias o aluno fez alguma coisa. Toque no nome para ver tudo do aluno.</p></div><a class="btn" href="${base}/licoes">Lição de casa</a></header>
<div class="chips"><a class="chip${filtro ? '' : ' on'}" href="${base}/acompanhamento">Todos</a>${mods.map((m) => `<a class="chip${filtro === m ? ' on' : ''}" href="${base}/acompanhamento?modulo=${encodeURIComponent(m)}">${esc(m)}</a>`).join('')}</div>
<p class="legenda">Treino: <span class="cel--0">nada</span><span class="cel--1">menos de 15 min</span><span class="cel--2">15 a 59 min</span><span class="cel--3">1 hora ou mais</span></p>
${lista.length ? `<div class="tabela-rolar"><table class="acomp"><thead><tr><th scope="col">Aluno</th>${sems.map((s, i) => `<th scope="col">${i === 0 ? 'Esta semana' : esc(curto(s))}</th>`).join('')}<th scope="col">Lição</th></tr></thead><tbody>${lista.map(linha).join('')}</tbody></table></div>` : '<p class="vazio">Nenhum aluno nesta turma.</p>'}`;
}

export function alunoHTML(a, dados, licoes, { base, agora = new Date() }) {
  const hoje = hojeBR(agora);
  const dias = Array.from({ length: 28 }, (_, i) => somaDias(hoje, i - 27));
  const treinoDia = Object.fromEntries(dias.map((d) => [d, 0]));
  const onlineDia = Object.fromEntries(dias.map((d) => [d, 0]));
  for (const x of dados.atividade || []) {
    if (x.tipo === 'treino' && treinoDia[x.dia] != null) treinoDia[x.dia] += x.segundos;
    if (x.tipo === 'pagina' && onlineDia[x.dia] != null) onlineDia[x.dia] += x.segundos;
  }
  const max = Math.max(60 * 30, ...Object.values(treinoDia), ...Object.values(onlineDia));
  const pct = (s) => Math.round((s / max) * 100);
  const de7 = somaDias(hoje, -6);
  const somaPor = (tipo, desde) => {
    const r = {};
    for (const x of (dados.atividade || []).filter((x) => x.tipo === tipo && x.dia >= desde)) { r[x.item] ||= { s: 0, n: 0 }; r[x.item].s += x.segundos; r[x.item].n += x.vezes; }
    return r;
  };
  const f7 = somaPor('ferramenta', de7), f28 = somaPor('ferramenta', dias[0]), p7 = somaPor('pagina', de7), p28 = somaPor('pagina', dias[0]);
  const cat = catalogoJogos(a.modulo);
  const jogos7 = {};
  for (const p of (dados.placares || []).filter((p) => diaDe(p.feita_em) >= de7)) { const g = cat[p.jogo]?.grupo || 'Outros'; jogos7[g] = (jogos7[g] || 0) + 1; }
  const linhas = (o7, o28, nomes) => Object.keys({ ...o28 }).sort((x, y) => (o28[y].s - o28[x].s)).map((k) => `<tr><th scope="row">${esc(nomes[k] || k)}</th><td class="num">${fmtMin(o7[k]?.s)}</td><td class="num">${fmtMin(o28[k].s)}</td><td class="num">${o28[k].n}</td></tr>`).join('');
  const l = licaoAtual(licoes, a, agora);
  const prog = l ? progressoLicao(l, dados) : null;
  return `<header><div><h1>${esc(a.nome)}</h1><p>${esc(a.modulo)}${a.ultimo_acesso ? `, última visita ${esc(quando(a.ultimo_acesso, agora))}` : ', ainda não entrou'}. <a href="${base}/acompanhamento">Voltar</a> <a href="${base}/alunos/historico?id=${a.id}">Histórico completo</a></p></div></header>
<section class="card"><h2 class="card__titulo">Treino e tempo online por dia (últimos 28 dias)</h2>
  <div class="barras" role="img" aria-label="Minutos de treino e minutos online por dia">${dias.map((d) => `<span title="${curto(d)}: ${minutos(treinoDia[d])} min de treino, ${minutos(onlineDia[d])} min online"${d === hoje ? ' class="hoje"' : ''}><i class="on" style="--h:${pct(onlineDia[d])}%"></i><i class="tr" style="--h:${pct(treinoDia[d])}%"></i></span>`).join('')}</div>
  <p class="legenda"><span class="leg leg--tr">Treino (Modo treino)</span><span class="leg leg--on">Online no app</span></p>
  <table class="mini"><thead><tr><th></th><th>7 dias</th><th>28 dias</th></tr></thead><tbody>
    <tr><th scope="row">Treino</th><td class="num"><b>${fmtMin(somaSeg(dados.atividade, 'treino', de7))}</b></td><td class="num"><b>${fmtMin(somaSeg(dados.atividade, 'treino', dias[0]))}</b></td></tr>
    <tr><th scope="row">Online</th><td class="num">${fmtMin(somaSeg(dados.atividade, 'pagina', de7))}</td><td class="num">${fmtMin(somaSeg(dados.atividade, 'pagina', dias[0]))}</td></tr>
  </tbody></table>
</section>
<section class="card"><h2 class="card__titulo">Ferramentas</h2>${Object.keys(f28).length ? `<table class="mini"><thead><tr><th>Ferramenta</th><th>7 dias</th><th>28 dias</th><th>Vezes</th></tr></thead><tbody>${linhas(f7, f28, FERRAMENTAS)}</tbody></table>` : '<p class="vazio">Ainda não usou as ferramentas (ou o uso começou a ser contado agora).</p>'}</section>
<section class="card"><h2 class="card__titulo">Páginas</h2>${Object.keys(p28).length ? `<table class="mini"><thead><tr><th>Página</th><th>7 dias</th><th>28 dias</th><th>Vezes</th></tr></thead><tbody>${linhas(p7, p28, PAGINAS)}</tbody></table>` : '<p class="vazio">Sem uso registrado ainda.</p>'}
  <p class="meta">Partidas nos últimos 7 dias: ${Object.keys(jogos7).length ? Object.entries(jogos7).map(([g, n]) => `${esc(g)} ${n}`).join(', ') : 'nenhuma'}.</p></section>
<section class="card"><h2 class="card__titulo">Lição de casa</h2>${prog ? `<p><b>${esc(l.titulo)}</b>${l.prazo ? `, até ${esc(curto(l.prazo))}` : ''}: ${prog.feitos} de ${prog.total}</p><ul class="checklist">${prog.itens.map((i) => `<li class="${i.feito ? 'feito' : ''}">${i.feito ? 'Feito' : 'Falta'}: ${esc(i.nome)}${i.meta > 1 ? ` (${i.atual}/${i.meta})` : ''}${i.nota ? ` (${esc(i.nota)})` : ''}</li>`).join('')}</ul>` : '<p class="vazio">A turma não tem lição agora.</p>'}</section>`;
}

export function licoesHTML(licoes, alunos, acomp, { base, modulos, modulo, ver = '', aviso = '', agora = new Date(), professorId = null }) {
  const disp = itensDisponiveis(modulo);
  const hoje = hojeBR(agora);
  // O professor vê só as lições dele; a coordenação vê todas.
  const minhas = licoes.filter((l) => modulos.includes(l.modulo) && (!professorId || l.professor_id === professorId));
  const vistas = minhas.filter((l) => !ver || l.modulo === ver);
  const paraQuem = professorId ? `os seus alunos de ${modulo}` : `a turma de ${modulo}`;
  const alunoLinha = ({ a, p }) => {
    const falta = p.itens.find((i) => !i.feito);
    const pct = p.total ? Math.round((p.feitos / p.total) * 100) : 0;
    return `<li class="${p.completa ? 'feito' : ''}"><a href="${base}/acompanhamento/aluno?id=${a.id}">${esc(a.nome)}</a><span class="licao-barra" aria-hidden="true"><i style="width:${pct}%"></i></span><b class="num">${p.feitos} de ${p.total}</b>
<small>${p.completa ? 'Completou' : falta ? `Próximo: ${esc(rotuloItem(falta))}` : ''} · ${a.ultimo_acesso ? `entrou ${esc(quando(a.ultimo_acesso, agora))}` : 'ainda não entrou no app'}</small></li>`;
  };
  // Os mesmos grupos e textos do cartão da área do aluno (licaoHTML).
  const previa = (l) => {
    const itens = progressoLicao(l, {}).itens;
    return GRUPOS_LICAO.map(([, tipos, , titulo, dica]) => {
      const doGrupo = itens.filter((i) => tipos.includes(i.tipo));
      return doGrupo.length ? `<section class="licao-previa"><h4>${titulo} <small class="num">${doGrupo.length}</small></h4><p class="meta">${dica}</p><ol>${doGrupo.map((i) => `<li>${esc(rotuloItem(i))}</li>`).join('')}</ol></section>` : '';
    }).join('');
  };
  const cartao = (l) => {
    const turma = alunos.filter((a) => a.modulo === l.modulo && (l.professor_id == null || a.professor_id === l.professor_id));
    const agendada = !l.rascunho && l.inicio && l.inicio > hoje;
    const estado = l.rascunho ? `<span class="tag">Rascunho${l.inicio ? `, começa em ${esc(curto(l.inicio))}` : ''}</span>`
      : agendada ? `<span class="tag">Começa em ${esc(curto(l.inicio))}</span>` : '';
    const publicar = l.rascunho || agendada ? `<form method="post" action="${base}/licoes/publicar"><input type="hidden" name="id" value="${l.id}">${l.rascunho && agendada ? '' : '<input type="hidden" name="agora" value="1">'}<button class="btn btn--leve" type="submit">${l.rascunho ? (l.inicio && l.inicio > hoje ? `Publicar (começa em ${esc(curto(l.inicio))})` : 'Publicar agora') : 'Liberar agora'}</button></form>` : '';
    // Quem está mais atrasado primeiro: é com quem a coordenação precisa falar.
    const progs = turma.map((a) => ({ a, p: progressoLicao(l, acomp[a.id] || {}) })).sort((x, y) => x.p.feitos - y.p.feitos || x.a.nome.localeCompare(y.a.nome, 'pt-BR'));
    const valendo = !l.rascunho && !agendada;
    const completas = progs.filter((x) => x.p.completa).length;
    const parados = progs.filter((x) => x.p.feitos === 0).length, fazendo = progs.length - completas - parados;
    return `<article class="card"><div><h3>${esc(l.titulo)} ${estado}</h3><p class="meta">${esc(l.modulo)}${l.professor_id != null && !professorId ? ', só os alunos do professor' : ''}, criada ${esc(quando(l.criada_em, agora))}${l.criada_por ? ` por ${esc(l.criada_por)}` : ''}${l.prazo ? `, até ${esc(curto(l.prazo))}` : ''}</p></div>
  ${valendo ? `<p class="licao-resumo"><span class="tag tag--ok">${completas} completaram</span><span class="tag">${fazendo} fazendo</span><span class="tag tag--sumido">${parados} não começaram</span></p>` : '<p class="meta">Os alunos ainda não veem esta lição.</p>'}
  <details${valendo ? ' open' : ''}><summary>Alunos (${turma.length})</summary>${progs.length ? `<ul class="licao-alunos">${progs.map(alunoLinha).join('')}</ul>` : '<p class="vazio">Nenhum aluno nesta turma.</p>'}</details>
  <details><summary>Prévia: como o aluno vê (${lerItens(l).length} itens)</summary>${previa(l)}</details>
  <div class="licao-acoes">${publicar}<form method="post" action="${base}/licoes/apagar" onsubmit="return confirm('Apagar esta lição?')"><input type="hidden" name="id" value="${l.id}"><button class="link-btn" type="submit">Apagar</button></form></div>
</article>`;
  };
  const caixa = (tipo, titulo) => (disp[tipo].length ? `<fieldset class="licao-grupo"><legend>${titulo}</legend>${disp[tipo].map((x) => `<label class="check"><input type="checkbox" name="item" value="${esc(`${tipo}:${x.id}`)}"> ${esc(x.nome)}${x.grupo ? ` <small>${esc(x.grupo)}</small>` : ''}</label>`).join('')}</fieldset>` : '');
  // Jogos: o mesmo jogo na tela e no instrumento fica numa linha só, com as duas opções lado a lado.
  const caixaJogos = () => {
    if (!disp.jogo.length) return '';
    const porId = new Map(disp.jogo.map((x) => [x.id, x]));
    // O par "no instrumento" de um jogo de tela: ritmo-x ↔ ritmo-mic-x, genius ↔ genius-mic.
    const micDe = (id) => (/^fliperama:ritmo-(?!mic-)/.test(id) ? id.replace('ritmo-', 'ritmo-mic-') : `${id}-mic`);
    const telaDe = (id) => (/^fliperama:ritmo-mic-/.test(id) ? id.replace('ritmo-mic-', 'ritmo-') : id.endsWith('-mic') ? id.slice(0, -4) : null);
    const usados = new Set();
    const opcao = (x, rotulo) => `<label class="check"><input type="checkbox" name="item" value="${esc(`jogo:${x.id}`)}"> ${rotulo}</label>`;
    const linhas = [];
    for (const x of disp.jogo) {
      if (usados.has(x.id)) continue;
      const tela = porId.has(telaDe(x.id)) ? porId.get(telaDe(x.id)) : x;
      const mic = porId.get(micDe(tela.id));
      if (mic && tela !== mic) {
        usados.add(tela.id); usados.add(mic.id);
        linhas.push(`<div class="jogo-linha"><span>${esc(tela.nome.replace(/ \(na tela\)$/, ''))}</span>${opcao(tela, 'na tela')}${opcao(mic, 'no instrumento')}</div>`);
      } else { usados.add(x.id); linhas.push(`<div class="jogo-linha jogo-linha--um">${opcao(x, esc(x.nome))}</div>`); }
    }
    return `<fieldset class="licao-grupo licao-grupo--solto"><legend>Jogar pelo menos uma vez</legend>${linhas.join('')}</fieldset>`;
  };
  return `${aviso}<header><div><h1>Lição de casa</h1><p>Marque o que a turma tem que fazer. Na área do aluno, cada item fica marcado sozinho quando ele faz. Dá para guardar como rascunho ou escolher o dia em que a lição começa. <a href="${base}/acompanhamento">Voltar ao acompanhamento</a></p></div></header>
<h2 class="sec-titulo">Lições criadas</h2>
<div class="chips"><a class="chip${ver ? '' : ' on'}" href="${base}/licoes?modulo=${encodeURIComponent(modulo)}">Todas</a>${modulos.filter((m) => minhas.some((l) => l.modulo === m)).map((m) => `<a class="chip${ver === m ? ' on' : ''}" href="${base}/licoes?modulo=${encodeURIComponent(modulo)}&amp;ver=${encodeURIComponent(m)}">${esc(m)}</a>`).join('')}</div>
${vistas.length ? `<div class="lista">${vistas.map(cartao).join('')}</div>` : '<p class="vazio">Nenhuma lição ainda.</p>'}
<section class="card"><h2>Nova lição</h2>
  <form method="get" action="${base}/licoes" class="linha-form"><label>Turma <select name="modulo" onchange="this.form.submit()">${modulos.map((m) => `<option${m === modulo ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>${ver ? `<input type="hidden" name="ver" value="${esc(ver)}">` : ""}<noscript><button class="btn btn--leve">Trocar</button></noscript></form>
  <form method="post" action="${base}/licoes/nova" class="licao-form">
    <input type="hidden" name="modulo" value="${esc(modulo)}">
    <label class="campo">Nome da lição<input name="titulo" required maxlength="80" placeholder="Ex.: lição da aula 2…" autocomplete="off"></label>
    <label class="campo">Começa em <small>opcional, vazio é hoje</small><input type="date" name="inicio" min="${esc(hoje)}" autocomplete="off"></label>
    <label class="campo">Prazo <small>opcional</small><input type="date" name="prazo" autocomplete="off"></label>
    ${caixa('exercicio', 'Exercícios')}${caixa('aula', 'Ler a aula')}${caixa('fase', 'Fases da trilha')}${caixa('prova', 'Provas (aparecem quando a lição começar)')}
    <details class="licao-grupo"><summary>Jogos (${disp.jogo.length})</summary>${caixaJogos()}</details>
    <fieldset class="licao-grupo"><legend>Minutos nas ferramentas</legend>${disp.ferramenta.map((f) => `<label class="min">${esc(f.nome)}<input type="number" name="min:${esc(f.id)}" min="0" max="${MAX_MIN}" step="5" inputmode="numeric" placeholder="0" autocomplete="off"> min</label>`).join('')}</fieldset>
    <fieldset class="licao-grupo"><legend>Outros</legend>
      <label class="check"><input type="checkbox" name="gravacao" value="1"> Mandar uma gravação (áudio ou vídeo) para o Prof Júnior</label>
      <label class="min">Minutos de treino (Modo treino)<input type="number" name="treino" min="0" max="1000" step="5" inputmode="numeric" placeholder="0" autocomplete="off"> min</label>
    </fieldset>
    <div class="licao-acoes"><button class="btn" type="submit">Criar lição para ${esc(paraQuem)}</button><button class="btn btn--leve" type="submit" name="rascunho" value="1">Guardar rascunho</button></div>
  </form>
</section>`;
}

// Rotas: base '/admin' ou '/prof'. alunos(): os alunos que pode ver. pagina(titulo, aba, corpo): a página pronta.
// professorId: o professor logado (null na coordenação). A lição dele vai só para os alunos dele, e ele só mexe nas dele.
export const avisoLicao = (titulo) => ({ title: 'Lição de casa nova', body: `${titulo}: veja o que fazer nesta semana.`, url: '/aluno' });
export async function rotasTreinoEquipe(req, env, url, { base, autor, modulos, alunos, acompanhamento, pagina, professorId = null }) {
  const p = url.pathname.replace(/\/+$/, '');
  const post = req.method === 'POST';
  if (!p.startsWith(`${base}/acompanhamento`) && !p.startsWith(`${base}/licoes`)) return null;
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const volta = (m, q = '') => Response.redirect(`${url.origin}${base}/licoes?${q}aviso=${encodeURIComponent(m)}`, 303);
  if (p === `${base}/licoes/nova` && post) {
    const v = validarLicao(await req.formData(), modulos);
    if (v.erro) return volta(v.erro);
    if (!ehProducao(req.url)) return volta('Prévia: nada foi salvo.', `modulo=${encodeURIComponent(v.dados.modulo)}&`);
    // Lição que já vale hoje avisa na hora; a agendada avisa no dia em que começa (src/lembretes.js, licoesDeHoje).
    const avisarJa = !v.dados.rascunho && !(v.dados.inicio && v.dados.inicio > hojeBR());
    try {
      await env.DB.prepare(`INSERT INTO licoes (modulo, titulo, itens, prazo, criada_por, professor_id, inicio, rascunho, avisada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${avisarJa ? "datetime('now')" : 'NULL'})`)
        .bind(v.dados.modulo, v.dados.titulo, JSON.stringify(v.dados.itens), v.dados.prazo, autor, professorId, v.dados.inicio, v.dados.rascunho).run();
    } catch { return volta('A lição de casa ainda está sendo ligada (falta a migração 0021).'); }
    if (avisarJa) await avisarTurma(env, req, v.dados.modulo, professorId, avisoLicao(v.dados.titulo));
    // A prova pedida na lição aparece para o aluno quando a lição começa (provasDoAluno).
    const temProva = v.dados.itens.some((it) => it.tipo === 'prova');
    const quem = professorId ? `os seus alunos de ${v.dados.modulo}` : `a turma de ${v.dados.modulo}`;
    const msg = v.dados.rascunho ? `Rascunho guardado. Ninguém vê até você publicar.`
      : v.dados.inicio && v.dados.inicio > hojeBR() ? `Lição agendada para ${quem}: aparece em ${curto(v.dados.inicio)}${temProva ? ', com a prova' : ''}.`
        : `Lição criada para ${quem}. Ela aparece na página de aulas de cada aluno${temProva ? ', com a prova liberada' : ''}.`;
    return volta(msg, `modulo=${encodeURIComponent(v.dados.modulo)}&`);
  }
  // Publicar um rascunho (respeita a data de início) ou começar agora uma lição agendada.
  if (p === `${base}/licoes/publicar` && post) {
    const form = await req.formData();
    const id = Number(form.get('id')), agora = form.get('agora') === '1';
    if (!ehProducao(req.url)) return volta('Prévia: nada foi salvo.');
    const l = await env.DB.prepare('SELECT modulo, professor_id, titulo, inicio FROM licoes WHERE id = ?').bind(id).first();
    if (!l || !modulos.includes(l.modulo) || (professorId && l.professor_id !== professorId)) return volta('Essa lição não existe mais.');
    await env.DB.prepare(`UPDATE licoes SET rascunho = 0${agora ? ', inicio = NULL' : ''} WHERE id = ?`).bind(id).run();
    if (agora || !l.inicio || l.inicio <= hojeBR()) {
      await env.DB.prepare("UPDATE licoes SET avisada_em = datetime('now') WHERE id = ?").bind(id).run();
      await avisarTurma(env, req, l.modulo, l.professor_id, avisoLicao(l.titulo));
    }
    return volta(agora ? 'Lição liberada: os alunos já veem.' : 'Lição publicada.', `modulo=${encodeURIComponent(l.modulo)}&`);
  }
  if (p === `${base}/licoes/apagar` && post) {
    const id = Number((await req.formData()).get('id'));
    if (!ehProducao(req.url)) return volta('Prévia: nada foi apagado.');
    try {
      const l = await env.DB.prepare('SELECT modulo, professor_id FROM licoes WHERE id = ?').bind(id).first();
      if (!l || !modulos.includes(l.modulo) || (professorId && l.professor_id !== professorId)) return volta('Essa lição não existe mais.');
      await env.DB.prepare('DELETE FROM licoes WHERE id = ?').bind(id).run();
    } catch { return volta('Não deu para apagar.'); }
    return volta('Lição apagada.');
  }
  if (post) return null;
  const [lista, acomp, licoes] = await Promise.all([alunos(), acompanhamento(), carregarLicoes(env)]);
  const aviso = (url.searchParams.get('aviso') || '').slice(0, 160);
  const av = aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : '';
  if (p === `${base}/licoes`) {
    const modulo = modulos.includes(url.searchParams.get('modulo')) ? url.searchParams.get('modulo') : modulos[0];
    const ver = modulos.includes(url.searchParams.get('ver')) ? url.searchParams.get('ver') : '';
    return pagina('Lição de casa', 'licoes', licoesHTML(licoes, lista, acomp, { base, modulos, modulo, ver, aviso: av, professorId }));
  }
  if (p === `${base}/acompanhamento/aluno`) {
    const a = lista.find((x) => String(x.id) === url.searchParams.get('id'));
    if (!a || !modulos.includes(a.modulo)) return Response.redirect(`${url.origin}${base}/acompanhamento`, 303);
    return pagina(a.nome, 'acompanhamento', alunoHTML(a, acomp[a.id] || {}, licoes, { base }));
  }
  if (p === `${base}/acompanhamento`) {
    const filtro = modulos.includes(url.searchParams.get('modulo')) ? url.searchParams.get('modulo') : '';
    return pagina('Treino da turma', 'acompanhamento', av + painelHTML(lista, acomp, licoes, { base, modulos, filtro }));
  }
  return null;
}

export const TREINO_CSS = `
.lista + .card, .vazio + .card { margin-top: var(--space-xl); }
.licao-resumo { display: flex; flex-wrap: wrap; gap: var(--space-2xs); }
.licao-alunos { display: grid; gap: var(--space-2xs); margin: var(--space-xs) 0 0; padding: 0; list-style: none; }
.licao-alunos li { display: grid; grid-template-columns: minmax(0, 1fr) 72px auto; gap: 2px var(--space-sm); align-items: center; padding: var(--space-2xs) 0; border-top: 1px solid var(--color-rule); }
.licao-alunos a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 700; color: var(--color-ink); overflow-wrap: anywhere; }
.licao-alunos small { grid-column: 1 / -1; color: var(--color-muted); font-size: var(--text-xs); }
.licao-barra { height: 8px; border-radius: var(--radius-pill); background: var(--color-paper-2); overflow: hidden; }
.licao-barra i { display: block; height: 100%; background: var(--color-accent-2); }
.licao-previa { margin-top: var(--space-sm); }
.licao-previa h4 { font-size: var(--text-md); }
.licao-previa ol { margin: var(--space-2xs) 0 0; padding-left: var(--space-lg); }
.tabela-rolar { overflow-x: auto; margin: 0 calc(var(--space-md) * -1); padding: 0 var(--space-md);
  /* sombra na borda enquanto tem coluna escondida para o lado */
  background: linear-gradient(to right, var(--color-paper) 30%, transparent) left / 24px 100% no-repeat local, linear-gradient(to left, var(--color-paper) 30%, transparent) right / 24px 100% no-repeat local,
    radial-gradient(farthest-side at 0 50%, color-mix(in oklab, var(--color-ink) 22%, transparent), transparent) left / 12px 100% no-repeat scroll, radial-gradient(farthest-side at 100% 50%, color-mix(in oklab, var(--color-ink) 22%, transparent), transparent) right / 12px 100% no-repeat scroll; }
.acomp th[scope="row"] { position: sticky; left: 0; z-index: 1; background: var(--color-paper); }
table.acomp { width: 100%; border-collapse: separate; border-spacing: var(--space-2xs); font-size: var(--text-sm); }
.acomp th[scope="col"] { font-size: var(--text-xs); color: var(--color-muted); font-weight: 600; text-align: center; white-space: nowrap; }
.acomp th[scope="row"] { text-align: left; min-width: 150px; }
.acomp th[scope="row"] a { display: flex; align-items: flex-end; min-height: 44px; font-weight: 700; color: var(--color-ink); }
.acomp th[scope="row"] small { display: block; color: var(--color-muted); font-size: var(--text-xs); font-weight: 500; }
.cel small { display: block; color: var(--color-ink-2); font-size: var(--text-xs); font-weight: 500; }
.cel small { white-space: nowrap; }
.cel { min-width: 72px; padding: var(--space-2xs); border-radius: 10px; text-align: center; }
.cel b { font-size: var(--text-md); }
.cel--0 { background: var(--color-paper); color: var(--color-muted); }
.cel--1 { background: color-mix(in oklab, var(--color-accent) 25%, var(--color-card)); }
.cel--2 { background: color-mix(in oklab, var(--color-accent-2) 30%, var(--color-card)); }
.cel--3 { background: color-mix(in oklab, var(--color-accent-2) 60%, var(--color-card)); }
.cel-licao { text-align: center; }
.tag--ok { background: color-mix(in oklab, var(--color-accent-2) 45%, var(--color-card)); }
.legenda { display: flex; flex-wrap: wrap; gap: var(--space-xs); margin: var(--space-sm) 0; font-size: var(--text-xs); }
.legenda span { padding: var(--space-3xs) var(--space-xs); border-radius: var(--space-xs); }
.barras { display: grid; grid-template-columns: repeat(28, 1fr); align-items: end; gap: var(--space-3xs); height: 120px; margin: var(--space-sm) 0; }
.barras span { position: relative; display: flex; align-items: end; height: 100%; }
.barras i { position: absolute; inset: auto 0 0; display: block; height: max(3px, var(--h)); border-radius: 4px 4px 0 0; }
.barras i.on { background: color-mix(in oklab, var(--color-accent-2) 30%, var(--color-card)); }
.barras i.tr { inset: auto 20% 0; background: var(--color-accent-2); }
.barras i.tr[style*="--h:0%"] { display: none; }
.barras .hoje i.tr { background: var(--color-accent-deep); }
.leg::before { content: ""; display: inline-block; width: 10px; height: 10px; margin-right: var(--space-2xs); border-radius: 3px; vertical-align: -1px; }
.leg--tr::before { background: var(--color-accent-2); }
.leg--on::before { background: color-mix(in oklab, var(--color-accent-2) 30%, var(--color-card)); }
table.mini { width: 100%; border-collapse: collapse; font-size: var(--text-sm); }
.mini th, .mini td { padding: var(--space-2xs) var(--space-xs); border-bottom: 1px solid var(--color-rule); text-align: left; }
.mini td, .mini thead th:not(:first-child) { text-align: right; }
.card__titulo { font-size: var(--text-lg); }
.checklist { padding-left: var(--space-md); }
.checklist li.feito { color: var(--color-muted); }
.licao-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-md); }
.licao-acoes { display: flex; flex-wrap: wrap; gap: var(--space-xs); align-items: center; }
.licao-form .campo input { width: 100%; min-width: 0; }
.licao-grupo { min-width: 0; }
.licao-grupo { display: grid; gap: var(--space-2xs); margin: 0; padding: var(--space-sm) var(--space-md); border: 1px solid var(--color-rule); border-radius: var(--radius-input); }
.licao-grupo legend, .licao-grupo summary { font-weight: 700; }
.lista summary, .licao-grupo summary { display: flex; align-items: center; min-height: 44px; cursor: pointer; }
.licao-grupo .check { display: flex; align-items: center; gap: var(--space-xs); min-height: 44px; }
.licao-grupo .check small { color: var(--color-muted); }
.licao-grupo--solto { padding: 0; border: 0; }
.jogo-linha { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 0 var(--space-md); align-items: center; padding-block: var(--space-3xs); border-bottom: 1px solid var(--color-rule); }
.jogo-linha > span { font-weight: 600; }
.jogo-linha--um { grid-template-columns: minmax(0, 1fr); }
.jogo-linha .check { white-space: nowrap; }
@media (max-width: 40rem) { .jogo-linha { grid-template-columns: 1fr 1fr; } .jogo-linha > span { grid-column: 1 / -1; padding-top: var(--space-xs); } .jogo-linha.jogo-linha--um { grid-template-columns: minmax(0, 1fr); } .jogo-linha--um .check { white-space: normal; } }
.licao-grupo .min { display: flex; align-items: center; gap: var(--space-xs); }
.licao-grupo .min input { width: 80px; min-height: 44px; padding: 0 var(--space-xs); border: 1px solid var(--color-edge); border-radius: var(--radius-input); font: inherit; }
.linha-form { margin-bottom: var(--space-sm); }
.linha-form select { min-height: 44px; padding: 0 var(--space-sm); border: 1px solid var(--color-edge); border-radius: var(--radius-input); font: inherit; }
.sec-titulo { margin: var(--space-lg) 0 var(--space-sm); font-size: var(--text-lg); }
`;
