// Professores convidados.
// - /admin/professores (coordenação, com o Access): cadastrar, escolher os instrumentos, voltar a senha, desativar, mandar o acesso.
// - /prof (o professor): login com o e-mail e a senha (o telefone, até trocar). Vê só os alunos dos instrumentos dele:
//   chamada, lista da turma (sem telefone) e o conteúdo em modo revisão. Não vê inscrições, pagamentos nem ofertas.
import { ehProducao, PROD_HOST, utc, esc, PRIMEIRO, wa, foneBR, digitos, quando, naTurma, PRIVILEGIADO } from './comum.js';
import { NOMES_MODULOS, MODULOS, exerciciosDo, conteudoDo } from './conteudo.js';
import { liberarProvas } from './liberadas.js';
import { avisarTurma } from './push.js';
import { chave, b64u, deB64u, senhaConfere, hashSenha, layout } from './aluno.js';
import { pagina, rotasPresenca, rotaConteudo, rotaHistorico } from './admin-alunos.js';
import { salvarSugestao, paginaMinhas } from './sugestoes.js';
import { carregarAcompanhamento, sumido } from './acompanhamento.js';
import { rotasTreinoEquipe } from './treino.js';
import { sumidosHTML } from './admin-alunos.js';

const enc = new TextEncoder();
const COOKIE = 'prof';
const DIAS = 30;
export const instrumentosDe = (p) => { try { return JSON.parse(p.instrumentos).filter((i) => NOMES_MODULOS.includes(i)); } catch { return []; } };
const normEmail = (s) => String(s ?? '').trim().toLowerCase().slice(0, 120);
const emailOk = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// ---------- Sessão (cookie assinado, separado do aluno pelo prefixo "prof:") ----------
async function criarSessao(env, prof, agora = Date.now()) {
  const base = `${prof.id}.${Math.floor(agora / 1000) + DIAS * 86400}.${prof.senha_versao}`;
  return `${base}.${b64u(await crypto.subtle.sign('HMAC', await chave(env), enc.encode(`prof:${base}`)))}`;
}
const cookie = (valor, maxAge = DIAS * 86400) => `${COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const lerCookie = (req) => (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || '';
export async function profDaSessao(req, env) {
  const [id, exp, versao, sig] = lerCookie(req).split('.');
  if (!sig || Number(exp) * 1000 < Date.now()) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await chave(env), deB64u(sig), enc.encode(`prof:${id}.${exp}.${versao}`)))) return null;
  } catch {
    return null;
  }
  const p = await env.DB.prepare('SELECT * FROM professores WHERE id = ? AND ativo = 1').bind(Number(id)).first();
  return p && p.senha_versao === Number(versao) ? p : null;
}

// ---------- Páginas do professor ----------
const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...extra } });

function paginaEntrar({ erro = '', email = '' } = {}) {
  return layout({
    titulo: 'Professor',
    corpo: `<section class="entrar">
  <img class="entrar__logo" src="/img/adoremore.svg" width="633" height="100" alt="AdoreMore">
  <h1>Área do professor</h1>
  <p class="lead">Aulas de música da Igreja Metodista em Ceilândia Norte</p>
  <form method="post" action="/prof/entrar" class="cartao form">
    ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
    <label>E-mail<input name="email" type="email" value="${esc(email)}" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
    <label>Senha<input name="senha" type="password" autocomplete="current-password" required></label>
    <p class="dica">No primeiro acesso, a senha é o seu telefone, só os números com DDD. Exemplo: 61999990000.</p>
    <button class="btn btn--cheio" type="submit">Entrar</button>
  </form>
  <p class="dica centro">É aluno? <a href="/aluno/entrar">Entre na área do aluno</a>.</p>
</section>`,
  });
}

function navProf(prof, atual) {
  const itens = [['presenca', '/prof/presenca', 'Chamada'], ['alunos', '/prof/alunos', 'Alunos'], ['acompanhamento', '/prof/acompanhamento', 'Treino'], ['conteudo', '/prof/conteudo', 'Conteúdo'], ['conta', '/prof/conta', 'Conta']];
  return `<div class="prof-topo"><p><b>${esc(prof.nome)}</b>, professor de ${esc(instrumentosDe(prof).join(', '))}${prof.todos ? '. Revisa o conteúdo de todos' : ''}</p></div>
<nav class="adm-nav adm-nav--5" aria-label="Área do professor">${itens.map(([id, href, nome]) => `<a href="${href}"${id === atual ? ' aria-current="page"' : ''}>${nome}</a>`).join('')}</nav>`;
}

// Turma do professor: nome, idade, login, presença, exercícios e XP dos jogos. Sem telefone.
function paginaTurma(prof, alunos, { progresso = [], xp = {}, acomp = {}, agora = new Date() } = {}) {
  const sumiu = Object.fromEntries(alunos.map((a) => [a.id, sumido(a, acomp[a.id], agora)]).filter(([, x]) => x));
  const linha = (a) => {
    const ids = new Set(exerciciosDo(a.modulo).map((e) => e.id));
    const feitos = progresso.filter((x) => x.aluno_id === a.id && ids.has(x.item)).length;
    return `<article class="card">
  <div><h3>${esc(a.nome)}</h3><p class="meta"><span class="num">${esc(a.idade)} anos</span>${Number(a.idade) < 18 ? ' <span class="tag">menor</span>' : ''}${sumiu[a.id] && !sumiu[a.id].nunca ? ` <span class="tag tag--sumido">sumido há ${sumiu[a.id].dias} dias</span>` : ''}, login <b>${esc(a.login)}</b></p></div>
  <dl class="info">
    <div><dt>Presença</dt><dd class="num">${a.presentes || 0}/${a.chamadas || 0}</dd></div>
    <div><dt>Exercícios</dt><dd class="num">${feitos}/${ids.size}</dd></div>
    <div><dt>Jogos</dt><dd class="num">${xp[a.id] ? `${xp[a.id]} XP` : '0 XP'}</dd></div>
  </dl>
  <p><a class="btn btn--leve" href="/prof/alunos/historico?id=${esc(a.id)}">Ver histórico</a></p>
</article>`;
  };
  const corpo = NOMES_MODULOS.map((m) => {
    const l = alunos.filter((a) => a.modulo === m);
    return l.length ? `<section class="modulo"><h2><img src="${esc(MODULOS[m].img)}" alt="" width="40" height="40">${esc(m)} <small>${l.length === 1 ? '1 aluno' : `${l.length} alunos`}</small></h2>
<div class="lista">${l.map(linha).join('')}</div></section>` : '';
  }).join('') || '<p class="vazio">A coordenação ainda não marcou alunos para você.</p>';
  return pagina('Alunos', 'alunos', `<header><div><h1>Minha turma</h1><p>Os alunos que a coordenação marcou para você. Contato e pagamentos ficam com a coordenação.</p></div></header>${sumidosHTML(alunos.filter((a) => sumiu[a.id]), sumiu)}${corpo}`, '', navProf(prof, 'alunos'));
}

function paginaConta(prof, aviso = '') {
  const primeira = !prof.senha_hash;
  return pagina('Conta', 'conta', `<header><div><h1>${esc(prof.nome)}</h1><p>Login ${esc(prof.email)}</p></div></header>
${aviso ? `<p class="aviso" role="status">${esc(aviso)}${aviso === 'Senha trocada.' ? ' <a href="/prof/presenca">Ir para a chamada</a>' : ''}</p>` : ''}
<section class="card" style="max-width:520px">
  <h2>${primeira ? 'Crie a sua senha' : 'Trocar a senha'}</h2>
  ${primeira ? '<p class="meta">Antes de continuar: a sua conta vê os dados dos alunos, inclusive de menores, então a senha não pode ser o telefone. Crie uma senha só sua.</p>' : ''}
  <form method="post" action="/prof/senha" class="mudar__form">
    <label class="campo">${primeira ? 'Senha atual (o seu telefone, só os números com DDD)' : 'Senha atual'}<input name="atual" type="password" autocomplete="current-password" required></label>
    <label class="campo">Nova senha<input name="nova" type="password" autocomplete="new-password" minlength="6" required></label>
    <label class="campo">Repita a nova senha<input name="repete" type="password" autocomplete="new-password" minlength="6" required></label>
    <button class="btn" type="submit">${primeira ? 'Criar a senha' : 'Trocar a senha'}</button>
  </form>
</section>
<form method="post" action="/prof/sair" style="margin-top:var(--space-lg)"><button class="link-btn" type="submit">Sair</button></form>`, '', navProf(prof, 'conta'));
}

export async function rotasProfessor(req, env, url) {
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const post = req.method === 'POST';
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const prod = ehProducao(req.url);

  if (p === '/prof/entrar') {
    if (!post) return (await profDaSessao(req, env)) ? Response.redirect(`${url.origin}/prof`, 303) : html(paginaEntrar());
    const form = await req.formData();
    const email = normEmail(form.get('email'));
    const senha = String(form.get('senha') ?? '').slice(0, 200);
    const prof = email ? await env.DB.prepare('SELECT * FROM professores WHERE email = ? AND ativo = 1').bind(email).first() : null;
    if (prof?.bloqueado_ate && utc(prof.bloqueado_ate) > new Date()) return html(paginaEntrar({ erro: 'Muitas tentativas erradas. Espere 15 minutos ou fale com a coordenação.', email }), 429);
    if (!prof || !(await senhaConfere({ senha_hash: prof.senha_hash, whatsapp: prof.telefone }, senha))) {
      if (prof && prod) await env.DB.prepare("UPDATE professores SET falhas = CASE WHEN falhas + 1 >= 5 THEN 0 ELSE falhas + 1 END, bloqueado_ate = CASE WHEN falhas + 1 >= 5 THEN datetime('now', '+15 minutes') ELSE bloqueado_ate END WHERE id = ?").bind(prof.id).run();
      return html(paginaEntrar({ erro: 'E-mail ou senha não conferem.', email }), 401);
    }
    if (prod) await env.DB.prepare("UPDATE professores SET falhas = 0, bloqueado_ate = NULL, ultimo_acesso = datetime('now') WHERE id = ?").bind(prof.id).run();
    return new Response(null, { status: 303, headers: { location: '/prof', 'set-cookie': cookie(await criarSessao(env, prof)) } });
  }
  if (p === '/prof/sair' && post) return new Response(null, { status: 303, headers: { location: '/prof/entrar', 'set-cookie': cookie('', 0) } });

  const prof = await profDaSessao(req, env);
  if (!prof) return Response.redirect(`${url.origin}/prof/entrar`, 303);
  const mods = instrumentosDe(prof);
  const permitido = (a) => a.professor_id === prof.id; // só os alunos que a coordenação marcou para ele

  // A conta do professor vê dados dos alunos (inclusive menores): no 1º acesso, ele cria uma senha antes de tudo.
  if (!prof.senha_hash && prod && !['/prof/conta', '/prof/senha'].includes(p)) return Response.redirect(`${url.origin}/prof/conta`, 303);
  if (p === '/prof') return Response.redirect(`${url.origin}/prof/presenca`, 303);
  // Acompanhamento do treino e lição de casa, só dos instrumentos do professor.
  const treino = await rotasTreinoEquipe(req, env, url, {
    base: '/prof', autor: prof.nome, modulos: mods, professorId: prof.id,
    alunos: async () => (await env.DB.prepare('SELECT a.*, i.nome, i.idade, i.pagamento FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id ORDER BY i.nome COLLATE NOCASE').all()).results.filter(permitido).filter(naTurma),
    acompanhamento: () => carregarAcompanhamento(env),
    pagina: (titulo, aba, corpo) => html(pagina(titulo, aba, corpo, '', navProf(prof, 'acompanhamento'))),
  });
  if (treino) return treino;
  if (p === '/prof/presenca' || p === '/prof/presenca/resto') return (await rotasPresenca(req, env, url, { base: '/prof', permitido, nav: navProf(prof, 'presenca') })) ?? new Response('Não encontrado.', { status: 404 });
  const modsConteudo = prof.todos ? NOMES_MODULOS : mods; // quem ajuda a revisar vê o conteúdo de todos
  // Prova liberada pelo professor aparece só para os alunos dele (das turmas dele).
  if (p === '/prof/conteudo/liberar' && post) {
    const f = await req.formData();
    const modulo = String(f.get('modulo'));
    const ir = `/prof/conteudo/provas?modulo=${encodeURIComponent(modulo)}`;
    const volta = (m) => Response.redirect(`${url.origin}${ir}&aviso=${encodeURIComponent(m)}`, 303);
    if (!mods.includes(modulo)) return volta('Esse instrumento não é seu.');
    const prova = conteudoDo(modulo).provas.find((x) => x.id === String(f.get('prova')));
    if (!prova) return volta('Prova não encontrada.');
    if (!prod) return volta('Prévia: nada foi salvo.');
    const liga = String(f.get('liga')) === '1';
    await liberarProvas(env, [prova.id], liga, prof.id);
    if (liga) await avisarTurma(env, req, modulo, prof.id, { title: 'Prova liberada', body: `A ${prova.titulo} já está na aba Provas.`, url: '/aluno/provas' });
    return volta(liga ? `${prova.titulo} liberada para os seus alunos de ${modulo}.` : `${prova.titulo} recolhida dos seus alunos.`);
  }
  if (p.startsWith('/prof/conteudo') && !post) {
    if (!modsConteudo.length) return html(pagina('Conteúdo', 'conteudo', '<p class="vazio">A coordenação ainda não escolheu os seus instrumentos.</p>', '', navProf(prof, 'conteudo')));
    const q = url.searchParams.get('modulo');
    const podeLiberar = mods.includes(modsConteudo.includes(q) ? q : modsConteudo[0]);
    return rotaConteudo(env, url, { base: '/prof/conteudo', voltar: '/prof/presenca', modulos: modsConteudo, sugerir: '/prof/sugestoes/nova', minhas: '/prof/sugestoes', podeLiberar, profId: prof.id });
  }
  if (p === '/prof/sugestoes/nova' && post) return salvarSugestao(req, env, url, { autor: prof.nome, professorId: prof.id, modulosPermitidos: modsConteudo });
  if (p === '/prof/sugestoes') {
    const { results } = await env.DB.prepare('SELECT * FROM sugestoes WHERE professor_id = ? ORDER BY id DESC').bind(prof.id).all();
    return html(paginaMinhas(results, navProf(prof, 'conteudo')));
  }
  if (p === '/prof/alunos/historico') return rotaHistorico(env, url, { base: '/prof/alunos', permitido, nav: navProf(prof, 'alunos') });
  if (p === '/prof/alunos') {
    const { results } = await env.DB.prepare(`SELECT a.id, a.login, a.modulo, a.professor_id, a.ultimo_acesso, a.criado_em, i.nome, i.idade, i.pagamento,
      (SELECT count(*) FROM presencas x WHERE x.aluno_id = a.id AND x.status = 'presente') AS presentes,
      (SELECT count(*) FROM presencas x WHERE x.aluno_id = a.id) AS chamadas
      FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id ORDER BY i.nome COLLATE NOCASE`).all();
    const alunos = results.filter(permitido).filter(naTurma);
    const progresso = (await env.DB.prepare('SELECT aluno_id, item FROM progresso').all()).results;
    const xp = Object.fromEntries((await env.DB.prepare('SELECT aluno_id, sum(xp) AS xp FROM jogos_partidas GROUP BY aluno_id').all()).results.map((r) => [r.aluno_id, r.xp]));
    return html(paginaTurma(prof, alunos, { progresso, xp, acomp: await carregarAcompanhamento(env) }));
  }
  if (p === '/prof/conta') return html(paginaConta(prof, (url.searchParams.get('aviso') || '').slice(0, 140)));
  if (p === '/prof/senha' && post) {
    const form = await req.formData();
    const [atual, nova, repete] = ['atual', 'nova', 'repete'].map((k) => String(form.get(k) ?? '').slice(0, 200));
    const volta = (m) => Response.redirect(`${url.origin}/prof/conta?aviso=${encodeURIComponent(m)}`, 303);
    if (!(await senhaConfere({ senha_hash: prof.senha_hash, whatsapp: prof.telefone }, atual))) return volta('A senha atual não confere.');
    if (nova.length < 6) return volta('A nova senha precisa ter pelo menos 6 caracteres.');
    if (nova !== repete) return volta('As duas senhas novas não são iguais.');
    if (nova.replace(/\D/g, '') === String(prof.telefone || '').replace(/\D/g, '') && !nova.replace(/[\d\s().+-]/g, '')) return volta('A nova senha não pode ser o telefone.');
    if (!prod) return volta('Prévia: a senha não foi trocada.');
    const row = await env.DB.prepare('UPDATE professores SET senha_hash = ?, senha_versao = senha_versao + 1 WHERE id = ? RETURNING id, senha_versao').bind(await hashSenha(nova), prof.id).first();
    return new Response(null, { status: 303, headers: { location: `/prof/conta?aviso=${encodeURIComponent('Senha trocada.')}`, 'set-cookie': cookie(await criarSessao(env, row)) } });
  }
  return Response.redirect(`${url.origin}/prof/presenca`, 303);
}

// ---------- /admin/professores (coordenação) ----------

export function mensagemAcessoProf(prof) {
  return [
    `Olá, ${PRIMEIRO(prof.nome)}!`,
    `Aqui é da coordenação das aulas de música da Igreja Metodista em Ceilândia Norte. Sua área de professor já está no ar: a chamada, a sua turma de ${instrumentosDe(prof).join(', ').replace(/, ([^,]*)$/, ' e $1')}, e o conteúdo dos alunos.`,
    '',
    `*Endereço:* https://${PROD_HOST}/prof`,
    `*Login:* ${prof.email}`,
    prof.senha_hash ? '*Senha:* a que você criou. Se esqueceu, é só pedir aqui.' : '*Senha no 1º acesso:* o número deste telefone, só os números com DDD. Logo depois o site pede para você criar uma senha sua.',
    '',
    'Deus abençoe!',
  ].join('\n');
}

const checks = (nome, marcados = [], todos = false) => `<fieldset class="tipos tipos--multi"><legend>Instrumentos (turma e chamada)</legend>${NOMES_MODULOS.map((m) => `<label><input type="checkbox" name="${nome}" value="${esc(m)}"${marcados.includes(m) ? ' checked' : ''}><span>${esc(m)}</span></label>`).join('')}</fieldset>
<label class="check-linha"><input type="checkbox" name="todos" value="1"${todos ? ' checked' : ''}><span>Também revisa o conteúdo de <b>todos</b> os instrumentos</span></label>`;

export function paginaProfessores(profs, { url, agora = new Date() } = {}) {
  const aviso = (url?.searchParams.get('aviso') || '').slice(0, 140);
  const card = (p) => `<article class="card${p.ativo ? '' : ' card--off'}">
  <div><h2>${esc(p.nome)}${p.ativo ? '' : ' <span class="tag">desativado</span>'}</h2><p class="meta">${esc(p.email)}, ${esc(foneBR(p.telefone))}</p>
  ${p.todos ? '<p class="meta"><b>Revisa o conteúdo de todos os instrumentos</b></p>' : ''}
  <p class="meta">${p.ultimo_acesso ? `entrou ${esc(quando(p.ultimo_acesso, agora))}` : 'ainda não entrou'}, senha: ${p.senha_hash ? '<b>criada por ele</b>' : 'o telefone (vai criar uma no próximo acesso)'}</p></div>
  <form method="post" action="/admin/professores/instrumentos" class="mudar__form"><input type="hidden" name="id" value="${esc(p.id)}">
    ${checks('instrumento', instrumentosDe(p), Boolean(p.todos))}
    <button class="link-btn" type="submit">Salvar</button>
  </form>
  <div class="acoes">
    ${p.ativo ? `<a class="btn btn--wa" href="${esc(wa(p.telefone, mensagemAcessoProf(p)))}" target="_blank" rel="noopener">Enviar acesso no WhatsApp</a>` : ''}
    ${p.senha_hash || p.bloqueado_ate ? `<form method="post" action="/admin/professores/acao" data-pergunta="Voltar a senha de ${esc(p.nome)} para o telefone?"><input type="hidden" name="id" value="${esc(p.id)}"><input type="hidden" name="acao" value="senha"><button class="link-btn" type="submit">Resetar senha</button></form>` : ''}
    <form method="post" action="/admin/professores/acao" data-pergunta="${p.ativo ? `Desativar ${esc(p.nome)}? Ele não vai mais conseguir entrar.` : `Reativar ${esc(p.nome)}?`}"><input type="hidden" name="id" value="${esc(p.id)}"><input type="hidden" name="acao" value="${p.ativo ? 'desativar' : 'ativar'}"><button class="link-btn" type="submit">${p.ativo ? 'Desativar' : 'Reativar'}</button></form>
  </div>
</article>`;
  return pagina('Professores', 'professores', `<header><div><h1>Professores</h1><p>Cada professor entra em <b>/prof</b> com o e-mail; a senha é o telefone até ele trocar. Ele só vê os alunos dos instrumentos marcados.</p></div></header>
${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}
<section class="card novo-prof">
  <h2>Cadastrar professor</h2>
  <form method="post" action="/admin/professores/novo" class="mudar__form">
    <label class="campo">Nome<input name="nome" required maxlength="120" autocomplete="off"></label>
    <label class="campo">E-mail (será o login)<input name="email" type="email" required maxlength="120" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <label class="campo">Telefone com DDD (será a senha)<input name="telefone" type="tel" inputmode="tel" required placeholder="(61) 99999-0000" autocomplete="off"></label>
    ${checks('instrumento')}
    <button class="btn" type="submit">Cadastrar</button>
  </form>
</section>
<div class="lista">${profs.map(card).join('') || '<p class="vazio">Nenhum professor cadastrado ainda.</p>'}</div>`,
  `<script>document.querySelectorAll('form[data-pergunta]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));</script>`);
}

export async function rotasAdminProfessores(req, env, url) {
  const p = url.pathname;
  const post = req.method === 'POST';
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const prod = ehProducao(req.url);
  const volta = (msg) => Response.redirect(`${url.origin}/admin/professores?aviso=${encodeURIComponent(msg)}`, 303);
  if (p === '/admin/professores' && !post) {
    const { results } = await env.DB.prepare('SELECT * FROM professores ORDER BY ativo DESC, nome COLLATE NOCASE').all();
    return html(paginaProfessores(results, { url }));
  }
  if (!post) return null;
  const form = await req.formData();
  const instrumentos = form.getAll('instrumento').map(String).filter((i) => NOMES_MODULOS.includes(i));
  if (p === '/admin/professores/novo') {
    const nome = String(form.get('nome') ?? '').trim().slice(0, 120);
    const email = normEmail(form.get('email'));
    const tel = digitos(form.get('telefone'));
    if (!nome) return volta('Informe o nome.');
    if (!emailOk(email)) return volta('Informe um e-mail válido.');
    if (tel.length < 10 || tel.length > 11) return volta('Informe o telefone com DDD, como (61) 99999-0000.');
    if (!instrumentos.length) return volta('Marque pelo menos um instrumento.');
    if (!prod) return volta('Prévia: nada foi salvo.');
    if (await env.DB.prepare('SELECT id FROM professores WHERE email = ?').bind(email).first()) return volta('Já existe um professor com esse e-mail.');
    await env.DB.prepare('INSERT INTO professores (nome, email, telefone, instrumentos, todos) VALUES (?, ?, ?, ?, ?)').bind(nome, email, tel, JSON.stringify(instrumentos), form.get('todos') === '1' ? 1 : 0).run();
    return volta(`${nome} cadastrado. Agora é só mandar o acesso pelo WhatsApp.`);
  }
  const id = Number(form.get('id'));
  if (!Number.isInteger(id) || id < 1) return volta('Pedido inválido.');
  if (p === '/admin/professores/instrumentos') {
    if (!instrumentos.length) return volta('Marque pelo menos um instrumento.');
    if (!prod) return volta('Prévia: nada foi salvo.');
    const todos = form.get('todos') === '1' ? 1 : 0;
    const row = await env.DB.prepare('UPDATE professores SET instrumentos = ?, todos = ? WHERE id = ? RETURNING nome').bind(JSON.stringify(instrumentos), todos, id).first();
    return volta(row ? `${row.nome}: ${instrumentos.join(', ')}${todos ? ' (revisa todos)' : ''}.` : 'Esse professor não existe mais.');
  }
  if (p === '/admin/professores/acao') {
    const acao = String(form.get('acao'));
    const sql = {
      senha: 'UPDATE professores SET senha_hash = NULL, senha_versao = senha_versao + 1, falhas = 0, bloqueado_ate = NULL WHERE id = ? RETURNING nome',
      desativar: 'UPDATE professores SET ativo = 0, senha_versao = senha_versao + 1 WHERE id = ? RETURNING nome',
      ativar: 'UPDATE professores SET ativo = 1 WHERE id = ? RETURNING nome',
    }[acao];
    if (!sql) return volta('Pedido inválido.');
    if (!prod) return volta('Prévia: nada foi salvo.');
    const row = await env.DB.prepare(sql).bind(id).first();
    if (!row) return volta('Esse professor não existe mais.');
    return volta({ senha: `A senha de ${row.nome} voltou a ser o telefone.`, desativar: `${row.nome} foi desativado.`, ativar: `${row.nome} foi reativado.` }[acao]);
  }
  return null;
}

