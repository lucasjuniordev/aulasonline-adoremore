// node --test test/worker.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { validar, csv, wa, foneBR, pagamento, isentoAdmin, whatsappAdmin, confirmacao, validarOferta, ofertasHTML, ofertaAdmin, dataBR, quando, painel } from '../src/index.js';

test('domínios antigos redirecionam tudo, menos /admin e /api; /admin sem login vai ao endereço com Access', async () => {
  const env = { ASSETS: { fetch: async () => new Response('site') } };
  const ir = (u, init) => worker.fetch(new Request(u, init), env);
  let r = await ir('https://musica.lucasjrdev.com/ofertar?x=1');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), 'https://aulasonline.adoremore.com.br/ofertar?x=1');
  r = await ir('https://aulasdemusica.lucasjrdev.com/');
  assert.equal(r.headers.get('location'), 'https://aulasonline.adoremore.com.br/');
  assert.equal(await (await ir('https://aulasonline.adoremore.com.br/')).text(), 'site');
  // o painel fica em aulasonline.adoremore.com.br/admin: os domínios antigos mandam para lá
  for (const host of ['musica.lucasjrdev.com', 'aulasdemusica.lucasjrdev.com']) {
    r = await ir(`https://${host}/admin/alunos?ver=1`);
    assert.equal(r.status, 301);
    assert.equal(r.headers.get('location'), 'https://aulasonline.adoremore.com.br/admin/alunos?ver=1');
  }
  assert.equal((await ir('https://aulasonline.adoremore.com.br/admin')).status, 404); // sem JWT do Access
  assert.equal((await ir('https://musica.lucasjrdev.com/admin/excluir', { method: 'POST' })).status, 404); // envio de aba antiga: não redireciona, e sem Access não passa
  assert.equal((await ir('https://musica.lucasjrdev.com/api/oferta')).status, 405); // a /api continua respondendo nos antigos
  assert.equal((await ir('https://previa.example.workers.dev/admin')).status, 404); // prévia não redireciona para produção
});

test('wrangler manda todas as rotas para o Worker (senão os redirecionamentos não rodam)', () => {
  const cfg = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.equal(cfg.assets.run_worker_first, true);
});

const base = {
  nome: 'Ana', idade: '30', whatsapp: '(61) 99999-0000', igreja: 'Igreja Católica',
  instrumento1: 'Violão', instrumento2: 'Bateria', tem_instrumento: 'Sim', experiencia: 'Nunca toquei',
  pagamento: 'Lista de bolsa', autorizo: 'Sim',
};
const fd = (extra = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...base, ...extra })) f.set(k, v);
  return f;
};

test('aceita inscrição completa', () => {
  const { erro, dados } = validar(fd());
  assert.equal(erro, undefined);
  assert.equal(dados.idade, 30);
});

test('menor sem responsável é recusado', () => {
  assert.match(validar(fd({ idade: '12' })).erro, /responsável/);
  assert.match(validar(fd({ idade: '12', responsavel: 'Mãe' })).erro, /de quem é o WhatsApp/);
  assert.equal(validar(fd({ idade: '12', responsavel: 'Mãe', whatsapp_de: 'aluno' })).erro, undefined);
  const adulto = validar(fd({ idade: '30', responsavel: 'Mãe', whatsapp_de: 'aluno' })).dados;
  assert.equal(adulto.responsavel, '');
  assert.equal(adulto.whatsapp_de, '');
});

test('instrumento inválido ou repetido é recusado', () => {
  assert.ok(validar(fd({ instrumento1: 'Flauta' })).erro);
  assert.ok(validar(fd({ instrumento2: 'Violão' })).erro);
  assert.ok(validar(fd({ instrumento1: '', instrumento2: '' })).erro);
});

test('opção fora da lista e igreja "Outra" sem nome são recusadas', () => {
  assert.ok(validar(fd({ pagamento: 'De graça' })).erro);
  assert.ok(validar(fd({ igreja: 'Outra igreja evangélica' })).erro);
  assert.equal(validar(fd({ igreja: 'Outra igreja evangélica', igreja_outra: 'Batista' })).erro, undefined);
});

test('csv neutraliza fórmulas e escapa separador', () => {
  const out = csv([{ id: 1, nome: '=HYPERLINK("x")', obs: 'a;b' }]);
  assert.ok(out.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(out.includes('"a;b"'));
});

test('whatsapp precisa de DDD e no máximo 11 dígitos', () => {
  assert.ok(validar(fd({ whatsapp: '99999-0000' })).erro);
  assert.ok(validar(fd({ whatsapp: '(61) 99999-00001' })).erro);
  assert.equal(validar(fd({ whatsapp: '+55 61 99999-0000' })).erro, undefined);
  assert.equal(validar(fd({ whatsapp: '(61) 3333-0000' })).erro, undefined);
});

test('link do whatsapp põe o 55 e leva a mensagem', () => {
  assert.equal(wa('(61) 99999-0000'), 'https://wa.me/5561999990000');
  assert.equal(wa('+55 61 99999-0000'), 'https://wa.me/5561999990000');
  assert.equal(wa('061 99999-0000'), 'https://wa.me/5561999990000');
  assert.equal(wa('61999990000', 'Olá, Ana!'), 'https://wa.me/5561999990000?text=Ol%C3%A1%2C%20Ana!');
});

test('datas saem no horário de Brasília', () => {
  assert.equal(dataBR('2026-11-20 23:41:05'), '20/11/2026 20:41');
  assert.equal(dataBR('2026-11-21 02:10:00'), '20/11/2026 23:10');
  const agora = new Date('2026-11-21T00:00:00Z'); // 20/11 21:00 em Brasília
  assert.equal(quando('2026-11-20 23:55:00', agora), 'há 5 min');
  assert.equal(quando('2026-11-20 15:00:00', agora), 'hoje, 12:00');
  assert.equal(quando('2026-11-19 22:17:00', agora), 'ontem, 19:17');
  assert.equal(quando('2026-11-10 12:00:00', agora), '10/11, 09:00');
  assert.ok(csv([{ id: 1, criado_em: '2026-11-20 23:41:05', nome: 'Ana' }]).includes('20/11/2026 20:41'));
});

test('painel escapa os dados e tem whatsapp e excluir em cada inscrição', () => {
  const html = painel([{ id: 7, criado_em: '2026-11-20 23:41:05', nome: '<b>Ana</b>', idade: 12, responsavel: 'Maria Souza', whatsapp_de: 'responsavel', whatsapp: '(61) 99999-0000', igreja: 'Igreja Católica', instrumento1: 'Violão', tem_instrumento: 'Sim', experiencia: 'Nunca toquei', pagamento: 'Lista de bolsa', autorizo: 'Sim' }], 'a@b.com');
  assert.ok(!html.includes('<b>Ana</b>'));
  assert.ok(html.includes('https://wa.me/5561999990000?text=Ol%C3%A1%2C%20Maria!'));
  assert.ok(html.includes('name="id" value="7"'));
  assert.ok(html.includes('menor'));
});

test('número aparece formatado no painel', () => {
  assert.equal(foneBR('61988880000'), '(61) 98888-0000');
  assert.equal(foneBR('+55 (61) 3333-0000'), '(61) 3333-0000');
  assert.equal(foneBR('123'), '123');
});

const ana = { nome: 'Ana', idade: 20, whatsapp: '61999990000', igreja: 'Outra', instrumento1: 'Violão', tem_instrumento: 'Sim', experiencia: 'Nunca toquei', autorizo: 'Sim' };

test('painel mostra as parcelas pagas e soma o recebido', () => {
  const html = painel([
    { ...ana, id: 1, criado_em: '2026-11-20 10:00:00', pagamento: 'Sim, me comprometo', pago1_em: '2026-11-21 23:10:00', pago2_em: '2026-12-20 12:00:00' },
    { ...ana, id: 2, criado_em: '2026-11-20 10:00:00', pagamento: 'Sim, me comprometo' },
    { ...ana, id: 3, criado_em: '2026-11-20 10:00:00', pagamento: 'Lista de bolsa' },
  ], 'a@b.com');
  assert.ok(html.includes('<small>R$</small> 100'));
  assert.ok(html.includes('1<small>/2</small>'));
  assert.ok(html.includes('icones.svg#certo"/></svg> 21/11')); // o certo é um ícone, não o caractere
  assert.equal((html.match(/class="parcela" aria-pressed="true"/g) || []).length, 2);
  assert.ok(html.includes('data-entrada="Bolsa"') && html.includes('data-entrada="Pendente"') && html.includes('data-entrada="Paga"'));
  assert.ok(csv([{ id: 1, criado_em: '2026-11-20 10:00:00', pago1_em: '2026-11-21 23:10:00' }]).includes('21/11/2026 20:10'));
});

test('marcar e desmarcar parcela grava na coluna certa', async () => {
  const calls = [];
  const env = { DB: { prepare: (q) => ({ bind: (...a) => { calls.push([q, a]); return { first: async () => ({ pago_em: a[0] ? '2026-11-22 00:40:00' : null }) }; } }) } };
  const origin = 'https://aulasonline.adoremore.com.br';
  const pedido = (pago, origem = origin) => {
    const f = new FormData(); f.set('id', '7'); f.set('parcela', '2'); f.set('pago', pago);
    return new Request(origin + '/admin/pagamento', { method: 'POST', body: f, headers: { origin: origem, accept: 'application/json' } });
  };
  let r = await pagamento(pedido('1'), env, new URL(origin + '/admin/pagamento'));
  assert.deepEqual(await r.json(), { ok: true, pago_em: '2026-11-22 00:40:00', pago_em_br: '21/11/2026 21:40' });
  assert.match(calls[0][0], /SET pago2_em = /);
  assert.deepEqual(calls[0][1], [1, 7]);
  r = await pagamento(pedido('0'), env, new URL(origin + '/admin/pagamento'));
  assert.equal((await r.json()).pago_em, null);
  r = await pagamento(pedido('1', 'https://malicioso.com'), env, new URL(origin + '/admin/pagamento'));
  assert.equal(r.status, 403);
  assert.equal(calls.length, 2);
});

test('confirmação de pagamento: meses pagos, aula e instrumento', () => {
  const heitor = { nome: 'Heitor Rafael', tem_instrumento: 'Sim' };
  const m1 = confirmacao(heitor, 1);
  assert.ok(m1.startsWith('Olá, Heitor!\nConfirmamos o pagamento da entrada (R$ 50) das aulas de música.'));
  assert.ok(m1.includes('*Vaga confirmada:* 1º mês'));
  assert.ok(!/[\u2600-\u27BF\uD800-\uDFFF]/.test(m1));
  assert.ok(m1.includes('todo sábado, das 16h às 17h') && m1.includes('*Instrumento:* leve o seu, as aulas têm teoria e também prática.'));
  assert.ok(confirmacao({ ...heitor, pago1_em: 'x' }, 2).includes('*Vaga confirmada:* 1º e 2º mês'));
  assert.ok(confirmacao({ ...heitor, pago1_em: 'x', pago2_em: 'y' }, 3).includes('os 3 meses do plano'));
  const bia = confirmacao({ nome: 'Bia Lima', responsavel: 'Maria Lima', whatsapp_de: 'responsavel', tem_instrumento: 'Não' }, 1);
  assert.ok(bia.startsWith('Olá, Maria!') && bia.includes('aulas de música de Bia.') && bia.includes('Bia começa pela teoria'));
  const html = painel([{ id: 1, criado_em: '2026-11-20 10:00:00', nome: 'Heitor Rafael', idade: 20, whatsapp: '61999990000', pagamento: 'Sim, me comprometo', pago1_em: '2026-11-21 23:10:00' }], 'a@b.com');
  assert.ok(html.includes('Avisar Heitor: entrada paga'));
  assert.ok(html.includes('https://wa.me/5561999990000?text=Ol%C3%A1%2C%20Heitor!%0AConfirmamos'));
});

const oferta = (o = {}) => { const f = new FormData(); for (const [k, v] of Object.entries({ nome: 'Carlos', whatsapp: '(61) 98888-0000', valor: '150', destino: 'Fundo de bolsas', ...o })) f.set(k, v); return f; };

test('oferta de bolsa: valores, destino e aluno', () => {
  assert.equal(validarOferta(oferta()).dados.valor, 150);
  assert.equal(validarOferta(oferta({ valor: 'outro', valor_outro: '80' })).dados.valor, 80);
  assert.ok(validarOferta(oferta({ valor: 'outro', valor_outro: '5' })).erro);
  assert.ok(validarOferta(oferta({ valor: '' })).erro);
  assert.ok(validarOferta(oferta({ destino: 'Aluno específico' })).erro);
  assert.equal(validarOferta(oferta({ destino: 'Aluno específico', aluno: 'Heitor' })).dados.aluno, 'Heitor');
  assert.equal(validarOferta(oferta({ aluno: 'Heitor' })).dados.aluno, '');
  assert.ok(validarOferta(oferta({ whatsapp: '9999' })).erro);
  assert.equal(validarOferta(oferta({ anonimo: 'Sim' })).dados.anonimo, 'Sim');
});

test('painel soma ofertas e mostra pedidos de bolsa', () => {
  const html = ofertasHTML([
    { id: 1, criado_em: '2026-11-22 01:00:00', nome: 'Carlos <x>', whatsapp: '61988880000', valor: 150, destino: 'Fundo de bolsas', recebida_em: '2026-11-22 02:00:00' },
    { id: 2, criado_em: '2026-11-22 01:00:00', nome: 'Ana', whatsapp: '61977770000', valor: 50, destino: 'Aluno específico', aluno: 'Heitor', anonimo: 'Sim' },
  ], [{ pagamento: 'Lista de bolsa' }, { pagamento: 'Sim, me comprometo' }]);
  assert.ok(html.includes('R$ 200') && html.includes('R$ 150'));
  assert.ok(html.includes('1<small> (R$ 150)</small>'));
  assert.ok(html.includes('aluno <b>Heitor</b>') && html.includes('anônimo para o aluno'));
  assert.ok(!html.includes('Carlos <x>'));
  assert.ok(html.includes('a%20bolsa%20de%20Heitor'));
});

test('ações da oferta no painel exigem origem do próprio painel', async () => {
  const calls = [];
  const env = { DB: { prepare: (q) => ({ bind: (...a) => { calls.push([q, a]); return { first: async () => ({ nome: 'Ana' }) }; } }) } };
  const origin = 'https://aulasonline.adoremore.com.br';
  const pedido = (acao, origem = origin) => { const f = new FormData(); f.set('id', '2'); f.set('acao', acao); return new Request(origin + '/admin/oferta', { method: 'POST', body: f, headers: { origin: origem } }); };
  let r = await ofertaAdmin(pedido('recebida'), env, new URL(origin + '/admin/oferta'));
  assert.equal(r.status, 303);
  assert.match(calls[0][0], /SET recebida_em = datetime/);
  r = await ofertaAdmin(pedido('excluir'), env, new URL(origin + '/admin/oferta'));
  assert.match(calls[1][0], /DELETE FROM ofertas/);
  r = await ofertaAdmin(pedido('excluir', 'https://x.com'), env, new URL(origin + '/admin/oferta'));
  assert.equal(r.status, 403);
  assert.equal(calls.length, 2);
});

test('menor: a mensagem fala com quem é dono do WhatsApp', () => {
  const aline = { nome: 'Aline Souza', idade: 15, responsavel: 'Odete Souza', tem_instrumento: 'Sim' };
  const propria = confirmacao({ ...aline, whatsapp_de: 'aluno' }, 1);
  assert.ok(propria.startsWith('Olá, Aline!\nConfirmamos o pagamento da entrada (R$ 50) das aulas de música.\n'));
  assert.ok(propria.includes('leve o seu') && !propria.includes('Odete'));
  const resp = confirmacao({ ...aline, whatsapp_de: 'responsavel' }, 1);
  assert.ok(resp.startsWith('Olá, Odete!') && resp.includes('de Aline.'));
  const antiga = confirmacao(aline, 1);
  assert.ok(antiga.startsWith('Olá!\n') && antiga.includes('de Aline.') && !antiga.includes('Odete'));
  const html = painel([{ ...aline, id: 5, criado_em: '2026-11-22 10:00:00', whatsapp: '61999990000', pagamento: 'Sim, me comprometo', pago1_em: '2026-11-22 12:00:00' }], 'a@b.com');
  assert.ok(html.includes('action="/admin/whatsapp-de"') && html.includes('não informado'));
  assert.ok(html.includes('Avisar Aline: entrada paga'));
});

test('isento e acesso privilegiado não pagam parcelas; privilegiado não ocupa vaga; o formulário público não aceita nenhum dos dois', () => {
  const base = { criado_em: '2026-11-30 18:00:00', idade: 60, whatsapp: '(61) 99999-2222', igreja: 'Igreja Metodista no Setor QI', instrumento1: 'Violão', tem_instrumento: 'Não', experiencia: 'Nunca toquei', autorizo: 'Sim' };
  const html = painel([{ ...base, id: 1, nome: 'Nelson Nunes Morais', pagamento: 'Acesso privilegiado' }, { ...base, id: 3, nome: 'Bia Isenta', pagamento: 'Isento' }, { ...base, id: 2, nome: 'Outra Pessoa', pagamento: 'Sim, me comprometo' }], 'c@example.com');
  assert.ok(html.includes('Acesso privilegiado: usa a área do aluno') && html.includes('Isento: vem às aulas'));
  assert.ok(html.includes('2<small>/40</small>'), 'privilegiado fora das vagas, isento dentro');
  assert.ok(html.includes('data-entrada="Isento"'));
  assert.ok(html.includes('0<small>/1</small>'), 'só a outra pessoa entra em entradas pagas');
  assert.equal((html.match(/<form method="post" action="\/admin\/pagamento"/g) || []).length, 3, 'só 3 parcelas, da outra pessoa');
  const f = new FormData();
  for (const [k, v] of Object.entries({ nome: 'Teste Isento', idade: '30', whatsapp: '61999990000', igreja: 'Nenhuma igreja', instrumento1: 'Violão', tem_instrumento: 'Não', experiencia: 'Nunca toquei', pagamento: 'Isento (família)', autorizo: 'Sim' })) f.set(k, v);
  assert.ok(validar(f).erro || validar(f).erros, 'o público não pode se marcar como isento');
});

test('isentar e voltar a cobrar mudam a escolha de pagamento', async () => {
  const calls = [];
  const env = { DB: { prepare: (q) => ({ bind: (...a) => { calls.push([q, a]); return { first: async () => ({ nome: 'Nelson Nunes Morais' }) }; } }) } };
  const origin = 'https://aulasonline.adoremore.com.br';
  const pedido = (isento, origem = origin) => {
    const f = new FormData(); f.set('id', '29'); f.set('isento', isento);
    return new Request(origin + '/admin/isento', { method: 'POST', body: f, headers: { origin: origem } });
  };
  let r = await isentoAdmin(pedido('1'), env, new URL(origin + '/admin/isento'));
  assert.equal(r.status, 303);
  assert.deepEqual(calls[0][1], ['Isento', 29]);
  assert.match(decodeURIComponent(r.headers.get('location')), /está isento das parcelas/);
  r = await isentoAdmin(pedido('0'), env, new URL(origin + '/admin/isento'));
  assert.deepEqual(calls[1][1], ['Sim, me comprometo', 29]);
  r = await isentoAdmin(pedido('1', 'https://malicioso.com'), env, new URL(origin + '/admin/isento'));
  assert.equal(r.status, 403);
  assert.equal(calls.length, 2);
  const html = painel([{ id: 3, criado_em: '2026-11-30 18:00:00', nome: 'Fulano', idade: 30, whatsapp: '61999990000', igreja: 'X', instrumento1: 'Violão', tem_instrumento: 'Não', experiencia: 'Nunca toquei', pagamento: 'Sim, me comprometo', autorizo: 'Sim' }], 'c@example.com');
  assert.ok(html.includes('action="/admin/isento"') && html.includes('Isentar de pagamento'));
});

test('página que não existe: a 404 do site com status 404; endereço com maiúscula vai para minúsculas', async () => {
  const { readFileSync } = await import('node:fs');
  const env = { ASSETS: { fetch: async (r) => {
    const p = new URL(r.url).pathname;
    if (p === '/404.html') return new Response(readFileSync('public/404.html'), { headers: { 'content-type': 'text/html' } });
    if (p === '/aulas') return new Response('aulas', { headers: { 'content-type': 'text/html' } });
    return new Response(null, { status: 404 });
  } } };
  const html = { accept: 'text/html,application/xhtml+xml' };
  const nada = await worker.fetch(new Request('https://aulasonline.adoremore.com.br/pagina-x', { headers: html }), env);
  assert.equal(nada.status, 404);
  const t = await nada.text();
  assert.match(t, /Essa página não existe/);
  assert.match(t, /href="\/aulas"/);
  assert.equal(nada.headers.get('x-robots-tag'), 'noindex');
  const maiuscula = await worker.fetch(new Request('https://aulasonline.adoremore.com.br/Aulas', { headers: html }), env);
  assert.equal(maiuscula.status, 301);
  assert.equal(new URL(maiuscula.headers.get('location')).pathname, '/aulas');
  // Arquivo (não página) que não existe continua 404 sem a página
  const img = await worker.fetch(new Request('https://aulasonline.adoremore.com.br/img/nada.png', { headers: { accept: 'image/*' } }), env);
  assert.equal(img.status, 404);
  assert.equal(await img.text(), '');
});

test('coordenação corrige o WhatsApp de uma inscrição; sem senha própria, as sessões antigas caem', async () => {
  const calls = [];
  const env = { DB: { prepare: (q) => ({ bind: (...a) => { calls.push([q, a]); return { first: async () => ({ nome: 'Fulano' }), run: async () => ({}) }; } }) } };
  const origin = 'https://aulasonline.adoremore.com.br';
  const u = new URL(origin + '/admin/whatsapp');
  const pedido = (num, origem = origin) => {
    const f = new FormData(); f.set('id', '7'); f.set('whatsapp', num);
    return new Request(u, { method: 'POST', body: f, headers: { origin: origem } });
  };
  let r = await whatsappAdmin(pedido('+55 (61) 98888-1234'), env, u);
  assert.equal(r.status, 303);
  assert.deepEqual(calls[0][1], ['61988881234', 7]);
  assert.match(calls[1][0], /senha_versao = senha_versao \+ 1 .*senha_hash IS NULL/);
  assert.match(decodeURIComponent(r.headers.get('location')), /agora é \(61\) 98888-1234.*#insc-7$/);
  r = await whatsappAdmin(pedido('9888'), env, u);
  assert.match(decodeURIComponent(r.headers.get('location')), /com DDD/);
  r = await whatsappAdmin(pedido('61988881234', 'https://malicioso.com'), env, u);
  assert.equal(r.status, 403);
  r = await whatsappAdmin(pedido('61988881234', 'https://previa.example.workers.dev'), env, new URL('https://previa.example.workers.dev/admin/whatsapp'));
  assert.match(decodeURIComponent(r.headers.get('location')), /Prévia: nada foi salvo/);
  assert.equal(calls.length, 2, 'formato inválido, outra origem e prévia não gravam');
  const html = painel([{ id: 7, criado_em: '2026-11-30 18:00:00', nome: 'Fulano', idade: 30, whatsapp: '61999990000', igreja: 'X', instrumento1: 'Violão', tem_instrumento: 'Não', experiencia: 'Nunca toquei', pagamento: 'Sim, me comprometo', autorizo: 'Sim' }], 'c@example.com');
  assert.ok(html.includes('action="/admin/whatsapp"') && html.includes('value="(61) 99999-0000"'));
});

test('mensagem de inscrição: acesso privilegiado (fora da turma) não recebe o link do grupo da turma', { skip: !(await import('../src/index.js')).GRUPO_WHATSAPP }, () => {
  const base = { criado_em: '2026-11-30 18:00:00', idade: 30, whatsapp: '61999990000', igreja: 'X', instrumento1: 'Violão', tem_instrumento: 'Não', experiencia: 'Nunca toquei', autorizo: 'Sim' };
  const grupo = (pagamento) => painel([{ ...base, id: 1, nome: 'Fulano', pagamento }], 'c@example.com').split('chat.whatsapp.com').length - 1;
  assert.ok(grupo('Sim, me comprometo') > grupo('Acesso privilegiado'));
  assert.ok(grupo('Isento') > grupo('Acesso privilegiado')); // isento vem às aulas: recebe
});
