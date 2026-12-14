// Área do aluno (/aluno): login nome.sobrenome, senha = WhatsApp da inscrição (até o aluno trocar),
// um módulo por instrumento com aulas, exercícios, provas e ferramentas, e a presença do aluno.
import { ico } from './icone.js';
import { ehProducao, utc, esc, json, PRIMEIRO, digitos, wa, PROD_HOST } from './comum.js';
import { MODULOS, NOMES_MODULOS, TEORIA, TONICA_BAIXO, conteudoDo, exerciciosDo, provaDo } from './conteudo.js';
import { demoHTML } from './demos.js';
import { desenho, braco, casasDe, teclado } from './desenho.js';
import { encontrosDo } from './encontros.js';
import { HORARIO, proximoSabado, proximaAula, tipoDo, diaCurto, linkSeguro, selo } from './calendario.js';
import { hojeBR } from './comum.js';
import { carregarHistorico, historicoHTML, montarHistorico } from './historico.js';
import { requisitosCertificado, cartaoCertificado, paginaCertificado } from './certificado.js';
import { salvarFeedback } from './feedback.js';
import { salvarUso, carregarLicoes, licaoAtual, carregarDoAluno, progressoLicao, licaoHTML, transparenciaHTML, provasDoAluno } from './treino.js';
import { gravadorHTML, gravacoesDoAluno, comentariosNovos, marcarVistos, rotasGravacoesAluno } from './gravacoes.js';
import { chavePublica, validarInscricao } from './push.js';

// ---------- Logins ----------

const PARTICULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e', 'di', 'du', 'del']);
export const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const partesNome = (nome) => semAcento(nome).replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((p) => p && !PARTICULAS.has(p));

// nome.sobrenome (primeiro e último nome). Se já existir, tenta nome.meio.sobrenome e, por fim, um número.
// "Maria fernanda nunes da Costa" → maria.costa. Devolve { inscricao_id, login, modulo } para cada inscrição.
export function gerarLogins(inscricoes, usados = []) {
  const ja = new Set(usados);
  return [...inscricoes].sort((a, b) => a.id - b.id).map((i) => {
    const p = partesNome(i.nome);
    const cand = p.length >= 2 ? [`${p[0]}.${p.at(-1)}`, ...p.slice(1, -1).map((m) => `${p[0]}.${m}.${p.at(-1)}`)] : p.length ? [p[0]] : [];
    let login = cand.find((c) => !ja.has(c));
    for (let n = 2; !login; n++) if (!ja.has(`${cand[0] || 'aluno'}${n}`)) login = `${cand[0] || 'aluno'}${n}`;
    ja.add(login);
    return { inscricao_id: i.id, login, modulo: NOMES_MODULOS.includes(i.instrumento1) ? i.instrumento1 : NOMES_MODULOS[0] };
  });
}

// Cria no banco os acessos que faltam (inscrições sem aluno). Devolve quantos criou.
export async function criarAcessos(env) {
  const { results: sem } = await env.DB.prepare('SELECT i.id, i.nome, i.instrumento1 FROM inscricoes i LEFT JOIN alunos a ON a.inscricao_id = i.id WHERE a.id IS NULL').all();
  if (!sem.length) return 0;
  const { results: usados } = await env.DB.prepare('SELECT login FROM alunos').all();
  const novos = gerarLogins(sem, usados.map((u) => u.login));
  await env.DB.batch(novos.map((n) => env.DB.prepare('INSERT INTO alunos (inscricao_id, login, modulo) VALUES (?, ?, ?)').bind(n.inscricao_id, n.login, n.modulo)));
  return novos.length;
}

// ---------- Senha ----------

const enc = new TextEncoder();
export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const ITERACOES = 100000; // o máximo do PBKDF2 no Workers
const iguais = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
async function pbkdf2(senha, sal, iter) {
  const k = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, k, 256));
}
export async function hashSenha(senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERACOES}$${b64u(sal)}$${await pbkdf2(senha, sal, ITERACOES)}`;
}
// Sem senha própria, vale o WhatsApp da inscrição: só os números com DDD ("61999990000"), com ou sem máscara.
export async function senhaConfere(aluno, senha) {
  if (!aluno.senha_hash) {
    const d = digitos(senha);
    return d.length >= 10 && iguais(d, digitos(aluno.whatsapp));
  }
  const [, iter, sal, h] = aluno.senha_hash.split('$');
  return iguais(await pbkdf2(String(senha), deB64u(sal), Number(iter)), h);
}

// ---------- Sessão (cookie assinado; não grava nada no banco, então funciona nas prévias) ----------

const COOKIE = 'aluno';
const DIAS = 30;
export async function chave(env) {
  const row = await env.DB.prepare("SELECT valor FROM config WHERE chave = 'segredo_sessao'").first();
  if (!row?.valor) throw new Error('Falta o segredo da sessão (migration 0005).');
  return crypto.subtle.importKey('raw', enc.encode(row.valor), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
export async function criarSessao(env, aluno, agora = Date.now()) {
  const base = `${aluno.id}.${Math.floor(agora / 1000) + DIAS * 86400}.${aluno.senha_versao}`;
  return `${base}.${b64u(await crypto.subtle.sign('HMAC', await chave(env), enc.encode(base)))}`;
}
const cookieSessao = (valor, maxAge = DIAS * 86400) => `${COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
const lerCookie = (req, nome) => (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(nome + '='))?.slice(nome.length + 1) || '';

export const SELECT_ALUNO = 'SELECT a.*, i.nome, i.whatsapp, i.idade, i.responsavel, i.whatsapp_de, i.instrumento1 FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id';
export async function alunoDaSessao(req, env) {
  const [id, exp, versao, sig] = lerCookie(req, COOKIE).split('.');
  if (!sig || Number(exp) * 1000 < Date.now()) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await chave(env), deB64u(sig), enc.encode(`${id}.${exp}.${versao}`));
    if (!ok) return null;
  } catch {
    return null;
  }
  const a = await env.DB.prepare(`${SELECT_ALUNO} WHERE a.id = ?`).bind(Number(id)).first();
  return a && a.senha_versao === Number(versao) ? a : null;
}

// ---------- Páginas ----------

const ABAS = [
  ['aulas', '/aluno', 'Aulas', '<path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3Z"/><path d="M18 8h2v13H7"/>'],
  ['provas', '/aluno/provas', 'Provas', '<path d="M9 4h6v3H9z"/><path d="M7 5H5v16h14V5h-2"/><path d="m9 14 2 2 4-4"/>'],
  ['gravar', '/aluno/gravar', 'Gravar', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'],
  ['conta', '/aluno/conta', 'Eu', '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'],
];

// Modo revisão (/admin/conteudo): a coordenação vê as páginas do aluno de qualquer módulo, sem login de aluno.
// Os links /aluno/... viram /admin/conteudo/... e os botões que gravam ficam desligados.
export function link(aluno, caminho) {
  if (!aluno?.revisao) return caminho;
  return `${caminho.replace(/^\/aluno/, aluno.revisao.base)}?modulo=${encodeURIComponent(aluno.modulo)}`;
}
// Botão "Sugerir correção" (só no modo revisão com sugestões ligadas). onde = caminho legível; trecho = o texto atual.
const limpa = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
export const sug = (aluno, onde, trecho = '') => (aluno?.revisao?.sugerir
  ? `<button type="button" class="sug" data-sugerir="${esc(`${aluno.modulo} › ${onde}`)}" data-trecho="${esc(limpa(trecho))}" aria-label="Sugerir correção: ${esc(onde)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg><span>Sugerir</span></button>`
  : '');
const dialogoSugestao = (aluno) => `<dialog class="sug-dialogo" data-url="${esc(aluno.revisao.sugerir)}" data-modulo="${esc(aluno.modulo)}">
  <form method="dialog" class="form">
    <h2>Sugerir correção</h2>
    <p class="sug-dialogo__onde" data-onde></p>
    <blockquote class="sug-dialogo__trecho" data-trecho hidden></blockquote>
    <label>O que mudar?<textarea name="texto" rows="5" maxlength="1500" required placeholder="Ex.: trocar a explicação por…"></textarea></label>
    <div class="botoes"><button type="button" class="btn btn--leve" data-cancelar>Cancelar</button><button type="submit" class="btn" data-enviar>Enviar</button></div>
  </form>
</dialog>
<script src="/aluno/sugestoes.js" defer></script>`;

// Botão Feedback (topo da área do aluno): a caixa é public/aluno/feedback.js; a coordenação lê em /admin/feedback.
const TIPOS_FEEDBACK = [['problema', 'Problema', '<path d="M8 6a4 4 0 0 1 8 0v1H8Z"/><rect x="7" y="7" width="10" height="12" rx="5"/><path d="M12 11v8M3 10h4M17 10h4M3 16h4M17 16h4"/>'], ['sugestao', 'Sugestão', '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>'], ['elogio', 'Elogio', '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>'], ['outro', 'Outro', '<path d="M4 5h16v11H8l-4 4Z"/>']];
const botaoFeedback = '<button type="button" class="topo__feedback" data-feedback><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4Z"/><path d="M8 9h8M8 12h5"/></svg>Feedback</button>';
const dialogoFeedback = `<dialog class="sug-dialogo fb-dialogo" aria-labelledby="fb-titulo">
  <form method="dialog" class="form">
    <h2 id="fb-titulo">Fale com a coordenação</h2>
    <p>Conte um problema, sugira uma melhoria ou diga o que está funcionando bem.</p>
    <fieldset class="fb-tipos"><legend class="visually-hidden">Tipo</legend>${TIPOS_FEEDBACK.map(([v, nome, d], k) => `<label><input type="radio" name="tipo" value="${v}"${k ? '' : ' checked'}><span><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>${nome}</span></label>`).join('')}</fieldset>
    <label>Mensagem<textarea name="texto" rows="5" maxlength="2000" required placeholder="O que aconteceu? O que você esperava que acontecesse? Se lembrar, conte os passos até o erro."></textarea></label>
    <p class="fb-conta" aria-live="polite"><span data-conta>0</span> / 2000</p>
    <label class="fb-dados"><input type="checkbox" name="dados" checked> Mandar junto a página onde estou e os dados do aparelho (ajuda a achar um problema)</label>
    <div class="botoes"><button type="button" class="btn btn--leve" data-cancelar>Cancelar</button><button type="submit" class="btn" data-enviar>Enviar</button></div>
  </form>
</dialog>
<script src="/aluno/feedback.js" defer></script>`;

const barraRevisao = (aluno, aba) => `<div class="revisao">
  <div class="revisao__topo"><a class="revisao__voltar" href="${aluno.revisao.voltar}">${ico('voltar')} Painel</a><b>Modo revisão</b><span>Você vê o que o aluno vê. Nada aqui é gravado.</span>${aluno.revisao.sugerir ? `<span class="revisao__dica">Toque em <b>Sugerir</b> para propor uma correção.</span>${aluno.revisao.minhas ? ` <a class="revisao__voltar" href="${aluno.revisao.minhas}">Minhas sugestões</a>` : ''}` : ''}</div>
  ${aluno.revisao.modulos.length > 1 ? `<nav class="revisao__mods" aria-label="Módulo">${aluno.revisao.modulos.map((m) => `<a href="${link({ ...aluno, modulo: m }, ABAS.find((a) => a[0] === aba)?.[1] || '/aluno')}"${m === aluno.modulo ? ' aria-current="page"' : ''}>${esc(m)}</a>`).join('')}</nav>` : ''}
</div>`;

const abasHTML = (aluno, aba) => `<nav class="abas" aria-label="Seções">${ABAS.filter(([id]) => !(aluno.revisao && id === 'conta')).map(([id, href, nome, icone]) => `<a href="${link(aluno, href)}"${id === aba ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icone}</svg>${nome}</a>`).join('')}</nav>`;
export function layout({ titulo, aluno = null, aba = '', corpo, scripts = '', semAbas = false }) {
  const m = aluno && MODULOS[aluno.modulo];
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex"><title>${esc(titulo)} | Área do aluno</title>
<meta name="theme-color" content="#f7f3e8">
<link rel="manifest" href="/aluno/app.webmanifest"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" sizes="32x32" href="/img/favicon-32.png"><link rel="apple-touch-icon" href="/img/apple-touch-icon.png"><meta name="apple-mobile-web-app-title" content="Aulas de Música"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">
<link rel="preconnect" href="https://api.fontshare.com"><link href="https://api.fontshare.com/v2/css?f[]=chillax@500,600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/aluno/aluno.css">
<script>/* iPhone: sem isso, as demonstrações das aulas ficam mudas com a chave do silencioso ligada (Safari 16.4+). O microfone pede 'auto'. */
window.sessaoAudio = function (t) { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) {} }; sessaoAudio('playback');</script>
</head><body${aluno ? ` data-modulo="${esc(m?.slug || '')}"` : ' class="fora"'}>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
${aluno?.revisao ? barraRevisao(aluno, aba) : ''}
${aluno ? `<header class="topo"><a class="topo__marca" href="${link(aluno, '/aluno')}"><img src="/img/adoremore.svg" width="633" height="100" alt="AdoreMore"></a>
${aluno.revisao ? '' : botaoFeedback}<div class="topo__quem"><b>${esc(PRIMEIRO(aluno.nome))}</b><span>${esc(aluno.modulo)}</span></div></header>
${semAbas ? '' : abasHTML(aluno, aba)}` : ''}
<main class="pagina" id="conteudo">${corpo}</main>
${aluno?.revisao?.sugerir ? dialogoSugestao(aluno) : ''}${aluno && !aluno.revisao ? dialogoFeedback : ''}
${scripts}${aluno && !aluno.revisao ? `<script src="/aluno/app.js" defer></script><script src="/aluno/uso.js" data-aba="${esc(aba)}" defer></script>` : ''}
</body></html>`;
}
const html = (body, status = 200, extra = {}) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...extra } });
const volta = (url, aviso = '') => Response.redirect(`${new URL(url).origin}${aviso ? `${new URL(url).pathname}?aviso=${encodeURIComponent(aviso)}` : new URL(url).pathname}`, 303);
const avisoDe = (url) => {
  const a = (url.searchParams.get('aviso') || '').slice(0, 140);
  return a ? `<p class="aviso" role="status">${esc(a)}</p>` : '';
};

export function paginaEntrar({ erro = '', login = '' } = {}) {
  return layout({
    titulo: 'Entrar',
    corpo: `<section class="entrar">
  <a class="entrar__marca" href="/"><img class="entrar__logo" src="/img/adoremore.svg" width="633" height="100" alt="AdoreMore: voltar para o site"></a>
  <h1>Área do aluno</h1>
  <p class="lead">Aulas de música da Igreja Metodista em Ceilândia Norte</p>
  <form method="post" action="/aluno/entrar" class="cartao form">
    ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
    <p class="dica"><b>Primeiro acesso:</b> use o número de WhatsApp da inscrição como login e como senha, só os números com DDD (exemplo: 61999990000). Lá dentro você confirma um login com o seu nome.</p>
    <label>Login ou WhatsApp<input name="login" value="${esc(login)}" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="61999990000 ou maria.costa" required></label>
    <label for="senha">Senha</label>
    <div class="senha"><input id="senha" name="senha" type="password" autocomplete="current-password" inputmode="text" required><button type="button" class="senha__ver" aria-controls="senha" aria-pressed="false">Mostrar</button></div>
    <p class="dica">Depois do primeiro acesso, o login com nome é o primeiro e o último nome, com ponto no meio e sem acento (Maria Fernanda Nunes da Costa entra como maria.costa). O WhatsApp continua valendo como login.</p>
    <button class="btn btn--cheio" type="submit">Entrar</button>
  </form>
  <p class="dica centro">Não sabe seu login? <a href="https://wa.me/5561995111876?text=${encodeURIComponent('Olá! Preciso do meu login da área do aluno das aulas de música.')}" target="_blank" rel="noopener">Fale com a coordenação</a>.</p>
  <p class="dica centro"><a href="/">Voltar para o site das aulas</a></p>
</section>
<script>
document.querySelector('.senha__ver').addEventListener('click', (e) => {
  const b = e.currentTarget, i = document.getElementById('senha'), ver = i.type === 'password';
  i.type = ver ? 'text' : 'password'; b.textContent = ver ? 'Esconder' : 'Mostrar'; b.setAttribute('aria-pressed', String(ver));
});
</script>`,
  });
}

// Desenho de um acorde no instrumento do módulo (violão/guitarra: braço; teclado: teclas; baixo: a tônica no braço).
export function desenhoAcorde(modulo, cifra) {
  const m = MODULOS[modulo];
  const v = m.acordes?.find((a) => a[0] === cifra);
  if (v) return braco(cifra, casasDe(v[2]), { legenda: `${cifra}, ${v[1]}` });
  const t = m.acordesTeclado?.find((a) => a[0] === cifra);
  if (t) return teclado(cifra, t[2]);
  if (modulo === 'Baixo' && TONICA_BAIXO[cifra]) return desenho({ baixo: [TONICA_BAIXO[cifra]], nome: `${cifra} (tônica)` });
  return '';
}

// Página inicial do aluno: as aulas do módulo e da teoria, com os exercícios para marcar.
// Aulas de sábado: resumo para quem foi, conteúdo completo para quem faltou. Abre pela presença marcada.
const treinoHTML = (t) => (t ? `<div class="treino"><span class="insight__rot">Para treinar em casa</span><p>${esc(t)}</p></div>` : '');
const DIA_SEMANA = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export function encontrosHTML(modulo, presencas = {}, aluno = null) {
  const lista = [...encontrosDo(modulo)].sort((a, b) => b.data.localeCompare(a.data));
  if (!lista.length) return '';
  // Uma aula por vez: o seletor no topo (Aula 1, Aula 2…) troca entre elas; abre na mais nova.
  const seletor = lista.length > 1 ? `<div class="seletor seletor--aulas" role="tablist" aria-label="Escolha a aula">${[...lista].reverse().map((e) => `<button type="button" role="tab" id="aba-enc-${esc(e.id)}" aria-controls="enc-${esc(e.id)}" aria-selected="${e === lista[0]}">Aula ${e.numero} <small>${esc(DIA_SEMANA(e.data))}</small></button>`).join('')}</div>` : '';
  return `<h2 class="secao">Aulas de sábado <small>o que vimos em sala</small></h2>
${seletor}<div class="encontros"${aluno && !aluno.revisao ? ' data-vista="/aluno/aula/vista"' : ''}>${lista.map((e, i) => {
    const st = presencas[e.data];
    const faltou = st === 'falta' || st === 'justificada';
    const aviso = st === 'presente' ? '<p class="encontro__st encontro__st--foi">Você esteve nesta aula. Aqui vai o resumo para relembrar.</p>'
      : faltou ? '<p class="encontro__st encontro__st--faltou">Você não veio nesta aula. Leia o conteúdo completo para chegar junto na próxima.</p>'
        : '<p class="encontro__st">Foi na aula? Leia o resumo. Faltou? Abra o conteúdo completo.</p>';
    const base = `enc-${esc(e.id)}`;
    return `<article class="cartao encontro" id="${base}" data-encontro="${esc(e.id)}"${lista.length > 1 ? ` role="tabpanel" aria-labelledby="aba-${base}"` : ''}${i ? ' hidden' : ''}>
  <p class="sobre">Sábado, ${DIA_SEMANA(e.data)}, aula ${e.numero}</p>
  <h3>${esc(e.titulo)}</h3>
  ${aviso}
  <div class="seletor" role="tablist" aria-label="Versão do conteúdo">
    <button type="button" role="tab" id="${base}-t1" aria-controls="${base}-r" aria-selected="${!faltou}" data-versao="resumo">Resumo <small>fui na aula</small></button>
    <button type="button" role="tab" id="${base}-t2" aria-controls="${base}-c" aria-selected="${faltou}" data-versao="completo">Completo <small>perdi a aula</small></button>
  </div>
  <div class="encontro__corpo" role="tabpanel" id="${base}-r" aria-labelledby="${base}-t1"${faltou ? ' hidden' : ''}>
    <div class="insights">${e.resumo.map((i) => `<div class="insight insight--${esc(i.cor)}"><span class="insight__rot">${esc(i.rotulo)}</span><b class="insight__fato">${esc(i.destaque)}</b><p>${esc(i.texto)}</p>${sug(aluno, `Aulas › Aula ${e.numero} › Resumo › ${i.rotulo}`, `${i.destaque}. ${i.texto}`)}</div>`).join('')}</div>
    ${treinoHTML(e.treino)}${sug(aluno, `Aulas › Aula ${e.numero} › Treino em casa`, e.treino)}
  </div>
  <div class="encontro__corpo" role="tabpanel" id="${base}-c" aria-labelledby="${base}-t2"${faltou ? '' : ' hidden'}>
    <ol class="blocos">${e.completo.map((b, n) => `<li class="bloco bloco--${esc(b.cor)}"><h4><span class="bloco__n">${n + 1}</span>${esc(b.titulo)}${sug(aluno, `Aulas › Aula ${e.numero} › Completo › ${b.titulo}`, b.html)}</h4><div class="texto">${b.html}</div></li>`).join('')}</ol>
    ${treinoHTML(e.treino)}
  </div>
</article>`;
  }).join('')}</div>`;
}

// Cartão do topo: quando é a próxima aula e se ela é presencial, online ou se o sábado foi cancelado.
export function proximaHTML(hoje, dias = {}) {
  const sab = proximoSabado(hoje);
  const { proxima, avisos } = proximaAula(hoje, dias);
  const cancelado = tipoDo(dias, sab).tipo === 'cancelada' ? { data: sab, ...dias[sab] } : null;
  if (!proxima && !cancelado) return '';
  const t = proxima ? tipoDo(dias, proxima) : null;
  const link = t?.tipo === 'online' ? linkSeguro(t.link) : '';
  const outros = avisos.filter((a) => a.data !== proxima && a.data !== cancelado?.data);
  return `<section class="cartao proxima proxima--${esc(t?.tipo || 'cancelada')}">
  ${cancelado ? `<p class="proxima__cancelada"><b>Sábado, ${diaCurto(cancelado.data)}: não vai ter aula.</b>${cancelado.motivo ? ` ${esc(cancelado.motivo)}` : ''}</p>` : ''}
  ${proxima ? `<div class="proxima__topo"><div><p class="sobre">Próxima aula</p><h2>Sábado, ${diaCurto(proxima)}</h2></div>${selo(t.tipo)}</div>
  <p class="proxima__onde">${HORARIO}, ${t.tipo === 'online' ? 'online, de casa' : 'Igreja Metodista em Ceilândia Norte'}</p>
  ${t.motivo ? `<p class="proxima__recado">${esc(t.motivo)}</p>` : ''}
  ${t.tipo === 'online' ? (link ? `<a class="btn btn--cheio" href="${esc(link)}" target="_blank" rel="noopener">Entrar na aula online</a>` : '<p class="dica">O link da aula online aparece aqui antes da aula.</p>') : ''}` : ''}
  ${outros.length ? `<ul class="proxima__avisos">${outros.map((a) => `<li><span class="num">${diaCurto(a.data)}</span> ${selo(a.tipo)}${a.motivo ? ` <span>${esc(a.motivo)}</span>` : ''}</li>`).join('')}</ul>` : ''}
</section>`;
}

export function paginaAulas(aluno, feitos = new Set(), aviso = '', presencas = {}, dias = {}, hoje = hojeBR()) {
  const c = conteudoDo(aluno.modulo);
  const todos = exerciciosDo(aluno.modulo);
  const nFeitos = todos.filter((e) => feitos.has(e.id)).length;
  const pct = todos.length ? Math.round((nFeitos / todos.length) * 100) : 0;
  const abertaId = c.aulas.find((a) => a.exercicios.some((e) => !feitos.has(e.id)))?.id;
  const aula = (a, n) => {
    const fe = a.exercicios.filter((e) => feitos.has(e.id)).length;
    return `<details class="aula"${a.id === abertaId ? ' open' : ''} id="${esc(a.id)}">
  <summary><span class="aula__n">${a.teoria ? 'T' : n}</span><span class="aula__t"><b>${esc(a.titulo)}</b><small data-conta>${fe} de ${a.exercicios.length} exercícios</small></span>${fe === a.exercicios.length ? `<span class="ok" aria-label="Concluída">${ico('certo', 'ico--botao')}</span>` : ''}</summary>
  <div class="aula__corpo">
    ${sug(aluno, `Aulas › ${a.teoria ? 'Teoria' : 'Para praticar'} › ${a.titulo}`, a.texto)}
    <div class="texto">${a.texto}</div>
    ${a.desenhos?.length ? `<div class="desenhos">${a.desenhos.map(desenho).join('')}</div>` : ''}
    <h3>Exercícios</h3>
    <ol class="exercicios">${a.exercicios.map((e) => {
      const ok = feitos.has(e.id);
      return `<li id="ex-${esc(e.id)}"><form method="post" action="/aluno/progresso"><input type="hidden" name="item" value="${esc(e.id)}"><input type="hidden" name="feito" value="${ok ? 0 : 1}">
        <button type="submit" class="exercicio" aria-pressed="${ok}"${aluno.revisao ? ' disabled' : ''}><span class="caixa" aria-hidden="true"></span><span><b>${esc(e.titulo)}</b><span class="como">${esc(e.como)}</span></span></button></form>
        ${sug(aluno, `Aulas › Exercício › ${e.titulo}`, e.como)}
        ${e.acordes?.length ? `<div class="ex-acordes" aria-label="Como fazer: ${esc(e.acordes.join(', '))}">${e.acordes.map((c) => desenhoAcorde(aluno.modulo, c)).join('')}</div>` : ''}
        ${demoHTML(aluno.modulo, e.id)}</li>`;
    }).join('')}</ol>
  </div>
</details>`;
  };
  let n = 0;
  const doModulo = c.aulas.filter((a) => !a.teoria).map((a) => aula(a, ++n)).join('');
  const daTeoria = c.aulas.filter((a) => a.teoria).map((a) => aula(a)).join('');
  return layout({
    titulo: 'Aulas', aluno, aba: 'aulas',
    corpo: `${aviso}${aluno.revisao ? '' : cartaoInstalar(true)}${proximaHTML(hoje, dias)}<section class="capa">
  <img src="${esc(c.img)}" alt="" width="160" height="160">
  <div><p class="sobre">Módulo</p><h1>${esc(c.nome)}</h1><p>${esc(c.resumo)}</p></div>
</section>
<div class="progresso" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Exercícios feitos"><div style="width:${pct}%"></div></div>
<p class="progresso__txt"><b class="num" data-feitos>${nFeitos}</b> de <span class="num">${todos.length}</span> exercícios feitos</p>
${encontrosHTML(aluno.modulo, presencas, aluno)}
<h2 class="secao">Para praticar <small>${esc(c.nome.toLowerCase())}</small></h2>
<div class="aulas">${doModulo}</div>
<h2 class="secao">${esc(TEORIA.titulo)} <small>para todos os instrumentos</small></h2>
<div class="aulas">${daTeoria}</div>`,
    scripts: `<script src="/aluno/demo.js" defer></script><script>
document.querySelectorAll('.seletor').forEach((g) => g.querySelectorAll('[role="tab"]').forEach((t) => t.addEventListener('click', () => {
  g.querySelectorAll('[role="tab"]').forEach((x) => {
    const on = x === t;
    x.setAttribute('aria-selected', String(on));
    document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
  });
  vista(t.closest('[data-encontro]'));
})));

// Link para uma aula que não está aberta no seletor (#enc-…, da lição de casa): troca para ela antes de apontar.
function abrirAulaDoLink() {
  const alvo = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const aula = alvo && alvo.closest('[data-encontro]');
  if (aula && aula.hidden) document.getElementById('aba-' + aula.id)?.click();
}
addEventListener('hashchange', abrirAulaDoLink);
// Histórico: guarda qual aula de sábado o aluno abriu (resumo ou completo), uma vez por versão a cada visita.
const urlVista = document.querySelector('[data-vista]')?.dataset.vista;
const vistas = new Set();
function vista(card) {
  if (!urlVista || !card) return;
  const versao = card.querySelector('[role="tab"][aria-selected="true"]')?.dataset.versao;
  const chave = card.dataset.encontro + ':' + versao;
  if (!versao || vistas.has(chave)) return;
  vistas.add(chave);
  const fd = new FormData(); fd.set('encontro', card.dataset.encontro); fd.set('versao', versao);
  fetch(urlVista, { method: 'POST', body: fd, keepalive: true }).catch(() => vistas.delete(chave));
}
abrirAulaDoLink();
if (urlVista && 'IntersectionObserver' in window) {
  const timers = new Map();
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) timers.set(e.target, setTimeout(() => vista(e.target), 2000));
    else clearTimeout(timers.get(e.target));
  }), { threshold: 0.35 });
  document.querySelectorAll('[data-encontro]').forEach((c) => io.observe(c));
}
document.querySelectorAll('form[action="/aluno/progresso"]').forEach((f) => f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = f.querySelector('button');
  if (b.getAttribute('aria-busy') === 'true') return;
  b.setAttribute('aria-busy', 'true');
  try {
    const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { accept: 'application/json' } });
    const j = await r.json();
    if (!j.ok) throw new Error(j.erro || 'Não deu certo.');
    b.setAttribute('aria-pressed', String(j.feito));
    f.elements.feito.value = j.feito ? '0' : '1';
    const aula = f.closest('.aula');
    const fe = aula.querySelectorAll('.exercicio[aria-pressed="true"]').length;
    const tot = aula.querySelectorAll('.exercicio').length;
    aula.querySelector('[data-conta]').textContent = fe + ' de ' + tot + ' exercícios';
    const todos = document.querySelectorAll('.exercicio').length, feitos = document.querySelectorAll('.exercicio[aria-pressed="true"]').length;
    document.querySelector('[data-feitos]').textContent = feitos;
    document.querySelector('.progresso div').style.width = Math.round(feitos / todos * 100) + '%';
    if (j.aviso) alert(j.aviso);
  } catch (err) { alert('Não consegui salvar: ' + err.message); }
  finally { b.removeAttribute('aria-busy'); }
}));
</script>`,
  });
}

// liberadas: ids das provas que o aluno vê (null = todas, na revisão). podeLiberar: a revisão mostra o botão.
// daCoordenacao: na revisão do professor, as liberadas pela coordenação (ele não recolhe); liberadas é a lista dele.
const liberarHTML = (aluno, id, liberadas, podeLiberar, daCoordenacao) => {
  if (daCoordenacao?.has(id)) return '<div class="liberar"><span class="tag tag--ok">Liberada pela coordenação para todos</span></div>';
  const sim = liberadas.has(id), seus = daCoordenacao ? 'os seus alunos' : 'os alunos';
  return `<div class="liberar"><span class="tag${sim ? ' tag--ok' : ''}">${sim ? `Liberada para ${seus}` : 'Ainda não liberada'}</span>${podeLiberar ? `<form method="post" action="${esc(aluno.revisao.base)}/liberar"><input type="hidden" name="prova" value="${esc(id)}"><input type="hidden" name="modulo" value="${esc(aluno.modulo)}"><input type="hidden" name="liga" value="${sim ? 0 : 1}"><button type="submit" class="btn btn--leve">${sim ? 'Recolher' : `Liberar para ${seus}`}</button></form>` : ''}</div>`;
};
export function paginaProvas(aluno, tentativas = [], aviso = '', { liberadas = null, podeLiberar = false, daCoordenacao = null } = {}) {
  const c = conteudoDo(aluno.modulo);
  const revisao = Boolean(aluno.revisao);
  const visiveis = revisao || !liberadas ? c.provas : c.provas.filter((p) => liberadas.has(p.id));
  const lista = visiveis.map((p) => {
    const t = tentativas.filter((x) => x.prova === p.id);
    const melhor = t.reduce((m, x) => (!m || x.acertos / x.total > m.acertos / m.total ? x : m), null);
    return `<a class="cartao prova" href="${link(aluno, `/aluno/prova/${esc(p.id)}`)}">
  <span><b>${esc(p.titulo)}</b><small>${p.perguntas.length} perguntas sobre a aula ${p.aula}${p.nivel === 'desafio' ? ', a mais difícil' : ''}</small></span>
  ${melhor ? `<span class="nota${melhor.acertos / melhor.total >= 0.7 ? ' nota--boa' : ''}"><b class="num">${melhor.acertos}/${melhor.total}</b><small>${t.length === 1 ? '1 tentativa' : `${t.length} tentativas`}</small></span>` : `<span class="nota nota--nova">${aluno.revisao ? 'Gabarito' : 'Fazer'}</span>`}
</a>${revisao && liberadas ? liberarHTML(aluno, p.id, liberadas, podeLiberar, daCoordenacao) : ''}`;
  }).join('');
  return layout({
    titulo: 'Provas', aluno, aba: 'provas',
    corpo: `${aviso}<h1 class="titulo">Provas</h1>
<p class="lead">Responda sem pressa. Dá para refazer quantas vezes quiser: fica guardada a sua melhor nota, e o professor acompanha.</p>
${lista ? `<div class="lista">${lista}</div>` : '<p class="vazio cartao">Nenhuma prova por enquanto. Quando o professor liberar uma, ela aparece aqui.</p>'}`,
  });
}

export function paginaProva(aluno, prova, resultado = null) {
  // Na revisão, a prova aparece com o gabarito marcado.
  if (aluno.revisao) resultado = { respostas: prova.perguntas.map((q) => q.certa), acertos: prova.perguntas.length, gabarito: true };
  const perguntas = prova.perguntas.map((q, i) => {
    const r = resultado?.respostas[i];
    return `<fieldset class="cartao pergunta${resultado ? (r === q.certa ? ' pergunta--certa' : ' pergunta--errada') : ''}">
  <legend><span class="num">${i + 1}.</span> ${esc(q.p)}</legend>${sug(aluno, `Provas › ${prova.titulo} › Pergunta ${i + 1}`, `${q.p} Certa: ${q.opcoes[q.certa]}. ${q.explica}`)}
  ${q.opcoes.map((o, j) => `<label class="opcao${resultado && j === q.certa ? ' opcao--certa' : ''}${resultado && j === r && r !== q.certa ? ' opcao--errada' : ''}"><input type="radio" name="q${i}" value="${j}"${r === j ? ' checked' : ''}${resultado ? ' disabled' : ' required'}><span>${comCifras(o)}</span></label>`).join('')}
  ${resultado ? `<p class="explica">${resultado.gabarito ? '<b>Explicação que o aluno vê:</b> ' : r === q.certa ? '<b>Certo!</b> ' : '<b>Resposta certa:</b> ' + esc(q.opcoes[q.certa]) + '. '}${esc(q.explica)}</p>` : ''}
</fieldset>`;
  }).join('');
  const cab = resultado?.gabarito
    ? `<p class="aviso">Gabarito: a resposta certa está em verde. O aluno só vê isso depois de entregar a prova.</p>`
    : resultado
    ? `<section class="cartao resultado${resultado.acertos / prova.perguntas.length >= 0.7 ? ' resultado--bom' : ''}" role="status">
  <p class="sobre">Sua nota</p><p class="resultado__nota num">${resultado.acertos}<small>/${prova.perguntas.length}</small></p>
  <p>${resultado.acertos === prova.perguntas.length ? 'Gabaritou! Parabéns.' : resultado.acertos / prova.perguntas.length >= 0.7 ? 'Muito bem! Veja abaixo o que errou.' : 'Releia a aula e tente de novo. Você consegue!'}</p>
  ${resultado.aviso ? `<p class="dica">${esc(resultado.aviso)}</p>` : ''}
  <div class="botoes"><a class="btn" href="/aluno/prova/${esc(prova.id)}">Refazer</a><a class="btn btn--leve" href="/aluno/provas">Voltar às provas</a></div>
</section>`
    : '';
  return layout({
    titulo: prova.titulo, aluno, aba: 'provas',
    corpo: `<p class="voltar"><a href="${link(aluno, '/aluno/provas')}">${ico('voltar')} Provas</a></p><h1 class="titulo">${esc(prova.titulo)}</h1>
${cab}
<form method="post" action="/aluno/prova/${esc(prova.id)}" class="perguntas">
${perguntas}
${resultado ? '' : '<button class="btn btn--cheio" type="submit">Entregar prova</button>'}
</form>`,
  });
}

// Sequências de cifras (E A D G B E) viram <abbr> com o nome das notas, para leitores de tela.
const NOME_CIFRA = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
const comCifras = (texto) => esc(texto).replace(/\b[A-G](?: [A-G]\b){2,}/g, (m) => `<abbr class="cifra" title="${m.split(' ').map((n) => NOME_CIFRA[n]).join(', ')}">${m}</abbr>`);

// Crédito dos sons gravados, só onde eles tocam: as notas do violão são CC BY 4.0 (pedem crédito).
// Piano, guitarra, baixo e bateria são de domínio público ou CC0 (lista completa em public/sons/CREDITOS.md).
export const creditoSons = (aluno) => (aluno.modulo === 'Violão'
  ? '<p class="creditos">Sons do violão: <a href="https://freesound.org/people/quartertone/packs/11573/" target="_blank" rel="noopener">ClassicalGuitar-multisampled</a>, de quartertone (Freesound), licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt_BR" target="_blank" rel="noopener">CC BY 4.0</a>, preparados por Nicholaus Brosowsky (tonejs-instruments). Notas cortadas e com o volume ajustado.</p>'
  : '');

// Gravar: o aluno manda áudio ou vídeo para o professor comentar. gravacoes: null antes da migração 0011;
// no modo revisão o gravador fica desligado.
export function paginaGravar(aluno, { gravacoes = null, aviso = '' } = {}) {
  return layout({
    titulo: 'Gravar', aluno, aba: 'gravar',
    corpo: `${aviso}<h1 class="titulo">Gravar</h1>
${gravadorHTML(gravacoes, { revisao: Boolean(aluno.revisao) })}`,
    scripts: '<script src="/tocador.js" defer></script><script src="/aluno/gravador.js" defer></script>',
  });
}

// Cartão "Instalar o app" (app.js decide se mostra: some quando já está instalado ou o navegador não deixa).
// fechavel: na página de aulas dá para fechar e ele não volta.
export const cartaoInstalar = (fechavel = false) => `<section class="cartao instalar" data-instalar${fechavel ? ' data-fechavel' : ''} hidden aria-labelledby="instalar-${fechavel ? 'a' : 'b'}">
  <img src="/img/app-192.png" width="56" height="56" alt="">
  <div class="instalar__txt"><h2 id="instalar-${fechavel ? 'a' : 'b'}">Instale o app</h2><p>Abre direto da tela inicial, em tela cheia.</p>
    <button type="button" class="btn" data-instalar-botao hidden>Instalar</button>
    <p class="instalar__ios" data-instalar-ios hidden>No iPhone, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</p></div>
  ${fechavel ? `<button type="button" class="instalar__fechar" data-instalar-fechar aria-label="Fechar">${ico('fechar', 'ico--botao')}</button>` : ''}
</section>`;

// Cartão "Avisos no celular" (aba Eu). O comportamento é public/aluno/avisos.js; chave = VAPID pública (sem ela, nada aparece).
export const cartaoAvisos = (chave) => (chave ? `<section class="cartao" data-avisos data-chave="${esc(chave)}" aria-labelledby="avisos-titulo">
  <h2 id="avisos-titulo">Avisos no celular</h2>
  <p>Receba um aviso quando sair prova, lição de casa nova ou o comentário da sua gravação.</p>
  <p class="dica" data-avisos-estado aria-live="polite">Vendo se este aparelho recebe avisos…</p>
  <p class="dica" data-avisos-ios hidden>No iPhone (iOS 16.4 ou mais novo), os avisos só funcionam com o app na tela de início: toque em <b>Compartilhar</b>, depois em <b>Adicionar à Tela de Início</b>, abra o app por lá e volte aqui.</p>
  <div class="botoes"><button type="button" class="btn" data-avisos-ligar hidden>Ativar avisos</button><button type="button" class="btn btn--leve" data-avisos-desligar hidden>Desligar avisos</button></div>
</section>
<script src="/aluno/avisos.js" defer></script>` : '');

export function paginaConta(aluno, historico, aviso = '', { tudo = false, certificado = null, chavePush = '' } = {}) {
  const cert = certificado || requisitosCertificado(aluno, {});
  return layout({
    titulo: 'Minha conta', aluno, aba: 'conta',
    corpo: `${aviso}<h1 class="titulo">${esc(aluno.nome)}</h1>
<p class="lead">Login <b>${esc(aluno.login)}</b>, módulo de ${esc(aluno.modulo)}</p>
${cartaoCertificado(cert)}
${cartaoInstalar()}
${aluno.revisao ? '' : cartaoAvisos(chavePush)}
${historicoHTML(historico, { limite: tudo ? 0 : 40, tudo: '/aluno/conta?tudo=1#hist-titulo' })}
${transparenciaHTML}
${aluno.revisao ? '' : `<section class="cartao acesso">
  <h2>Seu acesso</h2>
  <p>Login: <b>${esc(aluno.login)}</b>, ou o número do WhatsApp da inscrição.</p>
  ${botaoGuardar(aluno)}
</section>`}
<section class="cartao">
  <h2>Trocar a senha</h2>
  <form method="post" action="/aluno/senha" class="form">
    <label>Senha atual<input name="atual" type="password" autocomplete="current-password" required></label>
    <label>Nova senha<input name="nova" type="password" autocomplete="new-password" minlength="6" required></label>
    <label>Repita a nova senha<input name="repete" type="password" autocomplete="new-password" minlength="6" required></label>
    <p class="dica">Pelo menos 6 caracteres. Se esquecer, a coordenação volta a senha para o número do WhatsApp.</p>
    <button class="btn" type="submit">Trocar a senha</button>
  </form>
</section>
<form method="post" action="/aluno/sair" class="sair"><button class="btn btn--leve" type="submit">Sair</button></form>`,
  });
}

// Liga (guarda a inscrição do aparelho para este aluno) ou desliga os avisos. Corpo: PushSubscription.toJSON().
async function inscricaoPush(req, env, url, aluno, sair) {
  if (!origemOk(req, url)) return json({ erro: 'Origem inválida.' }, 403);
  let corpo;
  try { corpo = await req.json(); } catch { return json({ erro: 'Pedido inválido.' }, 400); }
  if (sair) {
    if (ehProducao(req.url)) await env.DB.prepare('DELETE FROM push_inscricoes WHERE endpoint = ? AND aluno_id = ?').bind(String(corpo?.endpoint ?? ''), aluno.id).run();
    return json({ ok: true });
  }
  const s = validarInscricao(corpo);
  if (!s) return json({ erro: 'Inscrição inválida.' }, 400);
  if (!ehProducao(req.url)) return json({ ok: true, previa: true });
  await env.DB.prepare(`INSERT INTO push_inscricoes (aluno_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET aluno_id = excluded.aluno_id, p256dh = excluded.p256dh, auth = excluded.auth, ultimo_erro = NULL, erro_em = NULL`).bind(aluno.id, s.endpoint, s.p256dh, s.auth).run();
  return json({ ok: true });
}

// ---------- Rotas ----------

const TODOS_ITENS = new Set(NOMES_MODULOS.flatMap((m) => exerciciosDo(m).map((e) => e.id)));
const origemOk = (req, url) => req.headers.get('origin') === url.origin;

// Acha o aluno pelo login (nome.sobrenome) ou pelo nome completo digitado ("Maria Fernanda Nunes da Costa"):
// testa os mesmos candidatos que gerarLogins cria e fica com o que tem a senha certa (o primeiro, se nenhum tiver).
export function candidatosLogin(digitado) {
  const exato = semAcento(digitado).trim().replace(/\s+/g, '.').slice(0, 80);
  const p = partesNome(String(digitado ?? '').replace(/[._]/g, ' '));
  const lista = [exato];
  if (p.length >= 2) lista.push(`${p[0]}.${p.at(-1)}`, ...p.slice(1, -1).map((m) => `${p[0]}.${m}.${p.at(-1)}`));
  return [...new Set(lista.filter(Boolean))].slice(0, 8);
}
// Também aceita o número do WhatsApp como login (primeiro acesso). certos = quem tem a senha certa; achado = o primeiro encontrado.
async function acharAlunos(env, digitado, senha) {
  let achados = [];
  const fone = digitos(digitado);
  if (/^\d{10,11}$/.test(fone) && !/[a-z]/i.test(digitado)) {
    const { results } = await env.DB.prepare(SELECT_ALUNO).all();
    achados = results.filter((r) => digitos(r.whatsapp) === fone);
  } else {
    const cands = candidatosLogin(digitado);
    if (cands.length) {
      const { results } = await env.DB.prepare(`${SELECT_ALUNO} WHERE a.login IN (${cands.map(() => '?').join(', ')})`).bind(...cands).all();
      achados = cands.map((c) => results.find((r) => r.login === c)).filter(Boolean);
    }
  }
  const certos = [];
  for (const x of achados) if (!(x.bloqueado_ate && utc(x.bloqueado_ate) > new Date()) && await senhaConfere(x, senha)) certos.push(x);
  return { certos, achado: achados[0] || null };
}

async function entrar(req, env, url) {
  if (!origemOk(req, url)) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const digitado = String(form.get('login') ?? '').slice(0, 120);
  const senha = String(form.get('senha') ?? '').slice(0, 200);
  const { certos, achado } = await acharAlunos(env, digitado, senha);
  const a = certos[0] || achado;
  const prod = ehProducao(req.url);
  // Irmãos com o WhatsApp do mesmo responsável: a senha confere para mais de um aluno; pergunta quem vai entrar.
  if (certos.length > 1) return html(await paginaQuem(env, certos));
  if (a?.bloqueado_ate && utc(a.bloqueado_ate) > new Date()) return html(paginaEntrar({ erro: 'Muitas tentativas erradas. Espere 15 minutos ou fale com a coordenação.', login: digitado.trim() }), 429);
  if (!a || !(await senhaConfere(a, senha))) {
    // 5 erros seguidos bloqueiam o login por 15 minutos.
    if (a && prod) await env.DB.prepare("UPDATE alunos SET falhas = CASE WHEN falhas + 1 >= 5 THEN 0 ELSE falhas + 1 END, bloqueado_ate = CASE WHEN falhas + 1 >= 5 THEN datetime('now', '+15 minutes') ELSE bloqueado_ate END WHERE id = ?").bind(a.id).run();
    return html(paginaEntrar({ erro: 'Login ou senha não conferem.', login: digitado.trim() }), 401);
  }
  return abrirSessao(env, a, prod);
}
async function abrirSessao(env, a, prod) {
  if (prod) await env.DB.prepare("UPDATE alunos SET falhas = 0, bloqueado_ate = NULL, ultimo_acesso = datetime('now') WHERE id = ?").bind(a.id).run();
  const destino = a.acesso_criado_em === null ? '/aluno/primeiro-acesso' : '/aluno';
  return new Response(null, { status: 303, headers: { location: destino, 'set-cookie': cookieSessao(await criarSessao(env, a)) } });
}

// "Quem vai entrar?": vale 5 minutos, assinado, só com os ids que acertaram a senha.
async function assinar(env, texto) { return b64u(await crypto.subtle.sign('HMAC', await chave(env), enc.encode(texto))); }
async function paginaQuem(env, alunos) {
  const base = `${alunos.map((a) => a.id).join('-')}.${Math.floor(Date.now() / 1000) + 300}`;
  const ficha = `${base}.${await assinar(env, `quem.${base}`)}`;
  return layout({
    titulo: 'Quem vai entrar?',
    corpo: `<section class="entrar">
  <h1>Quem vai entrar?</h1>
  <p class="lead">Esse WhatsApp é de mais de um aluno.</p>
  <div class="cartao form">${alunos.map((a) => `<form method="post" action="/aluno/entrar/quem"><input type="hidden" name="ficha" value="${esc(ficha)}"><input type="hidden" name="id" value="${esc(a.id)}"><button class="btn btn--cheio" type="submit">${esc(a.nome)}</button></form>`).join('')}</div>
</section>`,
  });
}
async function entrarQuem(req, env, url) {
  if (!origemOk(req, url)) return new Response('Origem inválida.', { status: 403 });
  const f = await req.formData();
  const [ids, exp, sig] = String(f.get('ficha') ?? '').split('.');
  const id = Number(f.get('id'));
  const volta = () => Response.redirect(`${url.origin}/aluno/entrar`, 303);
  if (!sig || Number(exp) * 1000 < Date.now()) return volta();
  try {
    if (!(await crypto.subtle.verify('HMAC', await chave(env), deB64u(sig), enc.encode(`quem.${ids}.${exp}`)))) return volta();
  } catch { return volta(); }
  if (!ids.split('-').map(Number).includes(id)) return volta();
  const a = await env.DB.prepare(`${SELECT_ALUNO} WHERE a.id = ?`).bind(id).first();
  return a ? abrirSessao(env, a, ehProducao(req.url)) : volta();
}

// Primeiro acesso: confirma o login com o nome (pode trocar) e oferece guardar login e senha no próprio WhatsApp.
export function normalizarLogin(t) {
  return semAcento(t).trim().replace(/[\s_-]+/g, '.').replace(/[^a-z0-9.]/g, '').replace(/\.{2,}/g, '.').replace(/^\.|\.$/g, '').slice(0, 40);
}
export function mensagemGuardar(aluno) {
  const fone = digitos(aluno.whatsapp);
  return [
    'Meu acesso às aulas de música (Igreja Metodista em Ceilândia Norte)',
    `Área do aluno: https://${PROD_HOST}/aluno`,
    `Login: ${aluno.login} (ou este número de WhatsApp: ${fone})`,
    aluno.senha_hash ? 'Senha: a que eu criei na aba Eu' : `Senha: este número de WhatsApp, só os números com DDD: ${fone}`,
  ].join('\n');
}
export const botaoGuardar = (aluno, rotulo = 'Guardar login e senha no meu WhatsApp') => `<a class="btn btn--wa-guardar" href="${esc(wa(aluno.whatsapp, mensagemGuardar(aluno)))}" target="_blank" rel="noopener">${rotulo}</a>`;
function paginaPrimeiroAcesso(aluno, { erro = '', login = aluno.login, pronto = false } = {}) {
  if (pronto) {
    return layout({
      titulo: 'Tudo pronto', aluno, semAbas: true,
      corpo: `<section class="entrar">
  <h1>Tudo pronto, ${esc(PRIMEIRO(aluno.nome))}!</h1>
  <div class="cartao form">
    <p>Seu login agora é <b>${esc(aluno.login)}</b>. O número do WhatsApp também continua valendo como login.</p>
    <p>Senha: ${aluno.senha_hash ? 'a que você criou' : 'o número do WhatsApp, só os números com DDD'}.</p>
    <p class="dica">Toque no botão para mandar login e senha para o seu próprio WhatsApp e não esquecer.</p>
    ${botaoGuardar(aluno)}
    <a class="btn btn--cheio" href="/aluno">Ir para as aulas</a>
  </div>
</section>`,
    });
  }
  return layout({
    titulo: 'Crie seu acesso', aluno, semAbas: true,
    corpo: `<section class="entrar">
  <h1>Crie seu acesso</h1>
  <p class="lead">Olá, ${esc(PRIMEIRO(aluno.nome))}! Escolha o login com o seu nome. É com ele (ou com o seu WhatsApp) que você vai entrar.</p>
  <form method="post" action="/aluno/primeiro-acesso" class="cartao form">
    ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
    <label>Seu login<input name="login" value="${esc(login)}" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="40"></label>
    <p class="dica">Sugerimos o primeiro e o último nome, com ponto no meio e sem acento. Pode trocar: de 3 a 40 caracteres, começando com letra, só com letras sem acento, números e pontos (ex.: maria.costa, mari.costa2). Acento e espaço viram letra simples e ponto.</p>
    <p class="dica">A senha continua sendo o número do WhatsApp. Dá para trocar depois, na aba Eu.</p>
    <button class="btn btn--cheio" type="submit">Salvar meu login</button>
  </form>
</section>`,
  });
}
async function primeiroAcesso(req, env, url, aluno) {
  if (req.method !== 'POST') return html(paginaPrimeiroAcesso(aluno));
  if (!origemOk(req, url)) return new Response('Origem inválida.', { status: 403 });
  const pedido = normalizarLogin((await req.formData()).get('login'));
  if (!/^[a-z]/.test(pedido)) return html(paginaPrimeiroAcesso(aluno, { erro: 'O login precisa começar com uma letra.', login: pedido }), 400);
  if (pedido.length < 3) return html(paginaPrimeiroAcesso(aluno, { erro: 'Use pelo menos 3 caracteres.', login: pedido }), 400);
  if (pedido !== aluno.login) {
    const ocupado = await env.DB.prepare('SELECT id FROM alunos WHERE login = ? AND id <> ?').bind(pedido, aluno.id).first();
    if (ocupado) {
      const p = partesNome(aluno.nome);
      const ideias = [...new Set([p.length > 2 ? `${p[0]}.${p[1]}.${p.at(-1)}` : '', `${pedido}${String(aluno.id).slice(-2)}`].filter((x) => x && x !== pedido))];
      return html(paginaPrimeiroAcesso(aluno, { erro: `Já tem um aluno com o login ${pedido}. Tente ${ideias.join(' ou ')}.`, login: pedido }), 409);
    }
  }
  if (ehProducao(req.url)) await env.DB.prepare("UPDATE alunos SET login = ?, acesso_criado_em = datetime('now') WHERE id = ?").bind(pedido, aluno.id).run();
  return html(paginaPrimeiroAcesso({ ...aluno, login: pedido }, { pronto: true }));
}

async function progresso(req, env, url, aluno) {
  if (!origemOk(req, url)) return new Response('Origem inválida.', { status: 403 });
  const quer = (req.headers.get('accept') || '').includes('application/json');
  const form = await req.formData();
  const item = String(form.get('item') ?? '');
  const feito = form.get('feito') === '1';
  const responde = (obj, status = 200) => (quer ? json(obj, status) : volta(`${url.origin}/aluno`, obj.aviso || obj.erro || ''));
  if (!TODOS_ITENS.has(item)) return responde({ ok: false, erro: 'Exercício inválido.' }, 400);
  if (!ehProducao(req.url)) return responde({ ok: true, feito, aviso: 'Prévia: nada foi salvo.' });
  await env.DB.prepare(feito ? 'INSERT OR IGNORE INTO progresso (aluno_id, item) VALUES (?, ?)' : 'DELETE FROM progresso WHERE aluno_id = ? AND item = ?').bind(aluno.id, item).run();
  return responde({ ok: true, feito });
}

// Corrige a prova no servidor e guarda a tentativa.
export function corrigir(prova, form) {
  const respostas = prova.perguntas.map((_, i) => {
    const v = form.get(`q${i}`);
    return v === null || v === '' ? null : Number(v);
  });
  const acertos = respostas.filter((r, i) => r === prova.perguntas[i].certa).length;
  return { respostas, acertos };
}

async function senha(req, env, url, aluno) {
  if (!origemOk(req, url)) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const [atual, nova, repete] = ['atual', 'nova', 'repete'].map((k) => String(form.get(k) ?? '').slice(0, 200));
  const erro = (m) => volta(`${url.origin}/aluno/conta`, m);
  if (!(await senhaConfere(aluno, atual))) return erro('A senha atual não confere.');
  if (nova.length < 6) return erro('A nova senha precisa ter pelo menos 6 caracteres.');
  if (nova !== repete) return erro('As duas senhas novas não são iguais.');
  if (!ehProducao(req.url)) return erro('Prévia: a senha não foi trocada.');
  const row = await env.DB.prepare('UPDATE alunos SET senha_hash = ?, senha_versao = senha_versao + 1 WHERE id = ? RETURNING id, senha_versao').bind(await hashSenha(nova), aluno.id).first();
  return new Response(null, { status: 303, headers: { location: `/aluno/conta?aviso=${encodeURIComponent('Senha trocada.')}`, 'set-cookie': cookieSessao(await criarSessao(env, row)) } });
}

// Guarda que o aluno abriu uma aula de sábado (resumo ou completo). Conta as vezes e a primeira e a última.
const ENCONTROS = new Set(NOMES_MODULOS.flatMap((m) => encontrosDo(m).map((e) => e.id)));
async function salvarVista(req, env, url, aluno) {
  if (!origemOk(req, url)) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const encontro = String(form.get('encontro') ?? ''), versao = String(form.get('versao') ?? '');
  if (!ENCONTROS.has(encontro) || !['resumo', 'completo'].includes(versao)) return json({ ok: false, erro: 'Pedido inválido.' }, 400);
  if (!ehProducao(req.url)) return json({ ok: true, aviso: 'Prévia: nada foi guardado.' });
  await env.DB.prepare(`INSERT INTO aulas_vistas (aluno_id, encontro, versao) VALUES (?, ?, ?)
    ON CONFLICT (aluno_id, encontro, versao) DO UPDATE SET vezes = vezes + 1, ultima_em = datetime('now')`).bind(aluno.id, encontro, versao).run();
  return json({ ok: true });
}

export async function rotasAluno(req, env, url) {
  const p = url.pathname.replace(/\/+$/, '') || '/';
  if (p === '/aluno/entrar/quem' && req.method === 'POST') return entrarQuem(req, env, url);
  if (p === '/aluno/entrar') {
    if (req.method === 'POST') return entrar(req, env, url);
    if (await alunoDaSessao(req, env)) return Response.redirect(`${url.origin}/aluno`, 303);
    return html(paginaEntrar());
  }
  if (p === '/aluno/sair' && req.method === 'POST') {
    return new Response(null, { status: 303, headers: { location: '/aluno/entrar', 'set-cookie': cookieSessao('', 0) } });
  }
  const aluno = await alunoDaSessao(req, env);
  if (!aluno) return Response.redirect(`${url.origin}/aluno/entrar`, 303);
  const aviso = avisoDe(url);
  // Última visita (para a coordenação ver quem sumiu): no máximo uma escrita a cada 6 horas.
  if (ehProducao(req.url) && req.method === 'GET' && (!aluno.ultimo_acesso || Date.now() - utc(aluno.ultimo_acesso) > 6 * 3600e3)) {
    await env.DB.prepare("UPDATE alunos SET ultimo_acesso = datetime('now') WHERE id = ?").bind(aluno.id).run();
  }

  if (p === '/aluno/primeiro-acesso') return primeiroAcesso(req, env, url, aluno);
  // Quem ainda não confirmou o login com nome vai para o primeiro acesso (só em produção; a prévia lê o mesmo banco).
  if (aluno.acesso_criado_em === null && req.method === 'GET' && ehProducao(req.url)) return Response.redirect(`${url.origin}/aluno/primeiro-acesso`, 303);
  if (p === '/aluno/progresso' && req.method === 'POST') return progresso(req, env, url, aluno);
  if (p === '/aluno/senha' && req.method === 'POST') return senha(req, env, url, aluno);
  if ((p === '/aluno/push' || p === '/aluno/push/sair') && req.method === 'POST') return inscricaoPush(req, env, url, aluno, p.endsWith('/sair'));
  if (p === '/aluno') {
    const { results } = await env.DB.prepare('SELECT item FROM progresso WHERE aluno_id = ?').bind(aluno.id).all();
    const { results: pres } = await env.DB.prepare('SELECT data, status FROM presencas WHERE aluno_id = ?').bind(aluno.id).all();
    const { results: dias } = await env.DB.prepare('SELECT data, tipo, motivo, link FROM dias_aula WHERE data >= ?').bind(hojeBR()).all();
    const novos = await comentariosNovos(env, aluno.id);
    const recado = novos ? `<a class="aviso aviso--link" href="/aluno/gravar">${novos === 1 ? 'O Prof Júnior comentou a sua gravação.' : `O Prof Júnior comentou ${novos} gravações suas.`} Toque para ouvir.</a>` : '';
    // Lição de casa da turma: cada item fica marcado sozinho com o que o aluno já fez.
    const licao = licaoAtual(await carregarLicoes(env), aluno);
    const [hist, extra] = await Promise.all([licao ? carregarHistorico(env, aluno.id) : {}, carregarDoAluno(env, aluno.id)]);
    const prog = licao ? progressoLicao(licao, { ...hist, ...extra }) : null;
    const topo = aviso + recado + (licao ? licaoHTML(licao, prog) : '');
    return html(paginaAulas(aluno, new Set(results.map((r) => r.item)), topo, Object.fromEntries(pres.map((x) => [x.data, x.status])), Object.fromEntries(dias.map((d) => [d.data, d]))));
  }
  if (p === '/aluno/provas') {
    const { results } = await env.DB.prepare('SELECT prova, acertos, total FROM provas WHERE aluno_id = ?').bind(aluno.id).all();
    return html(paginaProvas(aluno, results, aviso, { liberadas: await provasDoAluno(env, aluno) }));
  }
  const pr = p.match(/^\/aluno\/prova\/([a-z0-9-]+)$/);
  if (pr) {
    const prova = provaDo(aluno.modulo, pr[1]);
    if (prova && !(await provasDoAluno(env, aluno)).has(prova.id)) return volta(`${url.origin}/aluno/provas`, 'Essa prova ainda não foi liberada.');
    if (!prova) return Response.redirect(`${url.origin}/aluno/provas`, 303);
    if (req.method !== 'POST') return html(paginaProva(aluno, prova));
    if (!origemOk(req, url)) return new Response('Origem inválida.', { status: 403 });
    const r = corrigir(prova, await req.formData());
    if (ehProducao(req.url)) {
      await env.DB.prepare('INSERT INTO provas (aluno_id, prova, acertos, total, respostas) VALUES (?, ?, ?, ?, ?)').bind(aluno.id, prova.id, r.acertos, prova.perguntas.length, JSON.stringify(r.respostas)).run();
    } else r.aviso = 'Prévia: a nota não foi guardada.';
    return html(paginaProva(aluno, prova, r));
  }
  if (p === '/aluno/gravar') {
    const gravacoes = await gravacoesDoAluno(env, aluno.id);
    const r = html(paginaGravar(aluno, { gravacoes, aviso }));
    if (ehProducao(req.url) && gravacoes?.some((g) => g.comentario && !g.comentario_visto)) await marcarVistos(env, aluno.id);
    return r;
  }
  if (p.startsWith('/aluno/gravacoes')) {
    const r = await rotasGravacoesAluno(req, env, url, aluno);
    if (r) return r;
  }
  if (p === '/aluno/aula/vista' && req.method === 'POST') return salvarVista(req, env, url, aluno);
  if (p === '/aluno/uso' && req.method === 'POST') return salvarUso(req, env, url, aluno);
  if (p === '/aluno/feedback' && req.method === 'POST') return salvarFeedback(req, env, url, aluno);
  if (p === '/aluno/conta') {
    const dados = await carregarHistorico(env, aluno.id);
    return html(paginaConta(aluno, montarHistorico(aluno, dados), aviso, { tudo: url.searchParams.get('tudo') === '1', certificado: requisitosCertificado(aluno, dados), chavePush: chavePublica(env) }));
  }
  if (p === '/aluno/certificado') {
    const r = requisitosCertificado(aluno, await carregarHistorico(env, aluno.id));
    if (!r.completo) return Response.redirect(`${url.origin}/aluno/conta?aviso=${encodeURIComponent('O certificado sai quando o módulo estiver completo.')}#certificado`, 303);
    return html(paginaCertificado(aluno, r));
  }
  return Response.redirect(`${url.origin}/aluno`, 303);
}

