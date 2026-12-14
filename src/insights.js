// Insights dos alunos (/admin/insights): quem usa, quem não usa, o que fez e o que falta, em grupos,
// com a mensagem certa para cada aluno. O botão abre o WhatsApp com o texto pronto e quem manda é a pessoa.
// /admin/insights.json entrega o mesmo para um bot, e POST /admin/disparos registra o que ele mandou
// (com as regras: 1 mensagem por aluno a cada 7 dias, das 8h às 20h, nunca para quem pediu para não receber).
import { PROD_HOST, PRIMEIRO, destinatario, esc, json, wa, hojeBR, utc, quando, dataBR, ehProducao, naTurma } from './comum.js';
import { conteudoDo } from './conteudo.js';
import { carregarAcompanhamento, sumido, mensagemSumido, resumoSemana, ultimaAtividade } from './acompanhamento.js';
import { carregarLicoes, licaoAtual, progressoLicao, provasDoAluno, somaSeg, minutos } from './treino.js';
import { pagina, mensagemAcesso, ALUNOS_SQL } from './admin-alunos.js';

// Na ordem de prioridade: a mensagem do aluno é a do primeiro grupo em que ele está.
export const GRUPOS = [
  ['sem_acesso', 'Ainda não criou o acesso', 'Nunca entrou na área do aluno. A mensagem leva o endereço, o login e a senha.'],
  ['gravacao', 'Gravação comentada', 'O professor comentou uma gravação e o aluno ainda não ouviu.'],
  ['prova', 'Prova liberada, não feita', 'Tem prova liberada que o aluno ainda não fez.'],
  ['licao', 'Lição de casa pendente', 'A lição de casa da turma ainda não está completa.'],
  ['faltou', 'Faltou no último sábado', 'Falta sem justificativa na última aula.'],
  ['sumido', 'Sumiu', 'Mais de 7 dias sem entrar nem fazer nada na área do aluno.'],
  ['sem_treino', 'Entra, mas não treina', 'Entrou nos últimos 7 dias, mas não usou o Modo treino.'],
  ['destaque', 'Destaque da semana', '30 minutos ou mais de treino, ou 3 dias ativos, nos últimos 7 dias. Vale um parabéns.'],
];
export const NOME_GRUPO = Object.fromEntries(GRUPOS.map(([id, nome]) => [id, nome]));
export const DIAS_ENTRE = 7; // no máximo 1 mensagem por aluno nesse intervalo
const somaDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const curto = (dia) => dia.split('-').reverse().slice(0, 2).join('/');

// Abertura e fecho de toda mensagem: fala com o aluno ou com o responsável (destinatario). Sem emoji (o wa.me estraga).
function carta(a, paraAluno, paraResp, link = '/aluno') {
  const d = destinatario(a), nome = PRIMEIRO(a.nome);
  return [d.nome ? `Oi, ${d.nome}!` : 'Olá!', `Aqui é da coordenação das aulas de música. ${d.aluno ? paraAluno : paraResp(nome)}`, '', `https://${PROD_HOST}${link}`, '', 'Qualquer dúvida, é só chamar aqui. Deus abençoe!'].join('\n');
}

// Tudo de um aluno: grupos, números da semana e a mensagem. extra: { licao, liberadas, comentarios, ultimaAula, ultimoDisparo }.
// push: o aluno tem avisos ligados em algum aparelho. ultimoPush: quando recebeu o último lembrete automático (fora o destaque).
export function insightDo(a, dados, { licao = null, liberadas = new Set(), comentarios = 0, ultimaAula = null, ultimoDisparo = null, push = false, ultimoPush = null, agora = new Date() } = {}) {
  // quem nunca fez nada não aparece no acompanhamento: completa as listas vazias
  const d = { placares: [], partidas: [], provas: [], progresso: [], vistas: [], presencas: [], atividade: [], gravacoes: [], ...dados };
  const hoje = hojeBR(agora), ini = somaDias(hoje, -6);
  const ult = ultimaAtividade(a, d);
  const recente = ult && agora - utc(ult) <= 7 * 864e5;
  const treino7 = somaSeg(d.atividade, 'treino', ini, hoje);
  const dias7 = new Set([...(d.atividade || []).filter((x) => x.dia >= ini && x.segundos >= 30).map((x) => x.dia)]).size;
  const prog = licao ? progressoLicao(licao, d) : null;
  const feitas = new Set((d.provas || []).map((p) => p.prova));
  const provas = conteudoDo(a.modulo).provas.filter((p) => liberadas.has(p.id) && !feitas.has(p.id));
  const falta = ultimaAula && (d.presencas || []).find((x) => x.data === ultimaAula && x.status === 'falta');
  const s = a.acesso_criado_em ? sumido(a, d, agora) : null;
  const tem = {
    sem_acesso: !a.acesso_criado_em,
    gravacao: comentarios > 0,
    prova: provas.length > 0,
    licao: Boolean(prog && !prog.completa),
    faltou: Boolean(falta),
    sumido: Boolean(s),
    sem_treino: Boolean(a.acesso_criado_em && recente && treino7 < 60),
    destaque: treino7 >= 30 * 60 || dias7 >= 3,
  };
  const grupos = GRUPOS.map(([id]) => id).filter((id) => tem[id]);
  const principal = grupos[0] || null;
  const MSG = {
    sem_acesso: () => mensagemAcesso(a),
    gravacao: () => carta(a, 'O Prof Júnior comentou a sua gravação. Dá uma olhada no que ele disse:', (n) => `O Prof Júnior comentou a gravação de ${n}. Vale ver com ${n} o que ele disse:`, '/aluno/ferramentas#gravar'),
    prova: () => { const t = provas.map((p) => p.titulo).join(' e '); return carta(a, `A ${t} já está liberada para você. Quando puder, faça na área do aluno:`, (n) => `A ${t} já está liberada para ${n}. Se puder, lembre de fazer na área do aluno:`, '/aluno/provas'); },
    licao: () => { const f = prog.itens.filter((i) => !i.feito).map((i) => `- ${i.nome}`).join('\n'); return carta(a, `A lição de casa (${licao.titulo}) está em ${prog.feitos} de ${prog.total}. Falta:\n${f}`, (n) => `A lição de casa de ${n} (${licao.titulo}) está em ${prog.feitos} de ${prog.total}. Falta:\n${f}`); },
    faltou: () => carta(a, `Sentimos sua falta no sábado ${curto(ultimaAula)}. A aula está na área do aluno, para você não ficar para trás:`, (n) => `Sentimos falta de ${n} no sábado ${curto(ultimaAula)}. A aula está na área do aluno, para não ficar para trás:`),
    sumido: () => mensagemSumido(a, s),
    sem_treino: () => carta(a, 'Vi que você passou pela área do aluno esta semana. Que tal 5 minutinhos no Modo treino hoje? Tem o desafio da semana esperando você.', (n) => `${n} passou pela área do aluno esta semana. Se puder, incentive 5 minutinhos no Modo treino hoje.`),
    destaque: () => resumoSemana(a, d, agora, { licao }).texto,
  };
  // Fila do WhatsApp: o que o push já cobre (prova, gravação, lição, treino) fica fora. Sem acesso e falta pedem o toque
  // pessoal; destaque pode ganhar um parabéns; quem sumiu recebe o push primeiro e entra na fila se continuar sumido 3 dias depois.
  const precisaWa = (g) => !push || ['sem_acesso', 'faltou', 'destaque'].includes(g) || (g === 'sumido' && ultimoPush && agora - utc(ultimoPush) >= 3 * 864e5);
  const grupoWa = grupos.find(precisaWa) || null;
  const destino = destinatario(a);
  const desde = ultimoDisparo ? (agora - utc(ultimoDisparo.feito_em)) / 864e5 : Infinity;
  const motivo = a.sem_mensagens ? 'Pediu para não receber mensagens.' : !a.whatsapp ? 'Sem WhatsApp na inscrição.' : !principal ? 'Nada para mandar agora.'
    : desde < DIAS_ENTRE ? `Já recebeu mensagem ${quando(ultimoDisparo.feito_em, agora)}.` : '';
  return {
    id: a.id, nome: a.nome, modulo: a.modulo, professor_id: a.professor_id ?? null, grupos, principal,
    mensagem: principal ? MSG[principal]() : '',
    push: Boolean(push), fila: grupoWa ? { grupo: grupoWa, mensagem: MSG[grupoWa]() } : null,
    destino: { whatsapp: a.whatsapp || '', para: destino.aluno ? 'aluno' : 'responsável', nome: destino.nome },
    numeros: { ultima_atividade: ult, ativo_7d: Boolean(recente), treino_min_7d: minutos(treino7), dias_ativos_7d: dias7, licao: prog ? `${prog.feitos}/${prog.total}` : null, presencas: a.chamadas ? `${a.presentes}/${a.chamadas}` : null },
    ultimo_disparo: ultimoDisparo ? { quando: ultimoDisparo.feito_em, grupo: ultimoDisparo.grupo, canal: ultimoDisparo.canal } : null,
    pode_mandar: !motivo, motivo,
  };
}

// Carrega tudo e monta o insight de cada aluno da turma (o acesso privilegiado fica de fora).
export async function carregarInsights(env, agora = new Date()) {
  const talvez = async (sql) => { try { return (await env.DB.prepare(sql).all()).results; } catch { return []; } };
  const [alunos, acomp, licoes, coment, disparos, ultima, comPush, pushes] = await Promise.all([
    env.DB.prepare(ALUNOS_SQL).all().then((r) => r.results.filter(naTurma)),
    carregarAcompanhamento(env), carregarLicoes(env),
    talvez('SELECT aluno_id, count(*) AS n FROM gravacoes WHERE comentario IS NOT NULL AND comentario_visto = 0 GROUP BY aluno_id'),
    // o push (lembrete automático) não conta para a regra de 1 mensagem de WhatsApp a cada 7 dias
    talvez("SELECT aluno_id, grupo, canal, max(feito_em) AS feito_em FROM disparos WHERE canal <> 'push' GROUP BY aluno_id"),
    env.DB.prepare('SELECT max(data) AS d FROM presencas WHERE data <= ?').bind(hojeBR(agora)).first(),
    talvez('SELECT DISTINCT aluno_id FROM push_inscricoes'),
    talvez("SELECT aluno_id, max(feito_em) AS feito_em FROM disparos WHERE canal = 'push' AND grupo <> 'destaque' GROUP BY aluno_id"),
  ]);
  const temPush = new Set(comPush.map((r) => r.aluno_id)), up = Object.fromEntries(pushes.map((r) => [r.aluno_id, r.feito_em]));
  // shortcut: provasDoAluno faz 3 consultas por aluno; com ~40 alunos vale. Se a turma crescer muito, carregar as liberadas uma vez só.
  const liberadas = await Promise.all(alunos.map((a) => provasDoAluno(env, a, agora)));
  const c = Object.fromEntries(coment.map((r) => [r.aluno_id, r.n])), ds = Object.fromEntries(disparos.map((r) => [r.aluno_id, r]));
  return alunos.map((a, i) => insightDo(a, acomp[a.id] || {}, { licao: licaoAtual(licoes, a, agora), liberadas: liberadas[i], comentarios: c[a.id] || 0, ultimaAula: ultima?.d || null, ultimoDisparo: ds[a.id] || null, push: temPush.has(a.id), ultimoPush: up[a.id] || null, agora }));
}

// Fila de domingo: quem precisa de WhatsApp (o push não cobre) e pode receber agora.
export const naFila = (x) => Boolean(x.fila && x.pode_mandar);
const ordem = (g) => GRUPOS.findIndex(([id]) => id === g) + 1 || 99;

export function numerosDe(lista) {
  const n = lista.length, criaram = lista.filter((x) => !x.grupos.includes('sem_acesso')).length;
  const ativos = lista.filter((x) => x.numeros.ativo_7d).length;
  const comLicao = lista.filter((x) => x.numeros.licao), emDia = comLicao.filter((x) => !x.grupos.includes('licao')).length;
  return { alunos: n, criaram, ativos, treino: lista.reduce((t, x) => t + x.numeros.treino_min_7d, 0), licao: comLicao.length ? `${emDia}/${comLicao.length}` : null, prontos: lista.filter((x) => x.pode_mandar).length, fila: lista.filter(naFila).length, push: lista.filter((x) => x.push).length };
}

const cartao = (x, agora) => `<article class="card insight${x.pode_mandar ? '' : ' insight--parado'}">
  <div class="sugestao__topo"><div><h3>${esc(x.nome)}</h3><p class="meta">${esc(x.modulo)} · para ${esc(x.destino.para)}${x.destino.nome ? ` (${esc(x.destino.nome)})` : ''}${x.push ? ' · <span class="tag">Push ligado</span>' : ''}</p></div></div>
  <p class="insight__grupos">${x.grupos.map((g) => `<span class="tag${g === x.principal ? ' tag--nova' : ''}">${esc(NOME_GRUPO[g])}</span>`).join(' ') || '<span class="meta">Nenhum grupo</span>'}</p>
  <p class="meta">${x.numeros.ultima_atividade ? `Última atividade ${esc(quando(x.numeros.ultima_atividade, agora))}` : 'Nunca entrou'} · treino 7 dias: ${x.numeros.treino_min_7d} min · ${x.numeros.dias_ativos_7d} ${x.numeros.dias_ativos_7d === 1 ? 'dia ativo' : 'dias ativos'}${x.numeros.licao ? ` · lição ${esc(x.numeros.licao)}` : ''}${x.numeros.presencas ? ` · presença ${esc(x.numeros.presencas)}` : ''}</p>
  ${x.ultimo_disparo ? `<p class="meta">Última mensagem: ${esc(NOME_GRUPO[x.ultimo_disparo.grupo] || x.ultimo_disparo.grupo)}, <time title="${esc(dataBR(x.ultimo_disparo.quando))}">${esc(quando(x.ultimo_disparo.quando, agora))}</time>${x.ultimo_disparo.canal === 'bot' ? ' (bot)' : ''}</p>` : ''}
  ${x.mensagem ? `<details><summary>Ver a mensagem (${esc(NOME_GRUPO[x.principal])})</summary><pre class="insight__msg">${esc(x.mensagem)}</pre></details>` : ''}
  ${x.motivo ? `<p class="insight__motivo">${esc(x.motivo)}</p>` : ''}
  <div class="acoes">
    ${x.mensagem && x.destino.whatsapp && !x.motivo.startsWith('Pediu') ? `<a class="btn${x.pode_mandar ? ' btn--wa' : ' btn--leve'}" href="${esc(wa(x.destino.whatsapp, x.mensagem))}" target="_blank" rel="noopener" data-disparo="${esc(x.id)}" data-grupo="${esc(x.principal)}">${x.pode_mandar ? 'Abrir no WhatsApp' : 'Abrir mesmo assim'}</a>` : ''}
    <form method="post" action="/admin/insights/sem-mensagens" data-pergunta="${x.motivo.startsWith('Pediu') ? `Voltar a mandar mensagens para ${esc(x.nome)}?` : `${esc(x.nome)} pediu para não receber mais mensagens?`}"><input type="hidden" name="id" value="${esc(x.id)}"><input type="hidden" name="valor" value="${x.motivo.startsWith('Pediu') ? 0 : 1}"><button class="link-btn" type="submit">${x.motivo.startsWith('Pediu') ? 'Voltar a mandar' : 'Não mandar mais'}</button></form>
  </div>
</article>`;

// Um cartão da fila: só a mensagem que vai pelo WhatsApp e o botão Enviar e próximo (o JS mostra um por vez).
const cartaoFila = (x, agora) => `<article class="card insight" data-fila>
  <div class="sugestao__topo"><div><h3>${esc(x.nome)}</h3><p class="meta">${esc(x.modulo)} · para ${esc(x.destino.para)}${x.destino.nome ? ` (${esc(x.destino.nome)})` : ''} · ${esc(NOME_GRUPO[x.fila.grupo])}${x.push ? ' · push ligado' : ''}</p></div></div>
  <p class="meta">${x.numeros.ultima_atividade ? `Última atividade ${esc(quando(x.numeros.ultima_atividade, agora))}` : 'Nunca entrou'}${x.ultimo_disparo ? ` · última mensagem ${esc(quando(x.ultimo_disparo.quando, agora))}` : ''}</p>
  <pre class="insight__msg">${esc(x.fila.mensagem)}</pre>
  <div class="acoes">
    <a class="btn btn--wa" href="${esc(wa(x.destino.whatsapp, x.fila.mensagem))}" target="_blank" rel="noopener" data-disparo="${esc(x.id)}" data-grupo="${esc(x.fila.grupo)}" data-proximo>Enviar e próximo</a>
    <button type="button" class="btn btn--leve" data-pular hidden>Pular</button>
  </div>
</article>`;

export function paginaInsights(lista, { url, agora = new Date() } = {}) {
  const aviso = (url?.searchParams.get('aviso') || '').slice(0, 140);
  const ver = url?.searchParams.get('ver') || 'fila';
  const n = numerosDe(lista);
  const filtro = ver === 'todos' ? () => true : ver === 'fila' ? naFila : ver === 'prontos' ? (x) => x.pode_mandar : (x) => x.grupos.includes(ver);
  const chave = (x) => (ver === 'fila' ? x.fila.grupo : x.principal);
  const mostrar = lista.filter(filtro).sort((a, b) => ordem(chave(a)) - ordem(chave(b)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const chip = (v, nome, k) => `<a class="chip" href="/admin/insights${v === 'fila' ? '' : `?ver=${v}`}"${ver === v ? ' aria-current="date"' : ''}>${esc(nome)} <b class="num">${k}</b></a>`;
  const desc = ver === 'fila' ? `Domingo de manhã: esvazie a fila. Ela traz só quem precisa do WhatsApp; o resto o push já avisou (${n.push} com push ligado). Enviar e próximo abre o WhatsApp com o texto pronto e passa para o próximo.` : GRUPOS.find(([g]) => g === ver)?.[2];
  return pagina('Insights', 'insights', `<header><div><h1>Insights dos alunos</h1><p>Quem usa, quem não usa e a mensagem certa para cada um. O botão abre o WhatsApp com o texto pronto: confira e envie. Cada aluno recebe no máximo 1 mensagem a cada ${DIAS_ENTRE} dias. Para um bot: <a href="/admin/insights.json">insights.json</a>.</p></div></header>
${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}
<dl class="numeros">
  <div><dt>Criaram o acesso</dt><dd class="num">${n.criaram}<small>/${n.alunos}</small></dd></div>
  <div><dt>Ativos em 7 dias</dt><dd class="num">${n.ativos}<small>/${n.alunos}</small></dd></div>
  <div><dt>Treino em 7 dias</dt><dd class="num">${n.treino}<small> min</small></dd></div>
  <div><dt>Lição em dia</dt><dd class="num">${n.licao ?? '—'}</dd>${n.licao ? '' : '<dd class="numeros__nota">Nenhuma lição liberada.</dd>'}</div>
</dl>
<div class="chips">${chip('fila', 'Fila do WhatsApp', n.fila)}${chip('prontos', 'Prontos para mandar', n.prontos)}${GRUPOS.map(([g, nome]) => chip(g, nome, lista.filter((x) => x.grupos.includes(g)).length)).join('')}${chip('todos', 'Todos', lista.length)}</div>
${desc ? `<p class="meta">${esc(desc)}</p>` : ''}
${ver === 'fila' && mostrar.length ? '<p class="meta" data-fila-conta aria-live="polite"></p>' : ''}
<div class="lista">${mostrar.map((x) => (ver === 'fila' ? cartaoFila(x, agora) : cartao(x, agora))).join('') || `<p class="vazio">${ver === 'fila' ? 'Fila vazia: ninguém precisa de WhatsApp agora.' : 'Ninguém aqui agora.'}</p>`}</div>
${ver === 'fila' && mostrar.length ? '<p class="vazio" data-fila-fim hidden>Fila vazia. Bom trabalho!</p>' : ''}`,
  `<script>
document.querySelectorAll('form[data-pergunta]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));
// Abrir no WhatsApp registra o envio (para a regra de 1 por semana); quem aperta "enviar" lá é você.
document.querySelectorAll('[data-disparo]').forEach((b) => b.addEventListener('click', () => { const fd = new FormData(); fd.set('aluno_id', b.dataset.disparo); fd.set('grupo', b.dataset.grupo); fetch('/admin/disparos', { method: 'POST', body: fd, keepalive: true }); b.textContent = 'Aberto no WhatsApp'; }));
// Fila: um aluno por vez. Enviar e próximo abre o WhatsApp (nova aba), registra e passa; Pular só passa.
(() => {
  const fila = [...document.querySelectorAll('[data-fila]')];
  if (!fila.length) return;
  const conta = document.querySelector('[data-fila-conta]'), fim = document.querySelector('[data-fila-fim]');
  let i = 0;
  const mostra = () => { fila.forEach((c, k) => { c.hidden = k !== i; }); conta.textContent = i < fila.length ? (i + 1) + ' de ' + fila.length : ''; fim.hidden = i < fila.length; };
  const passa = () => { i++; mostra(); };
  fila.forEach((c) => { c.querySelector('[data-proximo]').addEventListener('click', () => setTimeout(passa, 300)); const p = c.querySelector('[data-pular]'); p.hidden = false; p.addEventListener('click', passa); });
  mostra();
})();
</script>`);
}

// Registro de um envio. canal manual (botão do painel, formulário) ou bot (JSON, com as regras valendo).
export function validarDisparo(d, lista, agora = new Date()) {
  const id = Number(d.aluno_id), x = lista.find((i) => i.id === id);
  if (!x) return { erro: 'Aluno não encontrado.', status: 404 };
  const grupo = String(d.grupo || x.principal || '');
  if (!NOME_GRUPO[grupo]) return { erro: 'Grupo inválido.', status: 400 };
  if (d.canal === 'bot') {
    const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' }).format(agora));
    if (hora < 8 || hora >= 20) return { erro: 'Fora do horário (8h às 20h de Brasília).', status: 409 };
    if (!x.pode_mandar) return { erro: x.motivo, status: 409 };
  }
  return { id, grupo, canal: d.canal === 'bot' ? 'bot' : 'manual', texto: String(d.texto || '').slice(0, 3000) || null };
}

export async function rotasAdminInsights(req, env, url) {
  const p = url.pathname, post = req.method === 'POST';
  const html = (b) => new Response(b, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  // POST do painel vem com Origin; o do bot é JSON (o navegador não manda JSON de outro site sem preflight) e passa pelo Access.
  const ehJson = (req.headers.get('content-type') || '').includes('application/json');
  if (post && req.headers.get('origin') !== url.origin && !ehJson) return new Response('Origem inválida.', { status: 403 });
  if (p === '/admin/insights' && !post) return html(paginaInsights(await carregarInsights(env), { url }));
  if (p === '/admin/insights.json' && !post) {
    const lista = await carregarInsights(env);
    return json({ gerado_em: new Date().toISOString(), regras: { dias_entre_mensagens: DIAS_ENTRE, horario: '08:00-20:00 America/Sao_Paulo', registrar_em: 'POST /admin/disparos {aluno_id, grupo, texto, canal: "bot"}' }, grupos: Object.fromEntries(GRUPOS.map(([id, nome, desc]) => [id, { nome, desc }])), numeros: numerosDe(lista), alunos: lista });
  }
  if (p === '/admin/disparos' && post) {
    const d = ehJson ? await req.json().catch(() => ({})) : Object.fromEntries(await req.formData());
    const v = validarDisparo(d, await carregarInsights(env));
    if (v.erro) return json({ ok: false, erro: v.erro }, v.status);
    if (!ehProducao(req.url)) return json({ ok: true, aviso: 'Prévia: nada foi registrado.' });
    await env.DB.prepare('INSERT INTO disparos (aluno_id, grupo, canal, texto) VALUES (?, ?, ?, ?)').bind(v.id, v.grupo, v.canal, v.texto).run();
    return json({ ok: true });
  }
  if (p === '/admin/insights/sem-mensagens' && post) {
    const form = await req.formData();
    const id = Number(form.get('id')), valor = form.get('valor') === '1' ? 1 : 0;
    const volta = (m) => Response.redirect(`${url.origin}/admin/insights?ver=todos&aviso=${encodeURIComponent(m)}`, 303);
    if (!Number.isInteger(id) || id < 1) return volta('Pedido inválido.');
    if (!ehProducao(req.url)) return volta('Prévia: nada foi salvo.');
    const r = await env.DB.prepare('UPDATE alunos SET sem_mensagens = ? WHERE id = ? RETURNING id').bind(valor, id).first();
    return volta(!r ? 'Aluno não encontrado.' : valor ? 'Esse aluno não recebe mais mensagens.' : 'Voltou a receber mensagens.');
  }
  return null;
}
