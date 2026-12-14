// Interesse na turma presencial de fevereiro, em outras aulas (voz, som, projeção) e nas turmas online de 2027.
// O formulário fica na página principal (#outras-aulas) e grava por POST /api/interesse.
// A coordenação vê em /admin/interesses, filtra por área e chama no WhatsApp.
import { ehProducao, esc, json, quando, dataBR, wa, foneBR, PRIMEIRO, nomeBonito } from './comum.js';
import { pagina } from './admin-alunos.js';

export const AREAS = ['Fevereiro', 'Voz', 'Som', 'Projeção', 'Turma online'];
const NOMES_AREA = { Fevereiro: 'Turma presencial de fevereiro', Voz: 'Voz (canto)', Som: 'Som (mesa de som)', Projeção: 'Projeção (telão e letras)', 'Turma online': 'Turma online em 2027' };
export const INSTRUMENTOS_FEVEREIRO = ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Bateria', 'Ainda não sei'];
export const INSTRUMENTOS_ONLINE = ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Bateria', 'Voz', 'Ainda não sei'];

const html = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

// Valida o formulário público. Devolve { erro } ou { dados }.
export function validarInteresse(form) {
  const t = (k, max = 200) => String(form.get(k) ?? '').trim().slice(0, max);
  const nome = nomeBonito(t('nome')), whatsapp = t('whatsapp'), obs = t('obs', 600), responsavel = nomeBonito(t('responsavel'));
  const idade = Number(t('idade'));
  const areas = [...new Set(form.getAll('area').map(String))];
  if (!nome) return { erro: 'Informe o nome.' };
  if (!Number.isInteger(idade) || idade < 5 || idade > 100) return { erro: 'Informe uma idade entre 5 e 100.' };
  if (idade < 18 && !responsavel) return { erro: 'Menores de 18 anos precisam do nome do responsável.' };
  const fone = whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (fone.length < 10 || fone.length > 11) return { erro: 'Informe o WhatsApp com DDD, como (61) 99999-0000.' };
  if (!areas.length || areas.some((a) => !AREAS.includes(a))) return { erro: 'Marque pelo menos uma opção.' };
  let instrumento = null;
  if (areas.includes('Turma online')) {
    instrumento = t('instrumento_online');
    if (!INSTRUMENTOS_ONLINE.includes(instrumento)) return { erro: 'Diga o que você quer aprender na turma online.' };
  }
  let fevereiro = null;
  if (areas.includes('Fevereiro')) {
    fevereiro = t('instrumento_fevereiro');
    if (!INSTRUMENTOS_FEVEREIRO.includes(fevereiro)) return { erro: 'Diga qual instrumento você quer na turma de fevereiro.' };
  }
  if (t('autorizo') !== 'Sim') return { erro: 'É preciso autorizar o uso dos dados.' };
  return { dados: { nome, idade, responsavel: idade < 18 ? responsavel : null, whatsapp, areas: AREAS.filter((a) => areas.includes(a)).join(','), instrumento_online: instrumento, instrumento_fevereiro: fevereiro, obs: obs || null } };
}

export async function salvarInteresse(req, env) {
  if (Number(req.headers.get('content-length') || 0) > 10000) return json({ ok: false, erro: 'Formulário grande demais.' }, 413);
  const form = await req.formData();
  if (form.get('site')) return json({ ok: true }); // robô
  const { erro, dados } = validarInteresse(form);
  if (erro) return json({ ok: false, erro }, 400);
  if (!ehProducao(req.url)) return json({ ok: true, previa: true });
  try {
    await env.DB.prepare('INSERT INTO interesses (nome, idade, responsavel, whatsapp, areas, instrumento_online, instrumento_fevereiro, obs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(dados.nome, dados.idade, dados.responsavel, dados.whatsapp, dados.areas, dados.instrumento_online, dados.instrumento_fevereiro, dados.obs).run();
  } catch {
    // Antes da migração 0016: o responsável vai junto da observação.
    const comResp = [dados.responsavel ? `Responsável: ${dados.responsavel}` : '', dados.obs || ''].filter(Boolean).join('. ') || null;
    dados.obs = comResp;
    try {
      await env.DB.prepare('INSERT INTO interesses (nome, idade, whatsapp, areas, instrumento_online, instrumento_fevereiro, obs) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(dados.nome, dados.idade, dados.whatsapp, dados.areas, dados.instrumento_online, dados.instrumento_fevereiro, comResp).run();
      return json({ ok: true });
    } catch { /* segue para o formato antigo, antes da 0012 */ }
    // Antes da migração 0012: o instrumento de fevereiro vai junto da observação.
    const obs = [dados.instrumento_fevereiro ? `Fevereiro: ${dados.instrumento_fevereiro}` : '', dados.obs || ''].filter(Boolean).join('. ') || null;
    await env.DB.prepare('INSERT INTO interesses (nome, idade, whatsapp, areas, instrumento_online, obs) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(dados.nome, dados.idade, dados.whatsapp, dados.areas, dados.instrumento_online, obs).run();
  }
  return json({ ok: true });
}

// ---------- Painel ----------
const listaDe = (s) => String(s || '').split(',').filter(Boolean);
const juntar = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0] || '');
const DO_QUE = { Fevereiro: 'turma presencial de fevereiro', Voz: 'aulas de voz', Som: 'aulas de som', Projeção: 'aulas de projeção', 'Turma online': 'turma online em 2027' };

export function mensagemInteresse(i) {
  const oque = juntar(listaDe(i.areas).map((a) => (a === 'Turma online' && i.instrumento_online && i.instrumento_online !== 'Ainda não sei' ? `turma online de ${i.instrumento_online.toLowerCase()} em 2027`
    : a === 'Fevereiro' && i.instrumento_fevereiro && i.instrumento_fevereiro !== 'Ainda não sei' ? `turma presencial de ${i.instrumento_fevereiro.toLowerCase()} em fevereiro` : DO_QUE[a])));
  if (i.responsavel) return `Olá, ${PRIMEIRO(i.responsavel)}! Aqui é da coordenação das aulas de música da Igreja Metodista em Ceilândia Norte. Vocês deixaram no nosso site o interesse de ${PRIMEIRO(i.nome)} em ${oque}.`;
  return `Olá, ${PRIMEIRO(i.nome)}! Aqui é da coordenação das aulas de música da Igreja Metodista em Ceilândia Norte. Você deixou seu interesse em ${oque} no nosso site.`;
}

const cartao = (i, agora) => `<article class="card interesse${i.contatado_em ? ' interesse--feito' : ''}">
  <div class="sugestao__topo"><b>${esc(i.nome)}</b>${i.contatado_em ? '<span class="selo">Chamado</span>' : '<span class="selo selo--aberta">Novo</span>'}</div>
  <p class="meta"><span class="num">${esc(i.idade)} anos</span>${i.responsavel ? `, responsável: ${esc(i.responsavel)}` : ''}, ${esc(foneBR(i.whatsapp))}</p>
  <p class="interesse__areas">${listaDe(i.areas).map((a) => `<span class="tag">${esc(NOMES_AREA[a] || a)}${a === 'Turma online' && i.instrumento_online ? `: ${esc(i.instrumento_online)}` : ''}${a === 'Fevereiro' && i.instrumento_fevereiro ? `: ${esc(i.instrumento_fevereiro)}` : ''}</span>`).join(' ')}</p>
  ${i.obs ? `<p class="sugestao__texto">${esc(i.obs)}</p>` : ''}
  <p class="meta"><time title="${esc(dataBR(i.criado_em))}">${esc(quando(i.criado_em, agora))}</time>${i.contatado_em ? `, chamado ${esc(quando(i.contatado_em, agora))}` : ''}</p>
  <div class="acoes">
    <a class="btn btn--wa" href="${esc(wa(i.whatsapp, mensagemInteresse(i)))}" target="_blank" rel="noopener">Chamar no WhatsApp</a>
    <form method="post" action="/admin/interesses/acao"><input type="hidden" name="id" value="${esc(i.id)}"><input type="hidden" name="acao" value="${i.contatado_em ? 'novo' : 'chamado'}"><button class="btn btn--leve" type="submit">${i.contatado_em ? 'Voltar para novo' : 'Marcar como chamado'}</button></form>
    <form method="post" action="/admin/interesses/acao" data-pergunta="Excluir este interesse?"><input type="hidden" name="id" value="${esc(i.id)}"><input type="hidden" name="acao" value="excluir"><button class="link-btn" type="submit">Excluir</button></form>
  </div>
</article>`;

export function paginaInteresses(lista, { url, agora = new Date() } = {}) {
  const aviso = (url?.searchParams.get('aviso') || '').slice(0, 140);
  const area = AREAS.includes(url?.searchParams.get('area')) ? url.searchParams.get('area') : '';
  const conta = (a) => lista.filter((i) => listaDe(i.areas).includes(a)).length;
  const mostrar = area ? lista.filter((i) => listaDe(i.areas).includes(area)) : lista;
  const chip = (a, rotulo, n) => `<a class="chip" href="/admin/interesses${a ? `?area=${encodeURIComponent(a)}` : ''}"${a === area ? ' aria-current="date"' : ''}><b class="num">${n}</b> ${esc(rotulo)}</a>`;
  return pagina('Interesses', 'interesses', `<header><div><h1>Interesses</h1><p>Quem quer a turma presencial de fevereiro, aulas de voz, som ou projeção, ou a turma online de 2027. Vem do formulário da página Outras aulas.</p></div></header>
${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}
<div class="chips">${chip('', 'todos', lista.length)}${AREAS.map((a) => chip(a, NOMES_AREA[a], conta(a))).join('')}</div>
<div class="lista">${mostrar.map((i) => cartao(i, agora)).join('') || '<p class="vazio">Ninguém deixou interesse ainda. O formulário fica na página <a href="/outras-aulas">Outras aulas</a> do site.</p>'}</div>`,
  `<style>.interesse { display: grid; gap: var(--space-xs); } .interesse__areas { display: flex; flex-wrap: wrap; gap: var(--space-2xs); } .interesse--feito { opacity: .75; }</style>
<script>document.querySelectorAll('form[data-pergunta]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));</script>`);
}

export async function rotasAdminInteresses(req, env, url) {
  const p = url.pathname;
  const post = req.method === 'POST';
  if (p === '/admin/interesses' && !post) {
    const { results } = await env.DB.prepare('SELECT * FROM interesses ORDER BY contatado_em IS NOT NULL, id DESC').all();
    return html(paginaInteresses(results, { url }));
  }
  if (p === '/admin/interesses/acao' && post) {
    if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
    const form = await req.formData();
    const id = Number(form.get('id')), acao = String(form.get('acao'));
    const volta = (m) => Response.redirect(`${url.origin}/admin/interesses?aviso=${encodeURIComponent(m)}`, 303);
    const sql = { chamado: "UPDATE interesses SET contatado_em = datetime('now') WHERE id = ? RETURNING nome", novo: 'UPDATE interesses SET contatado_em = NULL WHERE id = ? RETURNING nome', excluir: 'DELETE FROM interesses WHERE id = ? RETURNING nome' }[acao];
    if (!Number.isInteger(id) || id < 1 || !sql) return volta('Pedido inválido.');
    if (!ehProducao(req.url)) return volta('Prévia: nada foi salvo.');
    const row = await env.DB.prepare(sql).bind(id).first();
    return volta(!row ? 'Esse interesse não existe mais.' : { chamado: `${row.nome} marcado como chamado.`, novo: `${row.nome} voltou para novo.`, excluir: `Interesse de ${row.nome} excluído.` }[acao]);
  }
  return null;
}
