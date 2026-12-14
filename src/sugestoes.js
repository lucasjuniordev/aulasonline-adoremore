// Sugestões de correção no conteúdo, feitas no modo revisão (coordenação em /admin/conteudo, professor em /prof/conteudo).
// A coordenação vê todas em /admin/sugestoes e marca como feita; o professor vê as dele em /prof/sugestoes.
import { ehProducao, esc, json, quando, dataBR } from './comum.js';
import { NOMES_MODULOS } from './conteudo.js';
import { pagina } from './admin-alunos.js';

const html = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

// POST da caixa "Sugerir correção". modulosPermitidos: o professor só sugere nos módulos que ele vê.
export async function salvarSugestao(req, env, url, { autor, professorId = null, modulosPermitidos = NOMES_MODULOS }) {
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const t = (k, max) => String(form.get(k) ?? '').trim().slice(0, max);
  const d = { modulo: t('modulo', 40), onde: t('onde', 300), trecho: t('trecho', 600), texto: t('texto', 1500) };
  if (!modulosPermitidos.includes(d.modulo) || !d.onde) return json({ ok: false, erro: 'Pedido inválido.' }, 400);
  if (!d.texto) return json({ ok: false, erro: 'Escreva a sugestão.' }, 400);
  if (!ehProducao(req.url)) return json({ ok: true, aviso: 'Prévia: a sugestão não foi guardada.' });
  await env.DB.prepare('INSERT INTO sugestoes (autor, professor_id, modulo, onde, trecho, texto) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(autor, professorId, d.modulo, d.onde, d.trecho || null, d.texto).run();
  return json({ ok: true, aviso: 'Sugestão enviada. Obrigado!' });
}

const cartao = (s, { acoes = true, agora = new Date() } = {}) => `<article class="card sugestao${s.status === 'feita' ? ' sugestao--feita' : ''}">
  <div class="sugestao__topo"><span class="tag">${esc(s.modulo)}</span>${s.status === 'feita' ? '<span class="selo">Feita</span>' : '<span class="selo selo--aberta">Aberta</span>'}</div>
  <p class="sugestao__onde">${esc(s.onde.replace(new RegExp(`^${s.modulo} › `), ''))}</p>
  ${s.trecho ? `<blockquote class="sugestao__trecho">${esc(s.trecho)}</blockquote>` : ''}
  <p class="sugestao__texto">${esc(s.texto)}</p>
  <p class="meta">${esc(s.autor)}, <time title="${esc(dataBR(s.criada_em))}">${esc(quando(s.criada_em, agora))}</time>${s.feita_em ? `, feita ${esc(quando(s.feita_em, agora))}` : ''}</p>
  ${acoes ? `<div class="acoes">
    <form method="post" action="/admin/sugestoes/acao"><input type="hidden" name="id" value="${esc(s.id)}"><input type="hidden" name="acao" value="${s.status === 'feita' ? 'reabrir' : 'feita'}"><button class="btn${s.status === 'feita' ? ' btn--leve' : ''}" type="submit">${s.status === 'feita' ? 'Reabrir' : 'Marcar como feita'}</button></form>
    <form method="post" action="/admin/sugestoes/acao" data-pergunta="Excluir esta sugestão?"><input type="hidden" name="id" value="${esc(s.id)}"><input type="hidden" name="acao" value="excluir"><button class="link-btn" type="submit">Excluir</button></form>
  </div>` : ''}
</article>`;

export function paginaSugestoes(lista, { url } = {}) {
  const aviso = (url?.searchParams.get('aviso') || '').slice(0, 140);
  const filtro = url?.searchParams.get('ver') === 'feitas' ? 'feita' : 'aberta';
  const abertas = lista.filter((s) => s.status === 'aberta'), feitas = lista.filter((s) => s.status === 'feita');
  const mostrar = filtro === 'feita' ? feitas : abertas;
  return pagina('Sugestões', 'sugestoes', `<header><div><h1>Sugestões</h1><p>Correções propostas no modo revisão (Conteúdo), por você e pelos professores.</p></div></header>
${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}
<div class="chips"><a class="chip" href="/admin/sugestoes"${filtro === 'aberta' ? ' aria-current="date"' : ''}><b class="num">${abertas.length}</b> abertas</a><a class="chip" href="/admin/sugestoes?ver=feitas"${filtro === 'feita' ? ' aria-current="date"' : ''}><b class="num">${feitas.length}</b> feitas</a></div>
<div class="lista">${mostrar.map((s) => cartao(s)).join('') || `<p class="vazio">${filtro === 'feita' ? 'Nenhuma sugestão feita ainda.' : 'Nenhuma sugestão aberta. Para sugerir, abra Conteúdo e toque em “Sugerir”.'}</p>`}</div>`,
  `<script>document.querySelectorAll('form[data-pergunta]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));</script>`);
}

// As sugestões do professor (só leitura), com a navegação dele.
export function paginaMinhas(lista, nav) {
  return pagina('Minhas sugestões', 'conteudo', `<header><div><h1>Minhas sugestões</h1><p>O que você propôs no Conteúdo. A coordenação marca como feita quando corrige.</p></div></header>
<p><a class="btn btn--leve" href="/prof/conteudo">Voltar ao conteúdo</a></p>
<div class="lista" style="margin-top:var(--space-md)">${lista.map((s) => cartao(s, { acoes: false })).join('') || '<p class="vazio">Você ainda não fez nenhuma sugestão.</p>'}</div>`, '', nav);
}

export async function rotasAdminSugestoes(req, env, url, email) {
  const p = url.pathname;
  const post = req.method === 'POST';
  if (p === '/admin/sugestoes/nova' && post) return salvarSugestao(req, env, url, { autor: `Coordenação (${email})` });
  if (p === '/admin/sugestoes' && !post) {
    const { results } = await env.DB.prepare('SELECT * FROM sugestoes ORDER BY id DESC').all();
    return html(paginaSugestoes(results, { url }));
  }
  if (p === '/admin/sugestoes/acao' && post) {
    if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
    const form = await req.formData();
    const id = Number(form.get('id')), acao = String(form.get('acao'));
    const volta = (m) => Response.redirect(`${url.origin}/admin/sugestoes?aviso=${encodeURIComponent(m)}`, 303);
    const sql = { feita: "UPDATE sugestoes SET status = 'feita', feita_em = datetime('now') WHERE id = ? RETURNING id", reabrir: "UPDATE sugestoes SET status = 'aberta', feita_em = NULL WHERE id = ? RETURNING id", excluir: 'DELETE FROM sugestoes WHERE id = ? RETURNING id' }[acao];
    if (!Number.isInteger(id) || id < 1 || !sql) return volta('Pedido inválido.');
    if (!ehProducao(req.url)) return volta('Prévia: nada foi salvo.');
    const row = await env.DB.prepare(sql).bind(id).first();
    return volta(!row ? 'Essa sugestão não existe mais.' : { feita: 'Marcada como feita.', reabrir: 'Sugestão reaberta.', excluir: 'Sugestão excluída.' }[acao]);
  }
  return null;
}
