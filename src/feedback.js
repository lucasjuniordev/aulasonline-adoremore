// Botão Feedback da área do aluno (public/aluno/feedback.js): o aluno manda um problema, sugestão, elogio ou outro,
// com a página, a tela, o aparelho e o navegador se ele deixar. A coordenação lê em /admin/feedback.
import { ehProducao, esc, json, quando, dataBR } from './comum.js';
import { pagina } from './admin-alunos.js';

export const TIPOS = { problema: 'Problema', sugestao: 'Sugestão', elogio: 'Elogio', outro: 'Outro' };
const APARELHOS = ['celular', 'tablet', 'computador'];
const STATUS = { novo: 'Novos', lido: 'Lidos', resolvido: 'Resolvidos' };

// O que veio do formulário, já limpo. null = pedido inválido.
export function validarFeedback(dados) {
  const t = (k, max) => String(dados[k] ?? '').trim().slice(0, max);
  const d = { tipo: t('tipo', 20), texto: t('texto', 2000), pagina: t('pagina', 200), tela: t('tela', 40), aparelho: t('aparelho', 20), navegador: t('navegador', 400) };
  if (!TIPOS[d.tipo] || !d.texto) return null;
  if (d.aparelho && !APARELHOS.includes(d.aparelho)) d.aparelho = '';
  if (d.pagina && !d.pagina.startsWith('/')) d.pagina = '';
  return d;
}

export async function salvarFeedback(req, env, url, aluno) {
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const d = validarFeedback(Object.fromEntries(await req.formData()));
  if (!d) return json({ ok: false, erro: 'Escolha o tipo e escreva a mensagem.' }, 400);
  if (!ehProducao(req.url)) return json({ ok: true, aviso: 'Prévia: a mensagem não foi guardada.' });
  await env.DB.prepare('INSERT INTO feedback (aluno_id, autor, modulo, tipo, texto, pagina, tela, aparelho, navegador) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(aluno.id, aluno.nome, aluno.modulo, d.tipo, d.texto, d.pagina || null, d.tela || null, d.aparelho || null, d.navegador || null).run();
  return json({ ok: true, aviso: 'Mensagem enviada. Obrigado!' });
}

const botao = (f, acao, nome, leve) => `<form method="post" action="/admin/feedback/acao"><input type="hidden" name="id" value="${esc(f.id)}"><input type="hidden" name="acao" value="${acao}"><button class="btn${leve ? ' btn--leve' : ''}" type="submit">${nome}</button></form>`;
const cartao = (f, agora) => {
  const dados = [f.pagina && `Página: ${esc(f.pagina)}`, f.aparelho && esc(f.aparelho[0].toUpperCase() + f.aparelho.slice(1)), f.tela && `Tela ${esc(f.tela)}`, f.navegador && `<span class="feedback__nav" title="${esc(f.navegador)}">${esc(f.navegador)}</span>`].filter(Boolean);
  return `<article class="card sugestao${f.status === 'resolvido' ? ' sugestao--feita' : ''}">
  <div class="sugestao__topo"><span><span class="tag${f.tipo === 'problema' ? ' tag--nova' : ''}">${esc(TIPOS[f.tipo] || f.tipo)}</span> <b>${esc(f.autor)}</b>${f.modulo ? ` <span class="meta">${esc(f.modulo)}</span>` : ''}</span><time class="meta" title="${esc(dataBR(f.criado_em))}">${esc(quando(f.criado_em, agora))}</time></div>
  <p class="sugestao__texto">${esc(f.texto)}</p>
  ${dados.length ? `<p class="meta feedback__dados">${dados.join(' · ')}</p>` : ''}
  <div class="acoes">${f.status === 'novo' ? botao(f, 'lido', 'Lido', true) : ''}${f.status === 'resolvido' ? botao(f, 'reabrir', 'Reabrir', true) : botao(f, 'resolvido', 'Resolvido')}</div>
</article>`;
};

export function paginaFeedback(lista, { url, agora = new Date() } = {}) {
  const aviso = (url?.searchParams.get('aviso') || '').slice(0, 140);
  const ver = STATUS[url?.searchParams.get('ver')] ? url.searchParams.get('ver') : url?.searchParams.get('ver') === 'todos' ? 'todos' : 'novo';
  const conta = (s) => lista.filter((f) => f.status === s).length;
  const mostrar = ver === 'todos' ? lista : lista.filter((f) => f.status === ver);
  const chip = (v, nome, n) => `<a class="chip" href="/admin/feedback${v === 'novo' ? '' : `?ver=${v}`}"${ver === v ? ' aria-current="date"' : ''}>${nome}${n == null ? '' : ` <b class="num">${n}</b>`}</a>`;
  return pagina('Feedback', 'feedback', `<header><div><h1>Feedback</h1><p>O que os alunos mandam pelo botão Feedback, no topo da área do aluno. ${lista.length} ${lista.length === 1 ? 'mensagem' : 'mensagens'} no total.</p></div></header>
${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}
<div class="chips">${Object.entries(STATUS).map(([v, nome]) => chip(v, nome, conta(v))).join('')}${chip('todos', 'Todos')}</div>
<div class="lista">${mostrar.map((f) => cartao(f, agora)).join('') || `<p class="vazio">${ver === 'novo' ? 'Nenhuma mensagem nova.' : 'Nada aqui.'}</p>`}</div>`);
}

export async function rotasAdminFeedback(req, env, url) {
  const p = url.pathname;
  if (p === '/admin/feedback' && req.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM feedback ORDER BY id DESC').all();
    return new Response(paginaFeedback(results, { url }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  }
  if (p === '/admin/feedback/acao' && req.method === 'POST') {
    if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
    const form = await req.formData();
    const id = Number(form.get('id')), acao = String(form.get('acao'));
    const novo = { lido: 'lido', resolvido: 'resolvido', reabrir: 'lido' }[acao];
    const volta = (m) => Response.redirect(`${url.origin}/admin/feedback?aviso=${encodeURIComponent(m)}`, 303);
    if (!Number.isInteger(id) || id < 1 || !novo) return volta('Pedido inválido.');
    if (!ehProducao(req.url)) return volta('Prévia: nada foi salvo.');
    const row = await env.DB.prepare('UPDATE feedback SET status = ? WHERE id = ? RETURNING id').bind(novo, id).first();
    return volta(!row ? 'Essa mensagem não existe mais.' : { lido: 'Marcada como lida.', resolvido: 'Marcada como resolvida.', reabrir: 'Reaberta.' }[acao]);
  }
  return null;
}
