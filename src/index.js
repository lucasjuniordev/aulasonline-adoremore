// Worker: serve o site (public/), grava inscrições no D1 e mostra o painel /admin.
import { ico } from './icone.js';
import { PROD_HOST, HOSTS_ANTIGOS, PRODUCAO, ehProducao, utc, fmtDia, fmtHora, dataBR, quando, wa, foneBR, esc, json, PRIMEIRO, destinatario, ISENTO, PRIVILEGIADO , nomeBonito } from './comum.js';
import { rotasAluno, criarAcessos } from './aluno.js';
import { rotasAdminAlunos, navAdmin, NAV_CSS, pagina } from './admin-alunos.js';
import { rotasGravacoesEquipe, limparVideos } from './gravacoes.js';
import { NOMES_MODULOS } from './conteudo.js';
import { rotasProfessor, rotasAdminProfessores } from './professor.js';
import { rotasAdminSugestoes } from './sugestoes.js';
import { rotasAdminFeedback } from './feedback.js';
import { rotasAdminInsights } from './insights.js';
import { CRON_LEMBRETES, lembretesDaSemana, licoesDeHoje, destaquesDoDomingo } from './lembretes.js';
import { salvarInteresse, rotasAdminInteresses } from './interesses.js';
export { dataBR, quando, wa, foneBR, destinatario };
// Turma de 2026: as inscrições reabriram em 30/11 e vão até sexta, 11/12, às 18h (Brasília), ou até completar 40 alunos.
// Depois disso, quem chegar entra na lista da próxima turma (/outras-aulas).
export const PRAZO = new Date('2026-12-11T18:00:00-03:00');
export const VAGAS = 40;
// Convite do grupo da turma no WhatsApp (o grupo pede aprovação para entrar). Só aparece para quem acabou de se inscrever.
export const GRUPO_WHATSAPP = 'https://chat.whatsapp.com/LWGQ9wexgud5jYikjoeu2e';
// Acesso privilegiado não ocupa vaga (não vem às aulas); isento ocupa (vem, só não paga).
const OCUPA_VAGA = `coalesce(pagamento, '') <> '${PRIVILEGIADO}'`;
export async function vagasRestantes(env) {
  const r = await env.DB.prepare(`SELECT count(*) AS n FROM inscricoes WHERE ${OCUPA_VAGA}`).first();
  return Math.max(0, VAGAS - Number(r?.n || 0));
}
const ENCERRADO_PRAZO = 'As inscrições terminaram na sexta, 11/12, às 18h. Entre na lista da próxima turma.';
const ENCERRADO_VAGAS = 'As 40 vagas da turma foram preenchidas. Entre na lista da próxima turma.';

export const INSTRUMENTOS = ['Violão', 'Guitarra', 'Baixo', 'Bateria', 'Teclado'];
export const IGREJAS = ['Igreja Metodista em Taguatinga Norte', 'Igreja Metodista em Taguatinga Centro', 'Igreja Metodista em Ceilândia Norte', 'Igreja Metodista no Setor O', 'Igreja Metodista no Setor QI', 'Igreja Metodista no Sol Nascente', 'Outra Igreja Metodista', 'Outra igreja evangélica', 'Igreja Católica', 'Nenhuma igreja'];
const OPCOES = {
  tem_instrumento: ['Sim', 'Não'],
  experiencia: ['Nunca toquei', 'Sei o básico', 'Já toco'],
  pagamento: ['Sim, me comprometo', 'Lista de bolsa', 'Quero conversar'],
};
// As 3 parcelas de R$ 50 do plano: coluna no banco e nome no painel.
export { ISENTO, PRIVILEGIADO };
const isento = (l) => l.pagamento === ISENTO;
const privilegiado = (l) => l.pagamento === PRIVILEGIADO;
const semParcelas = (l) => isento(l) || privilegiado(l);
export const PARCELAS = [
  { n: 1, col: 'pago1_em', nome: 'Entrada' },
  { n: 2, col: 'pago2_em', nome: '2º mês' },
  { n: 3, col: 'pago3_em', nome: '3º mês' },
];
const VALOR_PARCELA = 50;
export const COLUNAS = ['nome', 'idade', 'responsavel', 'whatsapp', 'igreja', 'igreja_outra', 'instrumento1', 'instrumento2', 'instrumento3', 'tem_instrumento', 'experiencia', 'pagamento', 'obs', 'autorizo', 'whatsapp_de'];
export const WHATSAPP_DE = ['aluno', 'responsavel'];

// Valida o que veio do formulário público. Devolve { erro } ou { dados }.
export function validar(form) {
  const t = (k, max = 200) => String(form.get(k) ?? '').trim().slice(0, max);
  const d = Object.fromEntries(COLUNAS.map((k) => [k, t(k, k === 'obs' ? 1000 : 200)]));
  const idade = Number(d.idade);
  d.nome = nomeBonito(d.nome); d.responsavel = nomeBonito(d.responsavel);
  if (!d.nome) return { erro: 'Informe o nome.' };
  if (!Number.isInteger(idade) || idade < 5 || idade > 100) return { erro: 'Informe uma idade entre 5 e 100.' };
  if (idade < 18 && !d.responsavel) return { erro: 'Menores de 18 anos precisam do nome do responsável.' };
  if (idade < 18 && !WHATSAPP_DE.includes(d.whatsapp_de)) return { erro: 'Diga de quem é o WhatsApp: do aluno ou do responsável.' };
  if (idade >= 18) { d.responsavel = ''; d.whatsapp_de = ''; }
  const fone = d.whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (fone.length < 10 || fone.length > 11) return { erro: 'Informe o WhatsApp com DDD, como (61) 99999-0000.' };
  if (!IGREJAS.includes(d.igreja)) return { erro: 'Escolha a igreja.' };
  if (d.igreja.startsWith('Outra') && !d.igreja_outra) return { erro: 'Diga qual igreja.' };
  const inst = [d.instrumento1, d.instrumento2, d.instrumento3].filter(Boolean);
  if (!inst.length || inst.some((i) => !INSTRUMENTOS.includes(i)) || new Set(inst).size !== inst.length) return { erro: 'Escolha de 1 a 3 instrumentos diferentes.' };
  for (const [k, ok] of Object.entries(OPCOES)) if (!ok.includes(d[k])) return { erro: 'Responda todas as perguntas.' };
  if (d.autorizo !== 'Sim') return { erro: 'É preciso autorizar o uso dos dados.' };
  return { dados: { ...d, idade } };
}

// Oferta de bolsa: alguém paga a mensalidade de um aluno, para o fundo de bolsas ou para um aluno específico.
export const DESTINOS = ['Fundo de bolsas', 'Aluno específico'];
export function validarOferta(form) {
  const t = (k, max = 200) => String(form.get(k) ?? '').trim().slice(0, max);
  const d = { nome: t('nome'), whatsapp: t('whatsapp'), destino: t('destino'), aluno: t('aluno'), anonimo: t('anonimo') === 'Sim' ? 'Sim' : '', mensagem: t('mensagem', 1000) };
  if (!d.nome) return { erro: 'Informe seu nome.' };
  const fone = d.whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (fone.length < 10 || fone.length > 11) return { erro: 'Informe o WhatsApp com DDD, como (61) 99999-0000.' };
  const valor = t('valor') === 'outro' ? Number(t('valor_outro').replace(/\D/g, '')) : Number(t('valor'));
  if (!Number.isInteger(valor) || valor < 10 || valor > 100000) return { erro: 'Informe o valor da oferta (a partir de R$ 10).' };
  if (!DESTINOS.includes(d.destino)) return { erro: 'Escolha para quem é a oferta.' };
  if (d.destino === 'Aluno específico' && !d.aluno) return { erro: 'Diga o nome do aluno.' };
  if (d.destino !== 'Aluno específico') d.aluno = '';
  return { dados: { ...d, valor } };
}

// CSV para Excel/Planilhas: separador ";", BOM, e texto que começa com = + - @ vira texto puro.
export function csv(linhas) {
  const cel = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const pagos = PARCELAS.map((p) => p.col);
  const cab = ['id', 'inscrito_em', ...COLUNAS, ...pagos];
  const linha = (l) => cab.map((c) => (c === 'inscrito_em' ? dataBR(l.criado_em) : pagos.includes(c) ? dataBR(l[c]) : l[c]));
  return '﻿' + [cab, ...linhas.map(linha)].map((r) => r.map(cel).join(';')).join('\r\n');
}


// Cloudflare Access: confere a assinatura do JWT; sem isso /admin fica fechado (inclusive nas prévias).
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
async function emailDoAccess(req, env) {
  const token = req.headers.get('cf-access-jwt-assertion');
  if (!token || !env.ACCESS_AUD || !env.ACCESS_TEAM) return null;
  try {
    const [h, p, s] = token.split('.');
    const dec = (x) => JSON.parse(new TextDecoder().decode(b64(x)));
    const header = dec(h), payload = dec(p);
    if (![].concat(payload.aud).includes(env.ACCESS_AUD) || payload.exp * 1000 < Date.now() || payload.iss !== `https://${env.ACCESS_TEAM}`) return null;
    const { keys } = await (await fetch(`https://${env.ACCESS_TEAM}/cdn-cgi/access/certs`)).json();
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(s), new TextEncoder().encode(`${h}.${p}`));
    return ok ? payload.email || 'acesso' : null;
  } catch {
    return null;
  }
}

async function inscrever(req, env) {
  if (new Date() > PRAZO) return json({ ok: false, erro: ENCERRADO_PRAZO, encerrado: 'prazo' }, 410);
  const tamanho = Number(req.headers.get('content-length') || 0);
  if (tamanho > 10000) return json({ ok: false, erro: 'Formulário grande demais.' }, 413);
  const form = await req.formData();
  if (form.get('site')) return json({ ok: true }); // armadilha para robôs: campo invisível preenchido
  const { erro, dados } = validar(form);
  if (erro) return json({ ok: false, erro }, 400);
  // Prévias de PR usam o mesmo banco: não gravam nada, só simulam o sucesso.
  if (!PRODUCAO.includes(new URL(req.url).hostname)) return json({ ok: true, previa: true, grupo: GRUPO_WHATSAPP || null, login: null });
  // Grava só se ainda houver vaga, na mesma instrução (duas inscrições ao mesmo tempo não passam de 40).
  const cols = COLUNAS.join(', ');
  const r = await env.DB.prepare(`INSERT INTO inscricoes (${cols}) SELECT ${COLUNAS.map(() => '?').join(', ')} WHERE (SELECT count(*) FROM inscricoes WHERE ${OCUPA_VAGA}) < ?`)
    .bind(...COLUNAS.map((c) => dados[c] === '' ? null : dados[c]), VAGAS).run();
  if (!r.meta?.changes) return json({ ok: false, erro: ENCERRADO_VAGAS, encerrado: 'vagas' }, 410);
  // O acesso à área do aluno já sai na hora (login nome.sobrenome, senha o WhatsApp).
  let login = null;
  try {
    await criarAcessos(env);
    login = (await env.DB.prepare('SELECT login FROM alunos WHERE inscricao_id = ?').bind(r.meta.last_row_id).first())?.login || null;
  } catch {}
  return json({ ok: true, grupo: GRUPO_WHATSAPP || null, login });
}

async function ofertar(req, env) {
  if (Number(req.headers.get('content-length') || 0) > 10000) return json({ ok: false, erro: 'Formulário grande demais.' }, 413);
  const form = await req.formData();
  if (form.get('site')) return json({ ok: true });
  const { erro, dados } = validarOferta(form);
  if (erro) return json({ ok: false, erro }, 400);
  if (!PRODUCAO.includes(new URL(req.url).hostname)) return json({ ok: true, previa: true });
  const cols = ['nome', 'whatsapp', 'valor', 'destino', 'aluno', 'anonimo', 'mensagem'];
  await env.DB.prepare(`INSERT INTO ofertas (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
    .bind(...cols.map((c) => (dados[c] === '' ? null : dados[c]))).run();
  return json({ ok: true });
}

const ola = (d) => (d.nome ? `Olá, ${d.nome}!` : 'Olá!');

// Mensagem pronta para a coordenação abrir a conversa.
function mensagem(l) {
  const curso = 'das aulas de música da Igreja Metodista em Ceilândia Norte';
  const d = destinatario(l);
  const grupo = GRUPO_WHATSAPP && !privilegiado(l) ? ` Os avisos das aulas vão pelo grupo da turma no WhatsApp: ${GRUPO_WHATSAPP}` : '';
  return `${ola(d)} Aqui é da coordenação ${curso}. ${d.aluno ? 'Recebemos sua inscrição.' : `Recebemos a inscrição de ${PRIMEIRO(l.nome)}.`}${grupo}`;
}

// Confirmação de pagamento para mandar pelo WhatsApp da coordenação.
export function confirmacao(l, n) {
  const pagas = PARCELAS.filter((p) => p.n === n || l[p.col]).map((p) => p.n);
  const meses = pagas.length === 3 ? 'os 3 meses do plano' : pagas.length === 1 ? `${pagas[0]}º mês` : `${pagas.slice(0, -1).map((m) => `${m}º`).join(', ')} e ${pagas.at(-1)}º mês`;
  const oque = n === 1 ? 'da entrada (R$ 50)' : `da parcela do ${n}º mês (R$ 50)`;
  const aluno = PRIMEIRO(l.nome);
  const d = destinatario(l);
  const menor = !d.aluno;
  const instrumento = l.tem_instrumento === 'Sim'
    ? `*Instrumento:* ${menor ? `${aluno} pode levar o próprio instrumento` : 'leve o seu'}, as aulas têm teoria e também prática.`
    : l.tem_instrumento === 'Não'
      ? `*Instrumento:* não precisa ter! ${menor ? `${aluno} começa` : 'Você começa'} pela teoria e aprende do mesmo jeito. Quando tiver um, é só levar para as aulas práticas.`
      : '*Instrumento:* não precisa ter. Quem não tem começa pela teoria e aprende do mesmo jeito. Quem tem, leva, porque as aulas também são práticas.';
  // Sem emoji: o wa.me estraga emoji em alguns aparelhos (vira �). O *negrito* do WhatsApp funciona sempre.
  return [
    ola(d),
    `Confirmamos o pagamento ${oque} das aulas de música${menor ? ` de ${aluno}` : ''}.`,
    '',
    `*Vaga confirmada:* ${meses}`,
    '*Quando:* todo sábado, das 16h às 17h',
    '*Onde:* Igreja Metodista em Ceilândia Norte',
    '',
    instrumento,
    '',
    'Qualquer dúvida, é só chamar aqui. Deus abençoe!',
  ].join('\n');
}

// Seção de ofertas de bolsa no painel.
export function ofertasHTML(ofertas, linhas, agora = new Date()) {
  const real = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR')}`;
  const ofertado = ofertas.reduce((t, o) => t + o.valor, 0);
  const recebido = ofertas.filter((o) => o.recebida_em).reduce((t, o) => t + o.valor, 0);
  const pedidos = linhas.filter((l) => l.pagamento === 'Lista de bolsa').length;
  const agradece = (o) => `Olá, ${PRIMEIRO(o.nome)}! Aqui é da coordenação das aulas de música da Igreja Metodista em Ceilândia Norte. Muito obrigado pela oferta de ${real(o.valor)} para ${o.destino === 'Aluno específico' ? `a bolsa de ${o.aluno}` : 'o fundo de bolsas'}! Deus abençoe.`;
  const cards = ofertas.map((o) => `<article class="insc oferta">
  <div class="insc__topo">
    <div><h2>${esc(o.nome)}</h2><p class="meta"><time title="${esc(dataBR(o.criado_em))}">${esc(quando(o.criado_em, agora))}</time>${o.anonimo ? ' <span class="tag tag--menor">anônimo para o aluno</span>' : ''}</p></div>
    <span class="oferta__valor num">${real(o.valor)}</span>
  </div>
  <p><b>Para:</b> ${o.destino === 'Aluno específico' ? `aluno <b>${esc(o.aluno)}</b>` : 'fundo de bolsas (a coordenação escolhe)'}</p>
  ${o.mensagem ? `<p class="resp">“${esc(o.mensagem)}”</p>` : ''}
  <form method="post" action="/admin/oferta"><input type="hidden" name="id" value="${esc(o.id)}"><input type="hidden" name="acao" value="${o.recebida_em ? 'pendente' : 'recebida'}">
    <button type="submit" class="parcela" aria-pressed="${Boolean(o.recebida_em)}"><span class="parcela__nome">${o.recebida_em ? 'Recebida' : 'Marcar como recebida'}</span><span class="parcela__st">${o.recebida_em ? `${ico('certo')} ${esc(dataBR(o.recebida_em))}` : 'pendente'}</span></button>
  </form>
  <div class="acoes">
    <a class="btn btn--wa" href="${esc(wa(o.whatsapp, agradece(o)))}" target="_blank" rel="noopener" title="${esc(foneBR(o.whatsapp))}">Agradecer no WhatsApp</a>
    <form method="post" action="/admin/oferta" data-pergunta="Excluir a oferta de ${esc(o.nome)}?" class="confirma"><input type="hidden" name="id" value="${esc(o.id)}"><input type="hidden" name="acao" value="excluir"><button type="submit" class="excluir">Excluir</button></form>
  </div>
</article>`).join('');
  return `<section class="ofertas" id="ofertas" aria-labelledby="ofertas-titulo">
<h1 id="ofertas-titulo">Ofertas de bolsa</h1>
<dl class="numeros">
  <div><dt>Ofertado</dt><dd class="num">${real(ofertado)}</dd></div>
  <div><dt>Recebido</dt><dd class="num">${real(recebido)}</dd></div>
  <div><dt>Pedidos de bolsa</dt><dd class="num">${pedidos}<small> (${real(pedidos * 3 * VALOR_PARCELA)})</small></dd></div>
</dl>
<div class="lista">${cards || '<p class="vazio">Nenhuma oferta ainda.</p>'}</div>
</section>`;
}

export function painel(linhas, email, { aviso = '', agora = new Date(), ofertas = [] } = {}) {
  const conta = (campo) => {
    const m = {};
    for (const l of linhas) if (l[campo]) m[l[campo]] = (m[l[campo]] || 0) + 1;
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const hoje = fmtDia.format(agora);
  const deHoje = linhas.filter((l) => !isNaN(utc(l.criado_em)) && fmtDia.format(utc(l.criado_em)) === hoje).length;
  const menores = linhas.filter((l) => Number(l.idade) < 18).length;
  const bolsa = (l) => l.pagamento === 'Lista de bolsa';
  const situacao = (l) => (l.pago1_em ? 'Paga' : bolsa(l) ? 'Bolsa' : isento(l) ? 'Isento' : privilegiado(l) ? 'Privilegiado' : 'Pendente');
  const pagantes = linhas.filter((l) => (!bolsa(l) && !semParcelas(l)) || l.pago1_em);
  const entradasPagas = linhas.filter((l) => l.pago1_em).length;
  const recebido = linhas.reduce((t, l) => t + PARCELAS.filter((p) => l[p.col]).length * VALOR_PARCELA, 0);
  const contaSituacao = ['Paga', 'Pendente', 'Bolsa', 'Isento', 'Privilegiado'].map((k) => [k, linhas.filter((l) => situacao(l) === k).length]).filter(([, v]) => v);
  const filtro = (campo, lista) => lista.map(([k, v]) => `<button type="button" class="chip" data-campo="${campo}" data-valor="${esc(k)}" aria-pressed="false"><b class="num">${v}</b> ${esc(k)}</button>`).join('') || '<p class="vazio">Nenhuma ainda</p>';
  const pagClasse = { 'Sim, me comprometo': 'pag--sim', 'Lista de bolsa': 'pag--bolsa', 'Quero conversar': 'pag--conversa', [ISENTO]: 'pag--isento', [PRIVILEGIADO]: 'pag--isento' };

  const cards = linhas.map((l) => {
    const inst = [l.instrumento1, l.instrumento2, l.instrumento3].filter(Boolean);
    const busca = [l.nome, l.responsavel, l.whatsapp, String(l.whatsapp ?? '').replace(/\D/g, ''), l.igreja, l.igreja_outra, ...inst].join(' ').toLowerCase();
    const menor = Number(l.idade) < 18;
    return `<article class="insc" id="insc-${esc(l.id)}" data-busca="${esc(busca)}" data-instrumento1="${esc(l.instrumento1)}" data-pagamento="${esc(l.pagamento)}" data-entrada="${situacao(l)}">
  <div class="insc__topo">
    <div>
      <h2>${esc(l.nome)}</h2>
      <p class="meta"><span class="num">${esc(l.idade)} anos</span>${menor ? ' <span class="tag tag--menor">menor</span>' : ''}, <time datetime="${isNaN(utc(l.criado_em)) ? '' : utc(l.criado_em).toISOString()}" title="${esc(dataBR(l.criado_em))}">${esc(quando(l.criado_em, agora))}</time></p>
    </div>
    <span class="pag ${pagClasse[l.pagamento] || ''}">${esc(l.pagamento)}</span>
  </div>
  ${menor && l.responsavel ? `<p class="resp">Responsável: <b>${esc(l.responsavel)}</b></p>
  <form method="post" action="/admin/whatsapp-de" class="wde"><input type="hidden" name="id" value="${esc(l.id)}">
    <span>WhatsApp é do:</span>
    <button type="submit" name="de" value="aluno" aria-pressed="${l.whatsapp_de === 'aluno'}">aluno</button>
    <button type="submit" name="de" value="responsavel" aria-pressed="${l.whatsapp_de === 'responsavel'}">responsável</button>
    ${l.whatsapp_de ? '' : '<small>não informado</small>'}
  </form>` : ''}
  <ul class="inst">${inst.map((x, i) => `<li${i === 0 ? ' class="inst--1"' : ''}><small>${i + 1}º</small> ${esc(x)}</li>`).join('')}</ul>
  <dl>
    <div><dt>Já toca</dt><dd>${esc(l.experiencia)}</dd></div>
    <div><dt>Tem instrumento</dt><dd>${esc(l.tem_instrumento)}</dd></div>
    <div class="dl--largo"><dt>Igreja</dt><dd>${esc(l.igreja)}${l.igreja_outra ? ` (${esc(l.igreja_outra)})` : ''}</dd></div>
    ${l.obs ? `<div class="dl--largo"><dt>Obs.</dt><dd>${esc(l.obs)}</dd></div>` : ''}
  </dl>
  ${privilegiado(l) ? '<p class="isento">Acesso privilegiado: usa a área do aluno, fora da turma, da chamada e das vagas. Não paga.</p>' : isento(l) ? '<p class="isento">Isento: vem às aulas e ocupa vaga, mas não paga as parcelas.</p>' : `<div class="parcelas" role="group" aria-label="Pagamento das parcelas de ${esc(l.nome)}">
    ${PARCELAS.map((p) => {
      const pago = Boolean(l[p.col]);
      return `<form method="post" action="/admin/pagamento" data-confirma="${esc(wa(l.whatsapp, confirmacao(l, p.n)))}" data-rotulo="${esc(`Avisar ${destinatario(l).nome || PRIMEIRO(l.nome)}: ${p.nome.toLowerCase()} paga`)}">
      <input type="hidden" name="id" value="${esc(l.id)}"><input type="hidden" name="parcela" value="${p.n}"><input type="hidden" name="pago" value="${pago ? 0 : 1}">
      <button type="submit" class="parcela" aria-pressed="${pago}" title="${pago ? `Pago em ${esc(dataBR(l[p.col]))}. Toque para desmarcar.` : 'Toque para marcar como pago'}"><span class="parcela__nome">${p.nome}</span><span class="parcela__st">${pago ? `${ico('certo')} ${esc(dataBR(l[p.col]).slice(0, 5))}` : 'pendente'}</span></button>
    </form>`;
    }).join('')}
  </div>
  ${(() => {
    const ult = [...PARCELAS].reverse().find((p) => l[p.col]);
    return `<a class="btn btn--confirma" target="_blank" rel="noopener"${ult ? ` href="${esc(wa(l.whatsapp, confirmacao(l, ult.n)))}"` : ' hidden'}>${ico('certo')} <span>${ult ? esc(`Avisar ${destinatario(l).nome || PRIMEIRO(l.nome)}: ${ult.nome.toLowerCase()} paga`) : ''}</span></a>`;
  })()}`}
  ${privilegiado(l) ? '' : `<form method="post" action="/admin/isento" class="pergunta" data-pergunta="${esc(isento(l) ? `Voltar a cobrar as parcelas de ${l.nome}? A escolha de pagamento volta para “Sim, me comprometo”.` : `Isentar ${l.nome} das parcelas?`)}"><input type="hidden" name="id" value="${esc(l.id)}"><input type="hidden" name="isento" value="${isento(l) ? 0 : 1}"><button type="submit" class="isentar">${isento(l) ? 'Voltar a cobrar' : 'Isentar de pagamento'}</button></form>`}
  <div class="acoes">
    <a class="btn btn--wa" href="${esc(wa(l.whatsapp, mensagem(l)))}" target="_blank" rel="noopener"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z"/></svg> ${esc(foneBR(l.whatsapp))}</a>
    <form method="post" action="/admin/excluir" data-nome="${esc(l.nome)}">
      <input type="hidden" name="id" value="${esc(l.id)}">
      <button type="submit" class="excluir">Excluir</button>
    </form>
  </div>
  <details class="corrige"><summary>Corrigir WhatsApp</summary>
    <form method="post" action="/admin/whatsapp"><input type="hidden" name="id" value="${esc(l.id)}">
      <label>Número certo<input name="whatsapp" type="tel" inputmode="tel" required autocomplete="off" value="${esc(foneBR(l.whatsapp))}"></label>
      <button type="submit" class="btn">Salvar</button>
      <small>Se o aluno ainda não criou senha, o número novo passa a ser a senha dele.</small>
    </form>
  </details>
</article>`;
  }).join('');

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Painel de inscrições | Aulas de música</title><meta name="theme-color" content="#f7f3e8">
<link rel="preconnect" href="https://api.fontshare.com"><link href="https://api.fontshare.com/v2/css?f[]=chillax@500,600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/base.css"><style>
body { font-weight: 500; }
${NAV_CSS}
main { max-width: 1200px; margin: 0 auto; padding: var(--space-xl) var(--space-lg) var(--space-3xl); }
header { display: flex; flex-wrap: wrap; gap: var(--space-md); align-items: end; justify-content: space-between; margin-bottom: var(--space-lg); }
header h1 { font-size: clamp(1.75rem, 9vw, var(--text-3xl)); line-height: 1; margin-bottom: var(--space-2xs); }
header p { color: var(--color-muted); font-size: var(--text-sm); }
.btn { display: inline-flex; gap: var(--space-xs); align-items: center; justify-content: center; min-height: 48px; padding: 0 var(--space-lg); border: 0; border-radius: var(--radius-stock); background: var(--color-accent); color: var(--color-ink); font-weight: 600; text-decoration: none; box-shadow: 0 4px 0 var(--color-accent-deep); cursor: pointer; }
.btn:hover { translate: 0 -1px; } .btn:active { translate: 0 3px; box-shadow: 0 1px 0 var(--color-accent-deep); }
.btn--wa { background: var(--color-mint); box-shadow: 0 4px 0 var(--color-mint-deep); flex: 1; }
.btn--wa:active { box-shadow: 0 1px 0 var(--color-mint-deep); }
.aviso { margin-bottom: var(--space-lg); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-input); background: var(--color-mint); font-weight: 600; }
.numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--space-md); margin-bottom: var(--space-md); }
.numeros div, .filtros section { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-card); background: var(--color-card); box-shadow: var(--shadow-card); }
.numeros dt { color: var(--color-muted); font-size: var(--text-sm); }
.numeros dd small { font-size: .5em; color: var(--color-muted); }
.numeros dd { margin: 0; font-size: var(--text-display-s); font-weight: 600; line-height: 1.1; }
.filtros { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-md); margin-bottom: var(--space-lg); }
.filtros h2 { font-size: var(--text-md); margin-bottom: var(--space-sm); }
.chips { display: flex; flex-wrap: wrap; gap: var(--space-xs); }
.chip { min-height: 44px; padding: 0 var(--space-md); border: 1px solid var(--color-rule); border-radius: var(--radius-pill); background: var(--color-paper); color: var(--color-ink); cursor: pointer; }
.chip[aria-pressed="true"] { background: var(--color-ink); color: var(--color-paper); border-color: var(--color-ink); }
.busca { position: sticky; top: 0; z-index: var(--z-sticky); display: flex; gap: var(--space-sm); align-items: center; padding: var(--space-sm) 0; margin-bottom: var(--space-sm); background: var(--color-paper); }
.busca input { flex: 1; min-height: 48px; padding: 0 var(--space-md); border: 1px solid var(--color-edge); border-radius: var(--radius-input); background: var(--color-card); }
.busca output { color: var(--color-muted); font-size: var(--text-sm); white-space: nowrap; }
@media (max-width: 40rem) { .busca { flex-wrap: wrap; gap: var(--space-2xs); } .busca input { flex-basis: 100%; } }
.lista { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: var(--space-md); }
.insc { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-lg); border-radius: var(--radius-card); background: var(--color-card); box-shadow: var(--shadow-card); }
.insc__topo { display: flex; gap: var(--space-sm); justify-content: space-between; align-items: start; }
.insc h2 { font-size: var(--text-lg); line-height: 1.2; }
.meta, .resp { color: var(--color-muted); font-size: var(--text-sm); }
.resp b { color: var(--color-ink); }
.tag { padding: 1px var(--space-xs); border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 600; }
.tag--menor { background: var(--color-sugar); color: var(--color-ink); }
.pag { flex: none; padding: var(--space-3xs) var(--space-sm); border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 600; background: var(--color-paper-3); }
.pag--sim { background: var(--color-mint); } .pag--bolsa { background: var(--color-sand); } .pag--conversa { background: var(--color-sugar); } .pag--isento { background: var(--color-paper-2); }
.isentar { align-self: flex-start; min-height: 44px; padding: 0; border: 0; background: none; color: var(--color-muted); font: inherit; font-size: var(--text-sm); text-decoration: underline; cursor: pointer; }
.isento { padding: var(--space-sm) var(--space-md); border-radius: var(--radius-input); background: var(--color-paper-2); color: var(--color-ink-2); font-size: var(--text-sm); }
.inst { display: flex; flex-wrap: wrap; gap: var(--space-xs); margin: 0; padding: 0; list-style: none; }
.inst li { padding: var(--space-3xs) var(--space-sm); border-radius: var(--radius-pill); background: var(--color-paper-2); font-size: var(--text-sm); }
.inst small { color: var(--color-muted); }
.inst .inst--1 { background: var(--color-accent); }
.inst .inst--1 small { color: var(--color-ink); }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-xs) var(--space-md); margin: 0; font-size: var(--text-sm); }
dt { color: var(--color-muted); font-size: var(--text-xs); } dd { margin: 0; }
.dl--largo { grid-column: 1 / -1; }
.acoes { display: flex; gap: var(--space-sm); align-items: center; margin-top: auto; padding-top: var(--space-sm); }
.acoes form:last-child { margin-left: auto; } /* Excluir longe do botão do WhatsApp */
.parcelas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-xs); }
.parcela { display: grid; width: 100%; min-height: 56px; padding: var(--space-2xs) var(--space-xs); border: 1px dashed var(--color-edge); border-radius: var(--radius-input); background: var(--color-paper); color: var(--color-ink); text-align: center; cursor: pointer; }
.parcela__nome { font-weight: 600; font-size: var(--text-sm); }
.parcela__st { color: var(--color-muted); font-size: var(--text-xs); }
.parcela[aria-pressed="true"] { border: 1px solid var(--color-mint-deep); background: var(--color-mint); }
.parcela[aria-pressed="true"] .parcela__st { color: var(--color-ink); font-weight: 600; }
.parcela[aria-busy="true"] { opacity: .5; }
.btn--confirma { width: 100%; background: var(--color-card); box-shadow: 0 4px 0 var(--color-mint-deep), inset 0 0 0 2px var(--color-mint-deep); font-size: var(--text-sm); }
.btn--confirma[hidden] { display: none; }
.wde { display: flex; flex-wrap: wrap; gap: var(--space-2xs); align-items: center; font-size: var(--text-sm); color: var(--color-muted); }
.wde button { min-height: 44px; padding: 0 var(--space-sm); border: 1px solid var(--color-rule); border-radius: var(--radius-pill); background: var(--color-paper); color: var(--color-ink); cursor: pointer; }
.wde button[aria-pressed="true"] { background: var(--color-ink); color: var(--color-paper); border-color: var(--color-ink); }
.wde small { color: var(--color-error); font-weight: 600; }
.corrige summary { min-height: 44px; display: flex; align-items: center; color: var(--color-muted); font-size: var(--text-sm); text-decoration: underline; cursor: pointer; }
.corrige form { display: flex; flex-wrap: wrap; gap: var(--space-xs); align-items: end; }
.corrige label { flex: 1 1 12rem; display: grid; gap: var(--space-3xs); font-size: var(--text-sm); color: var(--color-muted); }
.corrige input { min-height: 44px; padding: 0 var(--space-sm); border: 1px solid var(--color-edge); border-radius: var(--radius-input); background: var(--color-paper); color: var(--color-ink); font: inherit; }
.corrige small { flex-basis: 100%; color: var(--color-muted); font-size: var(--text-xs); }
.excluir { min-height: 48px; padding: 0 var(--space-md); border: 1px solid var(--color-rule); border-radius: var(--radius-stock); background: none; color: var(--color-error); font-weight: 600; cursor: pointer; }
.excluir:hover { border-color: var(--color-error); }
.vazio { color: var(--color-muted); }
.ofertas { margin-top: var(--space-3xl); padding-top: var(--space-xl); border-top: 1px solid var(--color-rule); }
.ofertas > h1 { margin-bottom: var(--space-lg); font-size: var(--text-3xl); line-height: 1; }
.oferta__valor { flex: none; font-size: var(--text-xl); font-weight: 600; }
.oferta .parcela { min-height: 48px; }
.oferta .btn--wa { font-size: var(--text-sm); }
@media (max-width: 48rem) {
  main { padding: var(--space-md) var(--space-md) var(--space-2xl); }
  .numeros { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-sm); }
  .numeros div:last-child:nth-child(odd) { grid-column: 1 / -1; } .numeros div { padding: var(--space-sm) var(--space-md); }
  .numeros dd { font-size: var(--text-2xl); }
  .filtros { grid-template-columns: minmax(0, 1fr); gap: var(--space-sm); }
  header .btn { width: 100%; }
}
</style></head><body><a class="skip" href="#conteudo">Pular para o conteúdo</a><main id="conteudo">
${navAdmin('inscricoes')}
<header><div><h1>Inscrições</h1><p>Aulas de música da Igreja Metodista em Ceilândia Norte. Você entrou como ${esc(email)}.</p></div>
<a class="btn" href="/admin/inscricoes.csv">Baixar planilha (CSV)</a></header>
${aviso ? `<p class="aviso" role="status">${esc(aviso)}</p>` : ''}
<dl class="numeros">
  <div><dt>Vagas preenchidas</dt><dd class="num">${linhas.filter((l) => !privilegiado(l)).length}<small>/${VAGAS}</small></dd></div>
  <div><dt>Hoje</dt><dd class="num">${deHoje}</dd></div>
  <div><dt>Menores</dt><dd class="num">${menores}</dd></div>
  <div><dt>Entradas pagas</dt><dd class="num">${entradasPagas}<small>/${pagantes.length}</small></dd></div>
  <div><dt>Recebido</dt><dd class="num"><small>R$</small> ${recebido}</dd></div>
</dl>
<div class="filtros">
  <section><h2>Instrumento (1ª opção)</h2><div class="chips">${filtro('instrumento1', conta('instrumento1'))}</div></section>
  <section><h2>Escolha de pagamento</h2><div class="chips">${filtro('pagamento', conta('pagamento'))}</div></section>
  <section><h2>Entrada</h2><div class="chips">${filtro('entrada', contaSituacao)}</div></section>
</div>
<div class="busca"><input type="search" id="busca" placeholder="Buscar por nome, WhatsApp, igreja…" aria-label="Buscar inscrição" autocomplete="off"><output id="contagem" aria-live="polite"></output></div>
<div class="lista">${cards || '<p class="vazio">Nenhuma inscrição ainda.</p>'}</div>
<p class="vazio" id="nada" hidden>Nenhuma inscrição com esse filtro.</p>
${ofertasHTML(ofertas, linhas, agora)}
</main>
<script>
const cards = [...document.querySelectorAll('.insc')];
const busca = document.getElementById('busca');
const ativo = {};
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
function filtrar() {
  const q = norm(busca.value.trim());
  let n = 0;
  for (const c of cards) {
    const ok = (!q || norm(c.dataset.busca).includes(q)) && Object.entries(ativo).every(([k, v]) => c.dataset[k] === v);
    c.hidden = !ok; if (ok) n++;
  }
  document.getElementById('contagem').textContent = cards.length ? n + ' de ' + cards.length : '';
  document.getElementById('nada').hidden = n > 0 || !cards.length;
}
busca.addEventListener('input', filtrar);
document.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
  const { campo, valor } = b.dataset;
  const liga = ativo[campo] !== valor;
  document.querySelectorAll('.chip[data-campo="' + campo + '"]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
  if (liga) { ativo[campo] = valor; b.setAttribute('aria-pressed', 'true'); } else delete ativo[campo];
  filtrar();
}));
document.querySelectorAll('form[action="/admin/excluir"], form.confirma').forEach((f) => f.addEventListener('submit', (e) => {
  if (!confirm((f.dataset.pergunta || 'Excluir a inscrição de ' + f.dataset.nome + '?') + ' Não dá para desfazer.')) e.preventDefault();
}));
document.querySelectorAll('form.pergunta').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));
document.querySelectorAll('form[action="/admin/pagamento"]').forEach((f) => f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = f.querySelector('button');
  if (b.getAttribute('aria-busy') === 'true') return;
  b.setAttribute('aria-busy', 'true');
  try {
    const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { accept: 'application/json' } });
    const j = await r.json();
    if (!j.ok) throw new Error(j.erro || 'Não deu certo.');
    const pago = Boolean(j.pago_em);
    b.setAttribute('aria-pressed', String(pago));
    b.querySelector('.parcela__st').innerHTML = pago ? '<svg class="ico ico--txt" aria-hidden="true"><use href="/icones.svg#certo"/></svg> ' + j.pago_em_br.slice(0, 5) : 'pendente';
    b.title = pago ? 'Pago em ' + j.pago_em_br + '. Toque para desmarcar.' : 'Toque para marcar como pago';
    f.elements.pago.value = pago ? '0' : '1';
    if (f.elements.parcela.value === '1') f.closest('.insc').dataset.entrada = pago ? 'Paga' : (f.closest('.insc').dataset.pagamento === 'Lista de bolsa' ? 'Bolsa' : 'Pendente');
    const conf = f.closest('.insc').querySelector('.btn--confirma');
    if (pago) { conf.href = f.dataset.confirma; conf.querySelector('span').textContent = f.dataset.rotulo; conf.hidden = false; }
    else if (conf.href === f.dataset.confirma) conf.hidden = true;
    if (j.aviso) alert(j.aviso);
  } catch (err) {
    alert('Não consegui salvar: ' + err.message);
  } finally {
    b.removeAttribute('aria-busy');
  }
}));
filtrar();
</script></body></html>`;
}

// Marca ou desmarca uma parcela como paga. Responde JSON para o painel (fetch) ou redireciona sem JS.
export async function pagamento(req, env, url) {
  if (req.method !== 'POST') return new Response('Use POST.', { status: 405 });
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const quer = (req.headers.get('accept') || '').includes('application/json');
  const form = await req.formData();
  const id = Number(form.get('id'));
  const parcela = PARCELAS.find((p) => p.n === Number(form.get('parcela')));
  const pago = form.get('pago') === '1';
  const responde = (obj, status = 200) => (quer ? json(obj, status) : Response.redirect(`${url.origin}/admin${obj.aviso || obj.erro ? `?aviso=${encodeURIComponent(obj.aviso || obj.erro)}` : ''}`, 303));
  if (!Number.isInteger(id) || id < 1 || !parcela) return responde({ ok: false, erro: 'Pedido inválido.' }, 400);
  if (!PRODUCAO.includes(url.hostname)) {
    const agora = pago ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;
    return responde({ ok: true, pago_em: agora, pago_em_br: dataBR(agora), aviso: 'Prévia: nada foi salvo.' });
  }
  const row = await env.DB.prepare(`UPDATE inscricoes SET ${parcela.col} = CASE WHEN ? THEN datetime('now') ELSE NULL END WHERE id = ? RETURNING ${parcela.col} AS pago_em`)
    .bind(pago ? 1 : 0, id).first();
  if (!row) return responde({ ok: false, erro: 'Essa inscrição não existe mais.' }, 404);
  return responde({ ok: true, pago_em: row.pago_em, pago_em_br: dataBR(row.pago_em) });
}

// Painel: diz se o WhatsApp de um aluno menor é dele ou do responsável.
export async function whatsappDe(req, env, url) {
  if (req.method !== 'POST') return new Response('Use POST.', { status: 405 });
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const id = Number(form.get('id'));
  const de = String(form.get('de'));
  const volta = (aviso) => Response.redirect(`${url.origin}/admin?aviso=${encodeURIComponent(aviso)}#insc-${id}`, 303);
  if (!Number.isInteger(id) || id < 1 || !WHATSAPP_DE.includes(de)) return volta('Pedido inválido.');
  if (!PRODUCAO.includes(url.hostname)) return volta('Prévia: nada foi salvo.');
  const row = await env.DB.prepare('UPDATE inscricoes SET whatsapp_de = ? WHERE id = ? RETURNING nome').bind(de, id).first();
  return volta(row ? `WhatsApp de ${row.nome}: ${de === 'aluno' ? 'do aluno' : 'do responsável'}.` : 'Essa inscrição não existe mais.');
}

// Painel: corrige o WhatsApp de uma inscrição (aluno que digitou errado).
export async function whatsappAdmin(req, env, url) {
  if (req.method !== 'POST') return new Response('Use POST.', { status: 405 });
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const id = Number(form.get('id'));
  const fone = String(form.get('whatsapp') ?? '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  const volta = (aviso) => Response.redirect(`${url.origin}/admin?aviso=${encodeURIComponent(aviso)}#insc-${id}`, 303);
  if (!Number.isInteger(id) || id < 1) return volta('Pedido inválido.');
  if (fone.length < 10 || fone.length > 11) return volta('Informe o WhatsApp com DDD, como (61) 99999-0000.');
  if (!PRODUCAO.includes(url.hostname)) return volta('Prévia: nada foi salvo.');
  const row = await env.DB.prepare('UPDATE inscricoes SET whatsapp = ? WHERE id = ? RETURNING nome').bind(fone, id).first();
  if (!row) return volta('Essa inscrição não existe mais.');
  // Sem senha própria, o número é a senha: derruba as sessões abertas com o número antigo.
  await env.DB.prepare('UPDATE alunos SET senha_versao = senha_versao + 1 WHERE inscricao_id = ? AND senha_hash IS NULL').bind(id).run();
  return volta(`WhatsApp de ${row.nome} agora é ${foneBR(fone)}.`);
}

// Isentar das parcelas (família, casos da coordenação) ou voltar a cobrar.
export async function isentoAdmin(req, env, url) {
  if (req.method !== 'POST') return new Response('Use POST.', { status: 405 });
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const id = Number(form.get('id'));
  const liga = String(form.get('isento')) === '1';
  const volta = (aviso) => Response.redirect(`${url.origin}/admin?aviso=${encodeURIComponent(aviso)}#insc-${id}`, 303);
  if (!Number.isInteger(id) || id < 1) return volta('Pedido inválido.');
  if (!PRODUCAO.includes(url.hostname)) return volta('Prévia: nada foi salvo.');
  const row = await env.DB.prepare('UPDATE inscricoes SET pagamento = ? WHERE id = ? RETURNING nome').bind(liga ? ISENTO : 'Sim, me comprometo', id).first();
  return volta(row ? (liga ? `${row.nome} está isento das parcelas.` : `${row.nome} volta a pagar as parcelas.`) : 'Essa inscrição não existe mais.');
}

// Ofertas no painel: marcar recebida, voltar para pendente ou excluir.
export async function ofertaAdmin(req, env, url) {
  if (req.method !== 'POST') return new Response('Use POST.', { status: 405 });
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const id = Number(form.get('id'));
  const acao = String(form.get('acao'));
  const volta = (aviso) => Response.redirect(`${url.origin}/admin?aviso=${encodeURIComponent(aviso)}#ofertas`, 303);
  if (!Number.isInteger(id) || id < 1 || !['recebida', 'pendente', 'excluir'].includes(acao)) return volta('Pedido inválido.');
  if (!PRODUCAO.includes(url.hostname)) return volta('Prévia: nada foi salvo.');
  const row = acao === 'excluir'
    ? await env.DB.prepare('DELETE FROM ofertas WHERE id = ? RETURNING nome').bind(id).first()
    : await env.DB.prepare(`UPDATE ofertas SET recebida_em = ${acao === 'recebida' ? "datetime('now')" : 'NULL'} WHERE id = ? RETURNING nome`).bind(id).first();
  if (!row) return volta('Essa oferta não existe mais.');
  return volta(acao === 'excluir' ? `Oferta de ${row.nome} excluída.` : acao === 'recebida' ? `Oferta de ${row.nome} marcada como recebida.` : `Oferta de ${row.nome} voltou para pendente.`);
}

// Exclui uma inscrição. Só aceita POST vindo do próprio painel; nas prévias de PR não apaga nada.
async function excluir(req, env, url) {
  if (req.method !== 'POST') return new Response('Use POST.', { status: 405 });
  if (req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const form = await req.formData();
  const id = Number(form.get('id'));
  if (!Number.isInteger(id) || id < 1) return Response.redirect(`${url.origin}/admin`, 303);
  let aviso;
  if (!PRODUCAO.includes(url.hostname)) {
    aviso = 'Prévia: nada foi excluído.';
  } else {
    const row = await env.DB.prepare('DELETE FROM inscricoes WHERE id = ? RETURNING nome').bind(id).first();
    aviso = row ? `Inscrição de ${row.nome} excluída.` : 'Essa inscrição já tinha sido excluída.';
  }
  return Response.redirect(`${url.origin}/admin?aviso=${encodeURIComponent(aviso)}`, 303);
}

const app = {
  // Crons (wrangler.jsonc › triggers): quarta às 18h, os lembretes por push; todo dia às 9h17, os vídeos com mais
  // de 14 dias saem do R2, a turma é avisada da lição agendada que começa hoje e, no domingo, o destaque ganha um parabéns.
  async scheduled(evento, env, ctx) {
    if (evento.cron === CRON_LEMBRETES) ctx.waitUntil(lembretesDaSemana(env));
    else ctx.waitUntil(Promise.all([limparVideos(env), licoesDeHoje(env), destaquesDoDomingo(env)]));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    // Domínios antigos: tudo vai para aulasonline.adoremore.com.br, inclusive o painel (/admin), que o Access também cobre lá.
    // Ficam só a /api e os envios (POST) do painel, para uma aba antiga aberta não perder o que estava salvando.
    const postDoPainel = url.pathname.startsWith('/admin') && req.method !== 'GET';
    if (HOSTS_ANTIGOS.includes(url.hostname) && !url.pathname.startsWith('/api/') && !postDoPainel) {
      return Response.redirect(`https://${PROD_HOST}${url.pathname}${url.search}`, 301);
    }
    if (url.pathname === '/api/oferta') {
      if (req.method !== 'POST') return json({ ok: false, erro: 'Use POST.' }, 405);
      return ofertar(req, env);
    }
    if (url.pathname === '/api/interesse') {
      if (req.method !== 'POST') return json({ ok: false, erro: 'Use POST.' }, 405);
      return salvarInteresse(req, env);
    }
    if (url.pathname === '/api/vagas') {
      const restantes = await vagasRestantes(env);
      const aberta = new Date() <= PRAZO && restantes > 0;
      // Para a home: quantas inscrições hoje (dia de Brasília) e quando foi a última. Sem nomes.
      const r = await env.DB.prepare(`SELECT sum(criado_em >= datetime('now', '-3 hours', 'start of day', '+3 hours')) AS hoje, max(criado_em) AS ultima FROM inscricoes WHERE ${OCUPA_VAGA}`).first();
      return new Response(JSON.stringify({ aberta, restantes, vagas: VAGAS, prazo: PRAZO.toISOString(), motivo: aberta ? null : new Date() > PRAZO ? 'prazo' : 'vagas', hoje: Number(r?.hoje || 0), ultima: r?.ultima ? `${r.ultima.replace(' ', 'T')}Z` : null }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (url.pathname === '/api/inscricao') {
      if (req.method !== 'POST') return json({ ok: false, erro: 'Use POST.' }, 405);
      return inscrever(req, env);
    }
    if (url.pathname === '/aluno' || url.pathname.startsWith('/aluno/')) {
      // Arquivos da área do aluno (CSS e ferramentas) são estáticos; o resto passa pelo login.
      if (/^\/aluno\/[\w-]+\.(css|js|html|webmanifest)$/.test(url.pathname)) return env.ASSETS.fetch(req);
      return rotasAluno(req, env, url);
    }
    if (url.pathname === '/prof' || url.pathname.startsWith('/prof/')) return rotasProfessor(req, env, url);
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
      // O Cloudflare Access cobre aulasonline.adoremore.com.br/admin*: quem chega aqui sem login válido não vê nada.
      const email = await emailDoAccess(req, env);
      if (!email) return naoEncontrado(); // sem o login do Access: nem confirma que o painel existe
      if (url.pathname === '/admin/excluir') return excluir(req, env, url);
      if (url.pathname === '/admin/pagamento') return pagamento(req, env, url);
      if (url.pathname === '/admin/oferta') return ofertaAdmin(req, env, url);
      if (url.pathname === '/admin/whatsapp-de') return whatsappDe(req, env, url);
      if (url.pathname === '/admin/whatsapp') return whatsappAdmin(req, env, url);
      if (url.pathname === '/admin/isento') return isentoAdmin(req, env, url);
      if (url.pathname.startsWith('/admin/interesses')) {
        const r = await rotasAdminInteresses(req, env, url);
        if (r) return r;
      }
      if (url.pathname.startsWith('/admin/insights') || url.pathname === '/admin/disparos') {
        const r = await rotasAdminInsights(req, env, url);
        if (r) return r;
      }
      if (url.pathname.startsWith('/admin/feedback')) {
        const r = await rotasAdminFeedback(req, env, url);
        if (r) return r;
      }
      if (url.pathname.startsWith('/admin/sugestoes')) {
        const r = await rotasAdminSugestoes(req, env, url, email);
        if (r) return r;
      }
      if (url.pathname.startsWith('/admin/gravacoes')) {
        const r = await rotasGravacoesEquipe(req, env, url, { base: '/admin/gravacoes', autor: 'Prof Júnior', modulos: NOMES_MODULOS, pagina: (corpo) => new Response(pagina('Gravações', 'gravacoes', corpo), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } }) });
        if (r) return r;
      }
      if (url.pathname.startsWith('/admin/professores')) {
        const r = await rotasAdminProfessores(req, env, url);
        if (r) return r;
      }
      if (['/admin/alunos', '/admin/presenca', '/admin/conteudo', '/admin/aulas/', '/admin/acompanhamento', '/admin/licoes'].some((x) => url.pathname.startsWith(x))) {
        const r = await rotasAdminAlunos(req, env, url);
        if (r) return r;
      }
      // Endereço do painel que não existe: 404 com caminho de volta (antes caía na tela de Inscrições).
      if (!['/admin', '/admin/', '/admin/inscricoes.csv'].includes(url.pathname)) {
        return new Response(pagina('Página não encontrada', '', '<h1>Essa página do painel não existe</h1><p>Confira o endereço ou volte para <a href="/admin">Inscrições</a>.</p>'), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
      }
      const { results } = await env.DB.prepare('SELECT * FROM inscricoes ORDER BY id DESC').all();
      const headers = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
      if (url.pathname === '/admin/inscricoes.csv') {
        return new Response(csv(results), { headers: { ...headers, 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="inscricoes-aulas-musica.csv"' } });
      }
      const aviso = (url.searchParams.get('aviso') || '').slice(0, 120);
      const ofertas = (await env.DB.prepare('SELECT * FROM ofertas ORDER BY id DESC').all()).results;
      return new Response(painel(results, email, { aviso, ofertas }), { headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } });
    }
    // Prévias dos PRs (workers.dev) não entram no Google: robots.txt fechado e noindex em tudo.
    if (!ehProducao(req.url)) {
      if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      const r = await estatico(req, env);
      const h = new Headers(r.headers);
      h.set('x-robots-tag', 'noindex');
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    }
    return estatico(req, env);
  },
};

// Arquivos do site. Página que não existe: a 404.html (com menu e caminho de volta), com status 404.
async function estatico(req, env) {
  const r = await env.ASSETS.fetch(req);
  if (r.status !== 404 || req.method !== 'GET') return r;
  // Endereço com maiúscula que não existe (/Aulas): leva para o mesmo em minúsculas, onde as páginas estão.
  const { pathname } = new URL(req.url);
  if (/[A-Z]/.test(pathname)) { const d = new URL(req.url); d.pathname = pathname.toLowerCase(); return Response.redirect(d.toString(), 301); }
  if (!(req.headers.get('accept') || '').includes('text/html')) return r;
  const p = await env.ASSETS.fetch(new Request(new URL('/404.html', req.url)));
  if (!p.ok) return r;
  return new Response(p.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

// ---------- Proteção (vale para toda resposta) ----------
// Endereços que só robôs procuram (WordPress, .env, .git, PHP...): 404 na hora, sem passar pelo resto.
const SONDAS = /^\/(?:wp-|wordpress|xmlrpc|phpmyadmin|pma\b|myadmin|cgi-bin|vendor\/|\.(?!well-known)|server-status|actuator|boaform|hnap1|owa\/|autodiscover|backup|dump|db\.sql|config\.(?:json|ya?ml|php))|\.(?:php\d?|aspx?|jsp|cgi|env|sql|bak|old|swp|ini|log)$/i;
const naoEncontrado = () => new Response('Não encontrado.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
const PRIVADO = /^\/(?:admin|prof|aluno|api)(?:\/|$)/;
export function comSeguranca(req, resposta) {
  const url = new URL(req.url);
  const r = new Response(resposta.body, resposta); // as respostas de redirect e do ASSETS vêm com cabeçalhos travados
  const h = r.headers;
  h.set('x-content-type-options', 'nosniff');
  h.set('referrer-policy', 'strict-origin-when-cross-origin');
  h.set('x-frame-options', 'DENY');
  if (!h.has('content-security-policy')) h.set('content-security-policy', "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'");
  h.set('permissions-policy', 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()');
  if (url.protocol === 'https:' && ehProducao(req.url)) h.set('strict-transport-security', 'max-age=31536000');
  // Área com login, painel e API: fora do Google, sem precisar listar no robots.txt (que qualquer robô lê)
  if (PRIVADO.test(url.pathname)) h.set('x-robots-tag', 'noindex, nofollow');
  return r;
}

export default {
  scheduled: app.scheduled,
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (SONDAS.test(pathname)) return comSeguranca(req, naoEncontrado());
    return comSeguranca(req, await app.fetch(req, env, ctx));
  },
};
