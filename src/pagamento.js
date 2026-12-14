// Assinatura pelo Mercado Pago, adaptada da Escola AdoreMore. Mensal: assinatura no cartão (preapproval), cobrada todo mês.
// Anual: Checkout Pro, Pix ou cartão em até 10x. Mesma conta do Mercado Pago da Escola, com uma integração própria das Aulas:
// o token (secret MP_ACCESS_TOKEN) e o aviso (/mp/aviso deste site). Sem o token, o cadastro só grava e o acesso não abre.
// O aviso nunca é levado a sério sozinho: o Worker busca o pagamento na API com o token antes de liberar.
import { ehProducao, json, nomeBonito, utc, ASSINATURA } from './comum.js';
import { gerarLogins } from './aluno.js';
import { NOMES_MODULOS } from './conteudo.js';

export const PRECO = { mensal: 29.99, anual: 251.88 };
const NOME_PLANO = { mensal: 'mensal', anual: 'anual, 12 meses' };

const API = 'https://api.mercadopago.com';
export async function mp(env, caminho, init = {}) {
  const r = await fetch(API + caminho, { ...init, headers: { authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, 'content-type': 'application/json' } });
  if (!r.ok) {
    const corpo = await r.json().catch(() => ({})), motivo = [corpo.message, corpo.cause?.[0]?.description].filter(Boolean).join(' | ').slice(0, 200);
    throw Object.assign(new Error(`Mercado Pago respondeu ${r.status} em ${init.method || 'GET'} ${caminho.split('/').slice(0, 3).join('/')}${motivo ? `: ${motivo}` : ''}`), { status: r.status });
  }
  return r.json();
}

// external_reference = "aulas:<aluno>:<plano>". O prefixo separa as vendas das Aulas das da Escola, que usa "<conta>:<curso>:<plano>".
const REF = /^aulas:(\d+):(mensal|anual)$/;
const referencia = (s) => { const m = REF.exec(String(s ?? '')); return m ? { aluno: Number(m[1]), plano: m[2] } : null; };

// Link do checkout para o aluno. Quem volta de lá cai na tela de entrar.
export async function linkDePagamento(env, aluno, plano, origem) {
  const external_reference = `aulas:${aluno.id}:${plano}`, nome = `classmore, aulas online da AdoreMore (${NOME_PLANO[plano]})`, volta = `${origem}/aluno/entrar?pago=1`;
  if (plano === 'mensal') {
    return (await mp(env, '/preapproval', { method: 'POST', body: JSON.stringify({
      reason: nome, external_reference, payer_email: aluno.email, back_url: volta, status: 'pending',
      auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: PRECO.mensal, currency_id: 'BRL' },
    }) })).init_point;
  }
  return (await mp(env, '/checkout/preferences', { method: 'POST', body: JSON.stringify({
    items: [{ id: 'aulas-anual', title: nome, quantity: 1, unit_price: PRECO.anual, currency_id: 'BRL' }],
    payer: { email: aluno.email }, external_reference, back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved',
    notification_url: `${origem}/mp/aviso`, payment_methods: { installments: 10 },
  }) })).init_point;
}

// ---------- Cadastro (POST /api/assinar, da página /assinar) ----------

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
export function validarAssinatura(form) {
  const t = (k, max = 200) => String(form.get(k) ?? '').trim().slice(0, max);
  const nome = nomeBonito(t('nome')), responsavel = nomeBonito(t('responsavel')), whatsapp = t('whatsapp'), email = t('email').toLowerCase();
  const idade = Number(t('idade')), instrumento = t('instrumento'), plano = t('plano');
  if (!PRECO[plano]) return { erro: 'Escolha o plano.' };
  if (!nome || nome.split(' ').length < 2) return { erro: 'Informe o nome completo.' };
  if (!Number.isInteger(idade) || idade < 5 || idade > 100) return { erro: 'Informe uma idade entre 5 e 100.' };
  if (idade < 18 && !responsavel) return { erro: 'Menores de 18 anos precisam do nome do responsável.' };
  const fone = whatsapp.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (fone.length < 10 || fone.length > 11) return { erro: 'Informe o WhatsApp com DDD, como (61) 99999-0000.' };
  if (!EMAIL.test(email)) return { erro: 'Informe um e-mail válido. O recibo do Mercado Pago vai para ele.' };
  if (!NOMES_MODULOS.includes(instrumento)) return { erro: 'Escolha o instrumento.' };
  if (t('autorizo') !== 'Sim') return { erro: 'É preciso aceitar a política de privacidade.' };
  return { dados: { nome, idade, responsavel: idade < 18 ? responsavel : null, whatsapp, email, instrumento, plano } };
}

export async function assinarCadastro(req, env, url) {
  if (Number(req.headers.get('content-length') || 0) > 10000) return json({ ok: false, erro: 'Formulário grande demais.' }, 413);
  const form = await req.formData();
  if (form.get('site')) return json({ ok: true }); // robô
  const { erro, dados } = validarAssinatura(form);
  if (erro) return json({ ok: false, erro }, 400);
  if (!ehProducao(req.url)) return json({ ok: true, previa: true });
  // Mesmo e-mail: retoma o cadastro (quem fechou o checkout sem pagar). Com a assinatura em dia, manda entrar.
  let a = await env.DB.prepare('SELECT a.id, s.valido_ate FROM inscricoes i JOIN alunos a ON a.inscricao_id = i.id LEFT JOIN assinaturas s ON s.aluno_id = a.id WHERE i.email = ?').bind(dados.email).first();
  if (a?.valido_ate && utc(a.valido_ate) > new Date()) return json({ ok: false, erro: 'Esse e-mail já tem assinatura em dia. Entre na área do aluno.' }, 409);
  if (!a) {
    const ins = await env.DB.prepare("INSERT INTO inscricoes (nome, idade, responsavel, whatsapp, email, igreja, instrumento1, tem_instrumento, experiencia, pagamento, autorizo) VALUES (?, ?, ?, ?, ?, '', ?, '', '', ?, 'Sim') RETURNING id")
      .bind(dados.nome, dados.idade, dados.responsavel, dados.whatsapp, dados.email, dados.instrumento, ASSINATURA).first();
    const { results: usados } = await env.DB.prepare('SELECT login FROM alunos').all();
    const [n] = gerarLogins([{ id: ins.id, nome: dados.nome, instrumento1: dados.instrumento }], usados.map((u) => u.login));
    a = await env.DB.prepare('INSERT INTO alunos (inscricao_id, login, modulo) VALUES (?, ?, ?) RETURNING id').bind(n.inscricao_id, n.login, n.modulo).first();
  }
  await env.DB.prepare("INSERT INTO assinaturas (aluno_id, plano) VALUES (?, ?) ON CONFLICT (aluno_id) DO UPDATE SET plano = excluded.plano, atualizado_em = datetime('now')").bind(a.id, dados.plano).run();
  if (!env.MP_ACCESS_TOKEN) return json({ ok: true, semPagamento: true });
  try {
    return json({ ok: true, url: await linkDePagamento(env, { id: a.id, email: dados.email }, dados.plano, url.origin) });
  } catch (e) {
    console.error(e.message);
    return json({ ok: false, erro: 'Não conseguimos abrir o pagamento agora. Tente de novo em alguns minutos.' }, 502);
  }
}

// ---------- Aviso do Mercado Pago (POST /mp/aviso) ----------

// Liberar ou renovar: soma 1 mês (mensal) ou 12 meses (anual) a partir do vencimento, se ainda vale; senão, a partir de agora.
export async function estender(env, alunoId, plano) {
  await env.DB.prepare(`INSERT INTO assinaturas (aluno_id, plano, status, valido_ate) VALUES (?1, ?2, 'ativa', datetime('now', ?3))
    ON CONFLICT (aluno_id) DO UPDATE SET plano = excluded.plano, status = 'ativa', atualizado_em = datetime('now'),
      valido_ate = datetime(CASE WHEN assinaturas.valido_ate > datetime('now') THEN assinaturas.valido_ate ELSE datetime('now') END, ?3)`)
    .bind(alunoId, plano, plano === 'mensal' ? '+1 month' : '+12 months').run();
}

// Grava o pagamento uma vez e, só na primeira, estende o acesso. Valor abaixo do preço do plano não libera.
// shortcut: problemas (aluno excluído, valor baixo) só vão para o log; se aparecerem, criar a lista de avisos como a da Escola (avisos_mp).
// shortcut: quem passa do mensal para o anual continua com a renovação do mensal; cancelar a renovação (como na Escola) quando houver a tela.
async function pago(env, id, ref, valor) {
  if (!ref) return; // sem a nossa referência: venda da Escola (ou de outra loja) na mesma conta do Mercado Pago
  if (!(await env.DB.prepare('SELECT 1 FROM alunos WHERE id = ?').bind(ref.aluno).first())) return console.error(`Pagamento ${id}: o aluno ${ref.aluno} não existe mais.`);
  if (!(Number(valor) + 0.001 >= PRECO[ref.plano])) return console.error(`Pagamento ${id}: valor ${valor} abaixo do plano ${ref.plano}.`);
  const novo = await env.DB.prepare('INSERT INTO pagamentos_mp (id, aluno_id, plano, valor) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING RETURNING id')
    .bind(id, ref.aluno, ref.plano, Number(valor)).first();
  if (novo) await estender(env, ref.aluno, ref.plano);
}

const ID = /^[\w-]{1,64}$/; // o id vai para o caminho da API: só letras, números, _ e -

// Liga o pagamento ao aluno: pela referência dele ou, numa cobrança do mensal, pela assinatura de onde ele veio.
// shortcut: os campos da assinatura no pagamento (metadata.preapproval_id, subscription_id) vêm da Escola, que ainda não viu um pagamento real.
async function refDoPagamento(env, p) {
  const ref = referencia(p.external_reference);
  if (ref) return ref;
  const pre = String(p.metadata?.preapproval_id ?? p.point_of_interaction?.transaction_data?.subscription_id ?? '');
  return ID.test(pre) ? referencia((await mp(env, `/preapproval/${pre}`)).external_reference) : null;
}

// Responde 500 se a API falhar, para o Mercado Pago tentar de novo.
export async function avisoMP(req, env) {
  if (!env.MP_ACCESS_TOKEN) return new Response('ok');
  const url = new URL(req.url), corpo = await req.json().catch(() => ({}));
  const tipo = corpo.type || url.searchParams.get('type') || url.searchParams.get('topic');
  const id = String(corpo.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '');
  if (!ID.test(id)) return new Response('ok');
  try {
    if (tipo === 'payment') {
      const p = await mp(env, `/v1/payments/${id}`);
      if (p.status === 'approved') await pago(env, `pag:${id}`, await refDoPagamento(env, p), p.transaction_amount);
    } else if (tipo === 'subscription_authorized_payment') {
      const a = await mp(env, `/authorized_payments/${id}`);
      if (a.payment?.status === 'approved' && a.payment.id && ID.test(String(a.preapproval_id))) {
        const ref = referencia((await mp(env, `/preapproval/${a.preapproval_id}`)).external_reference);
        // Mesmo id do aviso de pagamento: a cobrança libera uma vez só, venha por onde vier.
        if (ref?.plano === 'mensal') await pago(env, `pag:${a.payment.id}`, ref, a.transaction_amount);
      }
    } else if (tipo === 'subscription_preapproval') {
      const s = await mp(env, `/preapproval/${id}`), ref = referencia(s.external_reference);
      // Autorizada: guarda o id. Cancelada ou pausada: para de renovar, e o acesso vale até o fim do mês pago.
      if (ref && s.status === 'authorized') await env.DB.prepare('UPDATE assinaturas SET mp_assinatura = ? WHERE aluno_id = ?').bind(id, ref.aluno).run();
      else if (ref) await env.DB.prepare('UPDATE assinaturas SET mp_assinatura = NULL WHERE aluno_id = ? AND mp_assinatura = ?').bind(ref.aluno, id).run();
    }
  } catch (e) {
    if (e.status === 404) return new Response('ok'); // id que o Mercado Pago não conhece (aviso falso ou simulação do painel)
    console.error(e.message);
    return new Response('erro', { status: 500 });
  }
  return new Response('ok');
}
