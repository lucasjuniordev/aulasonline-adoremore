// Gravações: o aluno grava áudio ou vídeo no celular (Ferramentas › Gravar para o Prof Júnior) e manda; só o Prof Júnior
// (Lucas, coordenação) vê e comenta, em /admin/gravacoes. Os professores não veem (pedido do Lucas em 2026-11-29).
// O arquivo fica no R2 (binding GRAVACOES) e os dados no D1 (tabela gravacoes, migrações 0011 e 0013).
// Vídeo: depois de revisar, o Prof Júnior apaga o arquivo (o comentário fica); o que não for apagado sai sozinho
// 14 dias depois de enviado (cron diário, limparVideos). Nas prévias nada é gravado.
import { ehProducao, esc, json, quando, PRIMEIRO, utc } from './comum.js';
import { avisarAluno } from './push.js';

export const MAX_BYTES = 8 * 1024 * 1024; // áudio: uns 3 minutos com folga, em qualquer formato do celular
// Vídeo: o Cloudflare aceita até 100 MB por envio; 3 minutos em 720p no gravador do app dão uns 45 MB.
export const MAX_VIDEO_BYTES = 95 * 1024 * 1024;
export const MAX_SEGUNDOS = 180;
export const MAX_GUARDADAS = 20; // por aluno, com arquivo guardado: depois disso, apaga uma antiga
export const MAX_POR_DIA = 8;
export const MAX_VIDEOS_DIA = 3;
export const DIAS_VIDEO = 14; // o vídeo sai sozinho do armazenamento depois disso
const TIPOS = {
  'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
};
export const tipoBase = (t) => String(t ?? '').split(';')[0].trim().toLowerCase();
export const ehVideo = (t) => tipoBase(t).startsWith('video/');
const MB = (b) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',')} MB`);
const texto = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);

// Confere o que veio do navegador. Devolve { tipo, ext, tamanho, segundos, titulo, recado } ou { erro }.
export function validarGravacao(form) {
  const f = form.get('audio');
  if (!f || typeof f === 'string' || !f.size) return { erro: 'A gravação chegou vazia. Grave de novo.' };
  const tipo = tipoBase(f.type);
  if (!TIPOS[tipo] || ehVideo(tipo)) return { erro: 'Esse formato de áudio não é aceito.' };
  if (f.size > MAX_BYTES) return { erro: 'A gravação ficou grande demais. Grave até 3 minutos.' };
  const s = Math.round(Number(form.get('segundos')));
  return { arquivo: f, tipo, ext: TIPOS[tipo], tamanho: f.size, segundos: Number.isFinite(s) && s > 0 ? Math.min(s, MAX_SEGUNDOS + 5) : null, titulo: texto(form.get('titulo'), 80) || null, recado: texto(form.get('recado'), 500) || null };
}

// Envio direto: tipo e tamanho dos cabeçalhos; título, recado e duração no x-gravacao.
export function validarEnvio(h) {
  const tipo = tipoBase(h.get('content-type'));
  if (!TIPOS[tipo]) return { erro: 'Esse formato não é aceito.' };
  const tamanho = Number(h.get('content-length'));
  if (!Number.isFinite(tamanho) || tamanho <= 0) return { erro: 'A gravação chegou vazia. Grave de novo.' };
  if (tamanho > (tipo.startsWith('video/') ? MAX_VIDEO_BYTES : MAX_BYTES)) return { erro: tipo.startsWith('video/') ? 'O vídeo ficou grande demais. Use a qualidade leve ou grave até 3 minutos.' : 'A gravação ficou grande demais. Grave até 3 minutos.' };
  let m = {};
  try { m = JSON.parse(decodeURIComponent(h.get('x-gravacao') || '%7B%7D')) || {}; } catch { m = {}; }
  const s = Math.round(Number(m.segundos));
  return { tipo, tamanho, segundos: Number.isFinite(s) && s > 0 ? Math.min(s, MAX_SEGUNDOS + 5) : null, titulo: texto(m.titulo, 80) || null, recado: texto(m.recado, 500) || null };
}

const tempo = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '');

// ---------- Aluno ----------
export async function gravacoesDoAluno(env, alunoId) {
  try {
    return (await env.DB.prepare('SELECT * FROM gravacoes WHERE aluno_id = ? ORDER BY id DESC').bind(alunoId).all()).results;
  } catch { return null; } // antes da migração 0011
}
export async function comentariosNovos(env, alunoId) {
  try {
    return (await env.DB.prepare('SELECT count(*) AS n FROM gravacoes WHERE aluno_id = ? AND comentario IS NOT NULL AND comentario_visto = 0').bind(alunoId).first())?.n || 0;
  } catch { return 0; }
}

// Vídeo: o botão principal comenta e apaga (é o que libera espaço). Áudio: o principal comenta e guarda.
function botoesComentario(g) {
  const salvar = g.comentario ? 'Salvar a mudança' : 'Mandar comentário';
  if (g.arquivo_apagado_em) return `<button class="btn" type="submit">${salvar}</button>`;
  const apagar = `<button class="btn${ehVideo(g.tipo) ? '' : ' btn--leve'}" type="submit" name="apagar" value="1">${g.comentario ? 'Salvar e apagar' : 'Mandar e apagar'} ${ehVideo(g.tipo) ? 'o vídeo' : 'o áudio'}</button>`;
  const guardar = `<button class="btn${ehVideo(g.tipo) ? ' btn--leve' : ''}" type="submit">${salvar}${ehVideo(g.tipo) ? ' e guardar' : ''}</button>`;
  return ehVideo(g.tipo) ? apagar + guardar : guardar + apagar;
}

// O player da gravação, ou o aviso de que o arquivo já saiu do armazenamento.
function midiaHTML(g, base) {
  if (g.arquivo_apagado_em) return `<p class="grav__apagado">${ehVideo(g.tipo) ? 'O vídeo' : 'O áudio'} foi apagado ${g.apagado_por === 'automático' ? `${DIAS_VIDEO} dias depois do envio` : 'depois da revisão'}. O comentário continua aqui.</p>`;
  return ehVideo(g.tipo)
    ? `<video controls playsinline preload="metadata" src="${base}/${g.id}/audio"></video>`
    : `<audio controls preload="none" data-tocador data-segundos="${Number(g.segundos) || 0}" src="${base}/${g.id}/audio"></audio>`;
}

// lista: as gravações do aluno (null = recurso ainda não ligado). revisao: modo revisão da coordenação.
export function gravadorHTML(lista, { revisao = false, agora = new Date() } = {}) {
  const desligado = lista === null || revisao;
  const itens = (lista || []).map((g) => `<li class="grav${g.comentario ? ' grav--comentada' : ''}">
    <div class="grav__topo"><b>${ehVideo(g.tipo) ? '<span class="grav__tipo">Vídeo</span> ' : ''}${esc(g.titulo || 'Gravação')}</b><small>${esc(quando(g.criada_em, agora))}${g.segundos ? `, ${tempo(g.segundos)}` : ''}</small></div>
    ${midiaHTML(g, '/aluno/gravacoes')}
    ${g.recado ? `<p class="grav__recado">${esc(g.recado)}</p>` : ''}
    ${g.comentario ? `<div class="grav__coment${g.comentario_visto ? '' : ' grav__coment--novo'}"><p class="grav__quem">${g.comentario_visto ? '' : '<span class="grav__selo">Novo</span> '}Comentário do ${esc(g.comentado_por || 'Prof Júnior')}</p><p>${esc(g.comentario).replace(/\n/g, '<br>')}</p></div>` : '<p class="grav__espera">Esperando o comentário do Prof Júnior.</p>'}
    <form method="post" action="/aluno/gravacoes/apagar" data-pergunta="Apagar esta gravação?"><input type="hidden" name="id" value="${g.id}"><button type="submit" class="grav__apagar">Apagar</button></form>
  </li>`).join('');
  return `<section class="cartao ferramenta" id="gravar" data-gravador${desligado ? ' data-desligado' : ''}>
  <h2>Gravar para o Prof Júnior</h2>
  <p class="dica">Toque o exercício perto do celular e mande. Só o Prof Júnior vê, e ele comenta aqui mesmo. Até 3 minutos por gravação.</p>
  <div class="gravador__modos" role="radiogroup" aria-label="O que gravar">
    <button type="button" role="radio" aria-checked="true" data-modo="audio">Áudio</button>
    <button type="button" role="radio" aria-checked="false" data-modo="video">Vídeo</button>
  </div>
  <div class="gravador__video" data-opcoes-video hidden>
    <video class="gravador__previa" data-previa muted playsinline></video>
    <div class="gravador__opcoes">
      <label>Qualidade <select data-qualidade><option value="normal">Normal (720p, uns 15 MB por minuto)</option><option value="leve">Leve (480p, uns 7 MB por minuto)</option></select></label>
      <label>Câmera <select data-camera><option value="environment">De trás</option><option value="user">Da frente</option></select></label>
    </div>
    <p class="dica">Vídeo gasta internet: se puder, mande no Wi-Fi. Depois que o Prof Júnior vê, o vídeo é apagado (ou sai sozinho em até 14 dias) e o comentário fica.</p>
  </div>
  <div class="gravador">
    <button type="button" class="gravador__botao" data-gravar aria-label="Gravar"><span></span></button>
    <div class="gravador__info"><output class="gravador__tempo num" data-tempo>0:00</output><small data-estado>${desligado ? (revisao ? 'No modo revisão nada é enviado.' : 'O envio de gravações ainda está sendo ligado.') : 'Toque no botão vermelho para gravar.'}</small></div>
    <span class="gravador__nivel" aria-hidden="true"><i data-nivel-mic></i></span>
  </div>
  <form class="form gravador__envio" data-envio hidden>
    <audio controls data-ouvir hidden></audio>
    <video controls playsinline data-ouvir-video hidden></video>
    <p class="dica" data-tamanho></p>
    <label>O que você tocou? <small>opcional</small><input name="titulo" maxlength="80" autocomplete="off" placeholder="Ex.: troca de G para D…"></label>
    <label>Recado para o Prof Júnior <small>opcional</small><textarea name="recado" rows="3" maxlength="500" placeholder="Ex.: o Em está saindo abafado…"></textarea></label>
    <progress data-progresso max="100" value="0" hidden></progress>
    <div class="botoes"><button type="button" class="btn btn--leve" data-descartar>Gravar de novo</button><button type="submit" class="btn" data-enviar>Enviar</button></div>
  </form>
  ${lista && lista.length ? `<h3 class="grav__titulo">Minhas gravações</h3><ul class="gravs">${itens}</ul>` : ''}
</section>`;
}

export async function rotasGravacoesAluno(req, env, url, aluno) {
  const p = url.pathname.replace(/\/+$/, '');
  const post = req.method === 'POST';
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const prod = ehProducao(req.url);
  const volta = (m) => Response.redirect(`${url.origin}/aluno/ferramentas?aviso=${encodeURIComponent(m)}#gravar`, 303);
  const desligado = () => json({ ok: false, erro: 'O envio de gravações ainda está sendo ligado. Tente mais tarde.' }, 503);
  // Limites de quantos arquivos guardados e de quantos envios por dia. Devolve a Response de erro ou null.
  const conferirLimites = async (video) => {
    let c;
    try {
      c = await env.DB.prepare("SELECT sum(arquivo_apagado_em IS NULL) AS guardadas, sum(criada_em >= datetime('now', '-1 day')) AS hoje, sum(criada_em >= datetime('now', '-1 day') AND tipo LIKE 'video/%') AS videos FROM gravacoes WHERE aluno_id = ?").bind(aluno.id).first();
    } catch {
      try { c = await env.DB.prepare("SELECT count(*) AS guardadas, sum(criada_em >= datetime('now', '-1 day')) AS hoje, 0 AS videos FROM gravacoes WHERE aluno_id = ?").bind(aluno.id).first(); } catch { return desligado(); }
    }
    if ((c?.guardadas || 0) >= MAX_GUARDADAS) return json({ ok: false, erro: `Você já tem ${MAX_GUARDADAS} gravações guardadas. Apague uma antiga para mandar outra.` }, 400);
    if ((c?.hoje || 0) >= MAX_POR_DIA) return json({ ok: false, erro: 'Por hoje já foram muitas gravações. Amanhã tem mais!' }, 429);
    if (video && (c?.videos || 0) >= MAX_VIDEOS_DIA) return json({ ok: false, erro: `Por hoje já foram ${MAX_VIDEOS_DIA} vídeos. Amanhã tem mais!` }, 429);
    return null;
  };
  const guardar = async (corpo, v) => {
    const sorte = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const chave = `alunos/${aluno.id}/${Date.now()}-${sorte}.${TIPOS[v.tipo]}`;
    await env.GRAVACOES.put(chave, corpo, { httpMetadata: { contentType: v.tipo } });
    await env.DB.prepare('INSERT INTO gravacoes (aluno_id, modulo, chave, tipo, tamanho, segundos, titulo, recado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(aluno.id, aluno.modulo, chave, v.tipo, v.tamanho, v.segundos, v.titulo, v.recado).run();
    return json({ ok: true, aviso: `${ehVideo(v.tipo) ? 'Vídeo enviado' : 'Gravação enviada'}! O Prof Júnior vai ver e comentar.` });
  };
  // Envio direto (áudio ou vídeo): o corpo é o próprio arquivo e vai em stream para o R2, sem passar inteiro pela
  // memória do Worker. Título, recado e duração vêm no cabeçalho x-gravacao (JSON com encodeURIComponent).
  if (p === '/aluno/gravacoes/enviar' && post) {
    const v = validarEnvio(req.headers);
    if (v.erro) return json({ ok: false, erro: v.erro }, 400);
    if (!prod) return json({ ok: true, aviso: 'Prévia: a gravação não foi enviada.' });
    if (!env.GRAVACOES) return desligado();
    const erro = await conferirLimites(ehVideo(v.tipo));
    if (erro) return erro;
    let corpo;
    try {
      corpo = typeof FixedLengthStream === 'function' ? req.body.pipeThrough(new FixedLengthStream(v.tamanho)) : await req.arrayBuffer();
      return await guardar(corpo, v);
    } catch {
      return json({ ok: false, erro: 'O envio foi interrompido. Tente de novo, de preferência no Wi-Fi.' }, 400);
    }
  }
  // Envio antigo (formulário com o áudio): fica para quem ainda está com a página velha aberta.
  if (p === '/aluno/gravacoes' && post) {
    const v = validarGravacao(await req.formData());
    if (v.erro) return json({ ok: false, erro: v.erro }, 400);
    if (!prod) return json({ ok: true, aviso: 'Prévia: a gravação não foi enviada.' });
    if (!env.GRAVACOES) return desligado();
    const erro = await conferirLimites(false);
    if (erro) return erro;
    return guardar(await v.arquivo.arrayBuffer(), v);
  }
  if (p === '/aluno/gravacoes/apagar' && post) {
    const id = Number((await req.formData()).get('id'));
    if (!Number.isInteger(id) || id < 1) return volta('Pedido inválido.');
    if (!prod) return volta('Prévia: nada foi apagado.');
    const g = await env.DB.prepare('DELETE FROM gravacoes WHERE id = ? AND aluno_id = ? RETURNING chave').bind(id, aluno.id).first();
    if (g && env.GRAVACOES) await env.GRAVACOES.delete(g.chave);
    return volta(g ? 'Gravação apagada.' : 'Essa gravação não existe mais.');
  }
  const m = p.match(/^\/aluno\/gravacoes\/(\d+)\/audio$/);
  if (m && !post) {
    const g = await linha(env, Number(m[1]));
    return g && g.aluno_id === aluno.id ? servirAudio(req, env, g) : new Response('Não encontrado.', { status: 404 });
  }
  return null;
}
// O aluno abriu as Ferramentas: os comentários dele contam como vistos.
export async function marcarVistos(env, alunoId) {
  try { await env.DB.prepare('UPDATE gravacoes SET comentario_visto = 1 WHERE aluno_id = ? AND comentario IS NOT NULL AND comentario_visto = 0').bind(alunoId).run(); } catch { /* antes da migração */ }
}

// ---------- Áudio (com Range: o Safari do iPhone só toca assim) ----------
async function linha(env, id) {
  try { return await env.DB.prepare('SELECT * FROM gravacoes WHERE id = ?').bind(id).first(); } catch { return null; }
}
export function lerRange(h, tamanho) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(h ?? '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  let ini, fim;
  if (!m[1]) { ini = Math.max(0, tamanho - Number(m[2])); fim = tamanho - 1; } else { ini = Number(m[1]); fim = m[2] ? Math.min(Number(m[2]), tamanho - 1) : tamanho - 1; }
  return ini <= fim && ini < tamanho ? { ini, fim } : 'invalido';
}
export async function servirAudio(req, env, g) {
  if (g.arquivo_apagado_em) return new Response('Esse arquivo já foi apagado.', { status: 410 });
  if (!env.GRAVACOES) return new Response('Áudio indisponível.', { status: 503 });
  const base = { 'content-type': g.tipo, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=3600', 'x-robots-tag': 'noindex' };
  const r = lerRange(req.headers.get('range'), g.tamanho);
  if (r === 'invalido') return new Response(null, { status: 416, headers: { ...base, 'content-range': `bytes */${g.tamanho}` } });
  const obj = await env.GRAVACOES.get(g.chave, r ? { range: { offset: r.ini, length: r.fim - r.ini + 1 } } : undefined);
  if (!obj) return new Response('Não encontrado.', { status: 404 });
  if (!r) return new Response(obj.body, { headers: { ...base, 'content-length': String(g.tamanho) } });
  return new Response(obj.body, { status: 206, headers: { ...base, 'content-range': `bytes ${r.ini}-${r.fim}/${g.tamanho}`, 'content-length': String(r.fim - r.ini + 1) } });
}

// ---------- Professor e coordenação ----------
const SELECT_LISTA = `SELECT g.*, i.nome, i.idade
  FROM gravacoes g JOIN alunos a ON a.id = g.aluno_id JOIN inscricoes i ON i.id = a.inscricao_id ORDER BY g.comentario IS NOT NULL, g.id DESC`;

export function gravacoesHTML(lista, { base, modulos, agora = new Date() }) {
  if (lista === null) return '<p class="vazio">As gravações ainda estão sendo ligadas (falta a migração 0011).</p>';
  const doModulo = lista.filter((g) => modulos.includes(g.modulo));
  const sem = doModulo.filter((g) => !g.comentario).length;
  const guardadas = doModulo.filter((g) => !g.arquivo_apagado_em);
  const bytes = guardadas.reduce((t, g) => t + (g.tamanho || 0), 0);
  const nVideos = guardadas.filter((g) => ehVideo(g.tipo)).length;
  const diasRestantes = (g) => Math.max(0, DIAS_VIDEO - Math.floor((agora - utc(g.criada_em)) / 864e5));
  const item = (g) => `<article class="card grav-card${g.comentario ? '' : ' grav-card--nova'}">
  <div><h2>${esc(g.nome)}</h2><p class="meta">${ehVideo(g.tipo) ? 'Vídeo' : 'Áudio'}, ${esc(g.modulo)}, ${esc(quando(g.criada_em, agora))}${g.segundos ? `, ${tempo(g.segundos)}` : ''}${g.arquivo_apagado_em ? '' : `, ${MB(g.tamanho || 0)}`}${g.comentario ? '' : ' <span class="tag tag--nova">sem comentário</span>'}${ehVideo(g.tipo) && !g.arquivo_apagado_em ? ` <span class="tag">some em ${diasRestantes(g)} ${diasRestantes(g) === 1 ? 'dia' : 'dias'}</span>` : ''}</p></div>
  ${g.titulo ? `<p><b>${esc(g.titulo)}</b></p>` : ''}
  ${midiaHTML(g, base)}
  ${g.recado ? `<blockquote class="grav-recado">${esc(g.recado)}</blockquote>` : ''}
  <form method="post" action="${base}/comentar" class="grav-form">
    <input type="hidden" name="id" value="${g.id}">
    <label class="campo">Comentário para ${esc(PRIMEIRO(g.nome))}<textarea name="comentario" rows="3" maxlength="1000" required placeholder="O que ficou bom e o que treinar…">${esc(g.comentario || '')}</textarea></label>
    ${g.comentario ? `<p class="meta">Comentado por ${esc(g.comentado_por || '')}, ${esc(quando(g.comentado_em, agora))}</p>` : ''}
    <div class="botoes">${botoesComentario(g)}</div>
  </form>
</article>`;
  const regra = `Depois de comentar, você pode apagar o vídeo; o que não for apagado sai sozinho ${DIAS_VIDEO} dias depois do envio. O comentário fica.`;
  return `<header><div><h1>Gravações</h1>${doModulo.length ? `<p>${sem ? `${sem === 1 ? '1 gravação espera' : `${sem} gravações esperam`} comentário.` : 'Nenhuma gravação esperando comentário.'} As mais novas sem comentário vêm primeiro.</p>
  <p class="meta">Guardado agora: ${guardadas.length ? `<b>${MB(bytes)}</b> em ${guardadas.length} ${guardadas.length === 1 ? 'arquivo' : 'arquivos'} (${nVideos} ${nVideos === 1 ? 'vídeo' : 'vídeos'})` : 'nada'}. ${regra}</p>` : `<p class="meta">${regra}</p>`}</div></header>
${doModulo.length ? `<div class="lista">${doModulo.map(item).join('')}</div>` : '<p class="vazio">Nenhum aluno mandou gravação ainda.</p>'}`;
}

// autor: nome de quem comenta. modulos: os instrumentos que pode ver. pagina(corpo): monta a página com a navegação.
export async function rotasGravacoesEquipe(req, env, url, { base, autor, modulos, pagina }) {
  const p = url.pathname.replace(/\/+$/, '');
  const post = req.method === 'POST';
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const volta = (m) => Response.redirect(`${url.origin}${base}?aviso=${encodeURIComponent(m)}`, 303);
  if (p === base && !post) {
    let lista = null;
    try { lista = (await env.DB.prepare(SELECT_LISTA).all()).results; } catch { /* antes da migração */ }
    const a = (url.searchParams.get('aviso') || '').slice(0, 140);
    return pagina(`${a ? `<p class="aviso" role="status">${esc(a)}</p>` : ''}${gravacoesHTML(lista, { base, modulos })}<script src="/tocador.js" defer></script>`);
  }
  if (p === `${base}/comentar` && post) {
    const form = await req.formData();
    const id = Number(form.get('id')), comentario = texto(form.get('comentario'), 1000);
    if (!Number.isInteger(id) || id < 1 || !comentario) return volta('Escreva o comentário.');
    const g = await linha(env, id);
    if (!g || !modulos.includes(g.modulo)) return volta('Essa gravação não existe mais.');
    if (!ehProducao(req.url)) return volta('Prévia: nada foi salvo.');
    await env.DB.prepare("UPDATE gravacoes SET comentario = ?, comentado_por = ?, comentado_em = datetime('now'), comentario_visto = 0 WHERE id = ?").bind(comentario, autor, id).run();
    // Só o primeiro comentário avisa: corrigir o texto depois não manda outro aviso.
    if (!g.comentario) await avisarAluno(env, req, g.aluno_id, { title: 'Gravação comentada', body: `O ${autor || 'Prof Júnior'} comentou a sua gravação. Toque para ver.`, url: '/aluno/ferramentas#gravar' });
    if (form.get('apagar') === '1' && !g.arquivo_apagado_em) {
      const ok = await apagarArquivos(env, [g], 'revisão');
      return volta(ok ? `Comentário salvo e ${ehVideo(g.tipo) ? 'vídeo' : 'áudio'} apagado. O aluno vê o comentário na área dele.` : 'Comentário salvo. Para apagar o arquivo falta a migração 0013.');
    }
    return volta('Comentário salvo. O aluno vê na área dele.');
  }
  const m = p.match(new RegExp(`^${base.replace(/\//g, '\\/')}\\/(\\d+)\\/audio$`));
  if (m && !post) {
    const g = await linha(env, Number(m[1]));
    return g && modulos.includes(g.modulo) ? servirAudio(req, env, g) : new Response('Não encontrado.', { status: 404 });
  }
  return null;
}

// Tira os arquivos do R2 e marca a linha (o comentário fica). Devolve false se a migração 0013 ainda não foi aplicada.
export async function apagarArquivos(env, linhas, por) {
  if (!linhas.length) return true;
  try {
    for (const g of linhas) await env.DB.prepare("UPDATE gravacoes SET arquivo_apagado_em = datetime('now'), apagado_por = ? WHERE id = ?").bind(por, g.id).run();
  } catch { return false; }
  if (env.GRAVACOES) await env.GRAVACOES.delete(linhas.map((g) => g.chave));
  return true;
}

// Cron diário: vídeos com mais de 14 dias saem do armazenamento, revisados ou não.
export async function limparVideos(env) {
  let velhos = [];
  try {
    velhos = (await env.DB.prepare("SELECT id, chave FROM gravacoes WHERE tipo LIKE 'video/%' AND arquivo_apagado_em IS NULL AND criada_em < datetime('now', ?) LIMIT 500").bind(`-${DIAS_VIDEO} days`).all()).results;
  } catch { return 0; }
  await apagarArquivos(env, velhos, 'automático');
  return velhos.length;
}
