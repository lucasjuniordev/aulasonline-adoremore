// node --test test/  (usa o SQLite do Node como D1 de mentira, com as migrations de verdade)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.js';
import { gerarLogins, senhaConfere, hashSenha, criarAcessos, corrigir } from '../src/aluno.js';
import { sabadoDe, aulasAte, rotasAdminAlunos, mensagemAcesso } from '../src/admin-alunos.js';
import { MODULOS, NOMES_MODULOS, exerciciosDo, provaDo, conteudoDo } from '../src/conteudo.js';
import { liberarProvas, provasLiberadas } from '../src/liberadas.js';

// Professores dos testes já criaram a senha (o 1º acesso que obriga a criar é testado à parte).
async function profsComSenha(env) {
  for (const p of env.DB.db.prepare('SELECT id, telefone FROM professores WHERE senha_hash IS NULL').all()) {
    env.DB.db.prepare('UPDATE professores SET senha_hash = ? WHERE id = ?').run(await hashSenha(String(p.telefone).replace(/\D/g, '')), p.id);
  }
  // Como a coordenação faria em /admin/alunos: marca para cada professor os alunos ainda sem professor dos instrumentos dele.
  for (const p of env.DB.db.prepare('SELECT id, instrumentos FROM professores').all()) {
    for (const m of JSON.parse(p.instrumentos)) env.DB.db.prepare('UPDATE alunos SET professor_id = ? WHERE professor_id IS NULL AND modulo = ?').run(p.id, m);
  }
}

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  const pasta = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(pasta).sort()) db.exec(readFileSync(new URL(f, pasta), 'utf8'));
  const prepare = (sql) => {
    let args = [];
    const st = {
      bind: (...a) => { args = a; return st; },
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args).map((r) => ({ ...r })) }),
      run: async () => { const x = db.prepare(sql).run(...args); return { meta: { changes: x.changes, last_row_id: Number(x.lastInsertRowid) } }; },
    };
    return st;
  };
  return { prepare, batch: async (sts) => Promise.all(sts.map((s) => s.run())), db };
}

const INSC = `INSERT INTO inscricoes (nome, idade, responsavel, whatsapp, igreja, instrumento1, tem_instrumento, experiencia, pagamento, autorizo, whatsapp_de) VALUES (?, ?, ?, ?, 'Igreja Católica', ?, 'Sim', 'Nunca toquei', 'Sim, me comprometo', 'Sim', ?)`;
function ambiente() {
  const DB = d1();
  DB.db.prepare(INSC).run('Heitor Rafael Fernandes Almeida', 11, 'Mãe do Heitor', '(61) 98888-7777', 'Violão', 'responsavel');
  DB.db.prepare(INSC).run('Lívia Martins Gomes Da Costa', 21, null, '61 99999-0000', 'Teclado', null);
  DB.db.prepare(INSC).run('Maria fernanda nunes da Costa', 8, 'Pai', '+55 61 97777-1111', 'Bateria', 'responsavel');
  return { DB, ASSETS: { fetch: async () => new Response('site') } };
}
const PROD = 'https://aulasonline.adoremore.com.br';
const PREVIA = 'https://area-do-aluno-aulas-musica-metodista.exemplo.workers.dev';
const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) for (const x of [].concat(v)) f.append(k, x); return f; };
const ir = (env, url, { metodo = 'GET', dados, cookie = '', json = false } = {}) => worker.fetch(new Request(url, {
  method: metodo, body: dados ? form(dados) : undefined,
  headers: { origin: new URL(url).origin, ...(cookie ? { cookie } : {}), ...(json ? { accept: 'application/json' } : {}) },
}), env);
const cookieDe = (r) => (r.headers.get('set-cookie') || '').split(';')[0];
async function entrar(env, base, login, senha, { primeiroAcesso = false } = {}) {
  const r = await ir(env, `${base}/aluno/entrar`, { metodo: 'POST', dados: { login, senha } });
  // Nos testes que não são do primeiro acesso, o login com nome já foi confirmado.
  if (!primeiroAcesso) env.DB.db.prepare("UPDATE alunos SET acesso_criado_em = '2026-11-28 12:00:00' WHERE acesso_criado_em IS NULL").run();
  return { r, cookie: cookieDe(r) };
}

test('logins nome.sobrenome sem acento, pulando "da/de/dos" e resolvendo repetidos', () => {
  const l = gerarLogins([
    { id: 1, nome: 'Heitor Rafael Fernandes Almeida', instrumento1: 'Violão' },
    { id: 2, nome: 'Maria fernanda nunes da Costa', instrumento1: 'Teclado' },
    { id: 3, nome: 'CLOVIS DO AMPARO BARBOSA', instrumento1: 'Flauta' },
    { id: 4, nome: 'Maria Clara Costa', instrumento1: 'Baixo' },
    { id: 5, nome: 'Maria Costa', instrumento1: 'Baixo' },
    { id: 6, nome: 'Fábio Tavares', instrumento1: 'Teclado' },
  ], ['fabio.tavares']);
  assert.deepEqual(l.map((x) => x.login), ['heitor.almeida', 'maria.costa', 'clovis.barbosa', 'maria.clara.costa', 'maria.costa2', 'fabio.tavares2']);
  assert.equal(l[2].modulo, 'Violão'); // instrumento desconhecido cai no primeiro módulo
  assert.equal(l[1].modulo, 'Teclado');
});

test('senha: WhatsApp com ou sem máscara; depois de trocada, só a nova', async () => {
  const a = { whatsapp: '(61) 98888-7777', senha_hash: null };
  assert.ok(await senhaConfere(a, '61988887777'));
  assert.ok(await senhaConfere(a, '(61) 98888-7777'));
  assert.ok(await senhaConfere(a, '+55 61 98888-7777'));
  assert.ok(!(await senhaConfere(a, '988887777'))); // sem DDD não vale
  assert.ok(!(await senhaConfere(a, '')));
  const b = { ...a, senha_hash: await hashSenha('violao123') };
  assert.ok(await senhaConfere(b, 'violao123'));
  assert.ok(!(await senhaConfere(b, '61988887777')));
});

test('cada módulo tem aulas, exercícios e provas com ids únicos e gabarito válido', () => {
  const ids = new Set();
  for (const m of NOMES_MODULOS) {
    assert.ok(MODULOS[m].aulas.length && MODULOS[m].provas.length, m);
    for (const e of exerciciosDo(m)) if (!e.id.startsWith('teoria')) { assert.ok(!ids.has(e.id), e.id); ids.add(e.id); }
    for (const p of MODULOS[m].provas) for (const q of p.perguntas) assert.ok(q.certa >= 0 && q.certa < q.opcoes.length, q.p);
  }
  assert.deepEqual(NOMES_MODULOS, ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Bateria']);
});

test('aluno entra, vê o módulo, marca exercício, faz prova e troca a senha', async () => {
  const env = ambiente();
  assert.equal(await criarAcessos(env), 3);
  assert.equal(await criarAcessos(env), 0); // não duplica
  const { r, cookie } = await entrar(env, PROD, 'Heitor.Almeida ', '61988887777');
  assert.equal(r.status, 303);
  assert.match(r.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  let pag = await (await ir(env, `${PROD}/aluno`, { cookie })).text();
  assert.match(pag, /Violão/);
  assert.match(pag, /Teoria musical/);
  // exercício
  let j = await (await ir(env, `${PROD}/aluno/progresso`, { metodo: 'POST', dados: { item: 'violao-1-postura', feito: '1' }, cookie, json: true })).json();
  assert.deepEqual(j, { ok: true, feito: true });
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM progresso').get().n, 1);
  j = await (await ir(env, `${PROD}/aluno/progresso`, { metodo: 'POST', dados: { item: 'nao-existe', feito: '1' }, cookie, json: true })).json();
  assert.equal(j.ok, false);
  // prova: o gabarito não vai para a página antes de entregar
  const prova = provaDo('Violão', 'violao-p1');
  // sem liberar, a prova não aparece na aba nem abre pelo link
  assert.match(await (await ir(env, `${PROD}/aluno/provas`, { cookie })).text(), /Nenhuma prova por enquanto/);
  const bloqueada = await ir(env, `${PROD}/aluno/prova/violao-p1`, { cookie });
  assert.equal(bloqueada.status, 303);
  assert.match(decodeURIComponent(bloqueada.headers.get('location')), /ainda não foi liberada/);
  await liberarProvas(env, ['violao-p1']);
  const aba = await (await ir(env, `${PROD}/aluno/provas`, { cookie })).text();
  assert.ok(aba.includes(prova.titulo) && !aba.includes('Prova 2: aula 1'));
  pag = await (await ir(env, `${PROD}/aluno/prova/violao-p1`, { cookie })).text();
  assert.doesNotMatch(pag, /Eu Amo Deus, Graças, Bendito Eterno"\./);
  assert.doesNotMatch(pag, /opcao--certa/);
  const respostas = Object.fromEntries(prova.perguntas.map((q, i) => [`q${i}`, String(i === 0 ? (q.certa + 1) % q.opcoes.length : q.certa)]));
  pag = await (await ir(env, `${PROD}/aluno/prova/violao-p1`, { metodo: 'POST', dados: respostas, cookie })).text();
  assert.match(pag, new RegExp(`${prova.perguntas.length - 1}<small>/${prova.perguntas.length}`));
  assert.equal(env.DB.db.prepare('SELECT acertos FROM provas').get().acertos, prova.perguntas.length - 1);
  // prova de outro módulo não abre
  assert.equal((await ir(env, `${PROD}/aluno/prova/bateria-p1`, { cookie })).status, 303);
  // troca de senha derruba a sessão antiga e devolve uma nova
  const t = await ir(env, `${PROD}/aluno/senha`, { metodo: 'POST', dados: { atual: '61988887777', nova: 'musica2026', repete: 'musica2026' }, cookie });
  assert.match(t.headers.get('location'), /Senha%20trocada/);
  assert.equal((await ir(env, `${PROD}/aluno`, { cookie })).status, 303);
  assert.equal((await ir(env, `${PROD}/aluno`, { cookie: cookieDe(t) })).status, 200);
  assert.equal((await entrar(env, PROD, 'heitor.almeida', '61988887777')).r.status, 401);
  assert.equal((await entrar(env, PROD, 'heitor.almeida', 'musica2026')).r.status, 303);
});

test('sem login, cookie adulterado ou senha errada: não entra; 5 erros bloqueiam', async () => {
  const env = ambiente();
  await criarAcessos(env);
  assert.equal((await ir(env, `${PROD}/aluno`)).headers.get('location'), `${PROD}/aluno/entrar`);
  const { cookie } = await entrar(env, PROD, 'livia.costa', '61999990000');
  const [nome, valor] = cookie.split('=');
  const partes = valor.split('.');
  partes[0] = '1'; // tenta virar outro aluno
  assert.equal((await ir(env, `${PROD}/aluno`, { cookie: `${nome}=${partes.join('.')}` })).status, 303);
  for (let i = 0; i < 5; i++) assert.equal((await entrar(env, PROD, 'livia.costa', '00000000000')).r.status, 401);
  assert.equal((await entrar(env, PROD, 'livia.costa', '61999990000')).r.status, 429);
  // pedido de outro site é recusado
  const r = await worker.fetch(new Request(`${PROD}/aluno/entrar`, { method: 'POST', body: form({ login: 'maria.costa', senha: '61977771111' }), headers: { origin: 'https://golpe.example' } }), env);
  assert.equal(r.status, 403);
});

test('prévia de PR: entra, mas não grava progresso, prova nem bloqueio', async () => {
  const env = ambiente();
  await criarAcessos(env);
  for (let i = 0; i < 6; i++) await entrar(env, PREVIA, 'maria.costa', 'errada');
  const { r, cookie } = await entrar(env, PREVIA, 'maria.costa', '61977771111');
  assert.equal(r.status, 303);
  const j = await (await ir(env, `${PREVIA}/aluno/progresso`, { metodo: 'POST', dados: { item: 'bateria-1-pegada', feito: '1' }, cookie, json: true })).json();
  assert.match(j.aviso, /Prévia/);
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM progresso').get().n, 0);
  assert.equal(env.DB.db.prepare("SELECT falhas FROM alunos WHERE login = 'maria.costa'").get().falhas, 0);
  assert.match(await (await ir(env, `${PREVIA}/aluno/ferramentas`, { cookie })).text(), /Groove e metrônomo/); // na Bateria, o metrônomo é uma aba do Groove
});

test('domínios antigos mandam /aluno para o novo; arquivos da área do aluno são estáticos', async () => {
  const env = ambiente();
  const r = await ir(env, 'https://musica.lucasjrdev.com/aluno/entrar');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), `${PROD}/aluno/entrar`);
  assert.equal(await (await ir(env, `${PROD}/aluno/aluno.css`)).text(), 'site');
  assert.equal((await ir(env, `${PROD}/aluno/entrar`)).status, 200);
});

test('sábados das aulas e chamada no painel', async () => {
  assert.equal(sabadoDe('2026-11-28'), '2026-11-28');
  assert.equal(sabadoDe('2026-12-04'), '2026-11-28'); // sexta
  assert.equal(sabadoDe('2026-11-29'), '2026-11-28'); // domingo
  assert.deepEqual(aulasAte('2026-12-12'), ['2026-12-12', '2026-12-05', '2026-11-28']);
  assert.deepEqual(aulasAte('2026-11-20'), ['2026-11-28']);

  const env = ambiente();
  await criarAcessos(env);
  // o /admin/presenca só abre com o Access
  assert.equal((await ir(env, 'https://aulasonline.adoremore.com.br/admin/presenca')).status, 404);
  // daqui em diante, chama as rotas direto (o index.js já conferiu o Access)
  const admin = (caminho, o = {}) => {
    const url = new URL(`https://musica.lucasjrdev.com${caminho}`);
    return rotasAdminAlunos(new Request(url, { method: o.dados ? 'POST' : 'GET', body: o.dados ? form(o.dados) : undefined, headers: { origin: url.origin, ...(o.json ? { accept: 'application/json' } : {}) } }), env, url);
  };
  const html = await (await admin('/admin/presenca?data=2026-11-28')).text();
  assert.match(html, /Heitor Rafael Fernandes Almeida/);
  assert.match(html, /Sem marcar/);
  const heitor = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'heitor.almeida'").get().id;
  let j = await (await admin('/admin/presenca', { dados: { aluno: heitor, data: '2026-11-28', status: 'presente' }, json: true })).json();
  assert.deepEqual(j, { ok: true, status: 'presente' });
  j = await (await admin('/admin/presenca', { dados: { aluno: heitor, data: '2026-11-27', status: 'presente' }, json: true })).json();
  assert.equal(j.ok, false); // sexta-feira não é dia de aula
  const r = await admin('/admin/presenca/resto', { dados: { data: '2026-11-28' } });
  assert.match(decodeURIComponent(r.headers.get('location')), /2 faltas marcadas/);
  assert.deepEqual(env.DB.db.prepare('SELECT status, count(*) n FROM presencas GROUP BY status ORDER BY status').all().map((x) => [x.status, x.n]), [['falta', 2], ['presente', 1]]);
  // o aluno vê a presença dele
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  assert.match(await (await ir(env, `${PROD}/aluno/conta`, { cookie })).text(), /<b class="num">1\/1<\/b><span>presença<\/span>/);
  // trocar módulo e mensagem do acesso
  await admin('/admin/alunos/modulo', { dados: { id: heitor, modulo: 'Guitarra' } });
  const a = env.DB.db.prepare("SELECT a.*, i.nome, i.responsavel, i.whatsapp_de FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id WHERE a.id = ?").get(heitor);
  assert.equal(a.modulo, 'Guitarra');
  const msg = mensagemAcesso(a);
  assert.match(msg, /^Olá, Mãe!/); // o WhatsApp é do responsável
  assert.match(msg, /A área do aluno de Heitor/);
  assert.match(msg, /\*Login:\* heitor\.almeida/);
  assert.doesNotMatch(msg, /\p{Extended_Pictographic}/u);
  // toda ferramenta de todo módulo tem nome na mensagem (antes saía "undefined" no violão e na bateria)
  for (const modulo of NOMES_MODULOS) assert.doesNotMatch(mensagemAcesso({ ...a, modulo }), /undefined|como \./, modulo);
  assert.match(mensagemAcesso({ ...a, senha_hash: 'x' }), /a que Heitor criou/); // falando com o responsável
  assert.match(await (await admin('/admin/alunos')).text(), /heitor\.almeida/);
});

test('corrigir: pergunta em branco conta como errada', () => {
  const prova = provaDo('Teclado', 'teclado-p1');
  const f = new FormData();
  f.set('q0', String(prova.perguntas[0].certa));
  const r = corrigir(prova, f);
  assert.equal(r.acertos, 1);
  assert.equal(r.respostas[1], null);
});

test('aula de sábado: todo módulo tem a aula 1; abre o resumo para quem foi e o completo para quem faltou', async () => {
  const { encontrosDo } = await import('../src/encontros.js');
  const { encontrosHTML } = await import('../src/aluno.js');
  for (const m of NOMES_MODULOS) {
    const [a1] = encontrosDo(m);
    assert.equal(a1?.data, '2026-11-28', m);
    assert.ok(a1.resumo.length >= 5 && a1.completo.length >= 5 && a1.treino, m);
    for (const i of a1.resumo) assert.ok(i.rotulo && i.destaque && i.texto && i.texto.length < 120, `${m}: insight curto (${i.rotulo})`);
    assert.doesNotMatch(JSON.stringify(a1.completo), /semínima|colcheia|semibreve/i, `${m}: figuras rítmicas não foram dadas`);
  }
  const painel = (st) => {
    const h = encontrosHTML('Violão', st ? { '2026-11-28': st } : {});
    return { resumo: !/id="enc-aula-2026-11-28-r"[^>]*hidden/.test(h), completo: !/id="enc-aula-2026-11-28-c"[^>]*hidden/.test(h) };
  };
  assert.deepEqual(painel('presente'), { resumo: true, completo: false });
  assert.deepEqual(painel('falta'), { resumo: false, completo: true });
  assert.deepEqual(painel('justificada'), { resumo: false, completo: true });
  assert.deepEqual(painel(null), { resumo: true, completo: false });

  const env = ambiente();
  await criarAcessos(env);
  const livia = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'livia.costa'").get().id;
  env.DB.db.prepare("INSERT INTO presencas (aluno_id, data, status) VALUES (?, '2026-11-28', 'falta')").run(livia);
  const { cookie } = await entrar(env, PROD, 'livia.costa', '61999990000');
  const pag = await (await ir(env, `${PROD}/aluno`, { cookie })).text();
  assert.match(pag, /Você não veio nesta aula/);
  assert.match(pag, /esquerda do grupo de 2 pretas/);
  assert.match(pag, /class="insight insight--/);
  assert.match(pag, /class="bloco bloco--/);
});

test('admin/conteudo: vê as páginas do aluno de qualquer módulo, com gabarito e sem gravar', async () => {
  const env = ambiente();
  assert.equal((await ir(env, 'https://aulasonline.adoremore.com.br/admin/conteudo')).status, 404); // só com o Access
  const admin = async (caminho) => {
    const url = new URL(`https://musica.lucasjrdev.com${caminho}`);
    return rotasAdminAlunos(new Request(url), env, url);
  };
  let h = await (await admin('/admin/conteudo?modulo=Teclado')).text();
  assert.match(h, /Modo revisão/);
  assert.match(h, /<h1>Teclado<\/h1>/);
  assert.match(h, /Aulas de sábado/);
  assert.match(h, /href="\/admin\/conteudo\/provas\?modulo=Teclado"/);
  assert.doesNotMatch(h, /href="\/aluno\/conta/); // sem a aba Eu
  assert.match(h, /class="exercicio" aria-pressed="false" disabled/);
  h = await (await admin('/admin/conteudo/prova/teclado-p1?modulo=Teclado')).text();
  assert.match(h, /Gabarito/);
  assert.equal((h.match(/opcao--certa/g) || []).length, provaDo('Teclado', 'teclado-p1').perguntas.length);
  assert.doesNotMatch(h, /Entregar prova/);
  assert.match(await (await admin('/admin/conteudo/ferramentas?modulo=Baixo')).text(), /<h3 class="notas__sub">No braço<\/h3>/);
  assert.match(await (await admin('/admin/conteudo?modulo=Flauta')).text(), /<h1>Violão<\/h1>/); // módulo inválido cai no primeiro
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM progresso').get().n, 0);
});

test('calendário: sábados de 2026 e 2027, aula cancelada ou online, e o aviso para o aluno', async () => {
  const { todosSabados, FIM_AULAS, proximaAula, ehSabadoDoCurso, mensagemAviso } = await import('../src/calendario.js');
  const { proximaHTML } = await import('../src/aluno.js');
  const sab = todosSabados();
  assert.equal(sab[0], '2026-11-28');
  assert.equal(sab.at(-1), FIM_AULAS);
  assert.equal(sab.length, 57); // 5 sábados em 2026 + 52 em 2027
  assert.ok(sab.every((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 6));
  assert.ok(!ehSabadoDoCurso('2026-12-04') && !ehSabadoDoCurso('2028-01-01') && ehSabadoDoCurso('2027-06-12'));

  const dias = { '2026-12-05': { tipo: 'cancelada', motivo: 'Evento na igreja' }, '2026-12-12': { tipo: 'online', link: 'https://meet.google.com/abc-defg-hij' } };
  assert.deepEqual(proximaAula('2026-12-01', dias).proxima, '2026-12-12'); // pula a cancelada
  let h = proximaHTML('2026-12-01', dias);
  assert.match(h, /Sábado, 05\/12: não vai ter aula\./);
  assert.match(h, /Evento na igreja/);
  assert.match(h, /href="https:\/\/meet\.google\.com\/abc-defg-hij"/);
  h = proximaHTML('2026-12-01', { '2026-12-05': { tipo: 'online', link: 'javascript:alert(1)' } });
  assert.doesNotMatch(h, /javascript:/); // só link https
  assert.doesNotMatch(mensagemAviso('2026-12-05', dias['2026-12-05']), /\p{Extended_Pictographic}/u);

  // painel: marcar online, cancelar (apaga a chamada) e não deixar marcar presença em dia cancelado ou futuro
  const env = ambiente();
  await criarAcessos(env);
  const admin = (caminho, dados, json = false) => {
    const url = new URL(`https://musica.lucasjrdev.com${caminho}`);
    return rotasAdminAlunos(new Request(url, { method: dados ? 'POST' : 'GET', body: dados ? form(dados) : undefined, headers: { origin: url.origin, ...(json ? { accept: 'application/json' } : {}) } }), env, url);
  };
  const heitor = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'heitor.almeida'").get().id;
  await admin('/admin/presenca', { aluno: heitor, data: '2026-11-28', status: 'presente' }, true);
  let r = await admin('/admin/aulas/dia', { data: '2026-11-28', tipo: 'cancelada', motivo: 'Teste' });
  assert.match(decodeURIComponent(r.headers.get('location')), /aula cancelada/);
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM presencas').get().n, 0);
  const j = await (await admin('/admin/presenca', { aluno: heitor, data: '2026-11-28', status: 'presente' }, true)).json();
  assert.match(j.erro, /cancelada/);
  assert.match(await (await admin('/admin/presenca?data=2026-11-28')).text(), /Sem chamada: a aula deste sábado foi cancelada/);
  await admin('/admin/aulas/dia', { data: '2026-11-28', tipo: 'presencial' });
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM dias_aula').get().n, 0);
  r = await admin('/admin/aulas/dia', { data: '2027-12-25', tipo: 'online', link: 'http://inseguro.example' });
  assert.match(decodeURIComponent(r.headers.get('location')), /https:\/\//);
  await admin('/admin/aulas/dia', { data: '2027-12-25', tipo: 'online', link: 'https://meet.google.com/xyz' });
  assert.equal(env.DB.db.prepare("SELECT link FROM dias_aula WHERE data = '2027-12-25'").get().link, 'https://meet.google.com/xyz');
  const futura = await (await admin('/admin/presenca', { aluno: heitor, data: '2027-12-25', status: 'presente' }, true)).json();
  assert.equal(futura.ok, false);
  const pag = await (await admin('/admin/presenca?data=2027-12-25')).text();
  assert.match(pag, /A chamada abre no dia da aula/);
  assert.match(pag, /dezembro de 2027/);
  assert.match(pag, /Avisar a turma no WhatsApp/);
  assert.equal((await admin('/admin/aulas/dia', { data: '2026-12-04', tipo: 'cancelada' })).headers.get('location').includes('inv%C3%A1lido'), true); // sexta não
});

test('aula 1 com as palavras do professor, jogos, acordes nos exercícios e ferramentas novas', async () => {
  const { ENCONTROS } = await import('../src/encontros.js');
  const { jogosDo, quizAula1 } = await import('../src/jogos.js');
  const { paginaJogos, paginaFerramentas, paginaAulas } = await import('../src/aluno.js');
  const tudo = JSON.stringify(ENCONTROS);
  assert.match(tudo, /Melodia é o solo, o que dá para cantarolar/);
  assert.match(tudo, /Harmonia é a base/);
  assert.match(tudo, /Por que não tem H\?/);
  assert.match(tudo, /A = Lá/);
  assert.match(tudo, /faixa__nat/);
  const fonte = (await import('node:fs')).readFileSync(new URL('../src/conteudo.js', import.meta.url), 'utf8') + tudo;
  assert.doesNotMatch(fonte, /anular/i);
  assert.match(fonte, /anelar/);

  for (const m of NOMES_MODULOS) {
    const quiz = quizAula1(m);
    assert.ok(quiz.length >= 8, m);
    for (const q of quiz) assert.ok(q.certa >= 0 && q.certa < q.opcoes.length && q.explica, `${m}: ${q.p}`);
    const aluno = { id: 1, nome: 'Teste', login: 't', modulo: m };
    const h = paginaJogos(aluno);
    // o Treino livre entrou na trilha: as fases usam os mesmos geradores, e o quiz da aula é o desafio final
    assert.doesNotMatch(h, /Treino livre|id="jogos-dados"|id="palco"/, m);
    const trilha = JSON.parse(h.match(/id="trilha-dados">([\s\S]*?)<\/script>/)[1]).trilha;
    const gens = new Set(trilha.fases.flatMap((f) => [...f.fontes.filter((x) => x.gerador).map((x) => x.gerador), ...(f.roteiro || [])]));
    for (const j of jogosDo(m).filter((x) => !['quiz', 'ordem'].includes(x.tipo))) assert.ok(gens.has(({ pecas: "parte-toque", tecla: "tecla-branca" })[j.tipo] || j.tipo), `${m}: ${j.tipo} na trilha`);
    assert.ok(trilha.fases.some((f) => f.desafio && f.fontes.some((x) => x.perguntas?.length >= 8)), m);
    const f = paginaFerramentas(aluno);
    assert.match(f, /id="modo-treino"/, m); // o cronômetro virou o Modo treino, no topo
    assert.doesNotMatch(f, /id="cronometro"/, m);
    if (m === 'Bateria') assert.match(f, /data-groove/);
    else assert.match(f, /role="tab"[^>]*>Troca de acordes</, m); // a troca é uma aba do Metrônomo
    // ferramentas unidas: nenhuma das antigas aparece sozinha
    for (const id of ['troca', 'confere', 'notas-braco', 'cronometro']) assert.doesNotMatch(f, new RegExp(`<section[^>]*id="${id}"`), `${m}: ${id}`);
    assert.ok((f.match(/<section class="cartao ferramenta"/g) || []).length <= 5, `${m}: ferramentas demais`);
  }
  assert.ok(jogosDo('Teclado').some((j) => j.tipo === 'tecla'));
  assert.ok(jogosDo('Baixo').some((j) => j.tipo === 'casas'));
  assert.ok(jogosDo('Bateria').some((j) => j.tipo === 'pecas'));
  // exercício que cita acorde mostra o desenho
  const h = paginaAulas({ id: 1, nome: 'T', login: 't', modulo: 'Violão' });
  const troca = h.slice(h.indexOf('Troca Em ↔ Am'), h.indexOf('Troca Em ↔ Am') + 3000);
  assert.match(troca, /class="ex-acordes"/);
  assert.match(troca, /<figcaption>Em<\/figcaption>/);
  assert.match(troca, /<figcaption>Am<\/figcaption>/);
  assert.match(paginaAulas({ id: 1, nome: 'T', login: 't', modulo: 'Baixo' }), /Em \(tônica\)/);
});

test('professor: cadastro no admin, login com e-mail e telefone, e só a turma dos instrumentos dele', async () => {
  const env = ambiente();
  await criarAcessos(env);
  const { rotasAdminProfessores } = await import('../src/professor.js');
  const ADMIN = 'https://aulasonline.adoremore.com.br'; // o painel fica no domínio principal
  const admin = (caminho, dados) => {
    const url = new URL(`${ADMIN}${caminho}`);
    const f = new FormData();
    for (const [k, v] of Object.entries(dados || {})) [].concat(v).forEach((x) => f.append(k, x));
    return rotasAdminProfessores(new Request(url, { method: dados ? 'POST' : 'GET', body: dados ? f : undefined, headers: { origin: url.origin } }), env, url);
  };
  // /admin/professores só com o Access
  assert.equal((await ir(env, `${ADMIN}/admin/professores`)).status, 404);
  let r = await admin('/admin/professores/novo', { nome: 'Robson Junior', email: 'Robson@Exemplo.com ', telefone: '(61) 98765-4321', instrumento: ['Violão', 'Teclado'] });
  assert.match(decodeURIComponent(r.headers.get('location')), /Robson Junior cadastrado/);
  assert.match(decodeURIComponent((await admin('/admin/professores/novo', { nome: 'X', email: 'robson@exemplo.com', telefone: '61987654321', instrumento: 'Baixo' })).headers.get('location')), /Já existe/);
  assert.match(decodeURIComponent((await admin('/admin/professores/novo', { nome: 'Y', email: 'y@exemplo.com', telefone: '61987654321' })).headers.get('location')), /pelo menos um instrumento/);
  const pag = await (await admin('/admin/professores')).text();
  assert.match(pag, /robson@exemplo\.com/);
  assert.match(pag, /Enviar acesso no WhatsApp/);

  // login do professor
  const entrarProf = (email, senha) => ir(env, `${PROD}/prof/entrar`, { metodo: 'POST', dados: { email, senha } });
  assert.equal((await entrarProf('robson@exemplo.com', '0000000000')).status, 401);
  const ok1 = await entrarProf('ROBSON@exemplo.com', '61987654321');
  assert.equal(ok1.status, 303);
  // 1º acesso: antes de tudo, cria a senha (a conta vê dados de menores)
  const c1 = cookieDe(ok1);
  const forca = await ir(env, `${PROD}/prof/presenca`, { cookie: c1 });
  assert.equal(forca.status, 303);
  assert.equal(new URL(forca.headers.get('location'), PROD).pathname, '/prof/conta');
  assert.match(await (await ir(env, `${PROD}/prof/conta`, { cookie: c1 })).text(), /Crie a sua senha/);
  let tr = await ir(env, `${PROD}/prof/senha`, { metodo: 'POST', dados: { atual: '61987654321', nova: '(61) 98765-4321', repete: '(61) 98765-4321' }, cookie: c1 });
  assert.match(decodeURIComponent(tr.headers.get('location')), /não pode ser o telefone/);
  tr = await ir(env, `${PROD}/prof/senha`, { metodo: 'POST', dados: { atual: '61987654321', nova: 'violao2026', repete: 'violao2026' }, cookie: c1 });
  assert.match(decodeURIComponent(tr.headers.get('location')), /Senha trocada/);
  const ok = await entrarProf('ROBSON@exemplo.com', 'violao2026');
  assert.equal(ok.status, 303);
  const cookieProf = cookieDe(ok);
  assert.match(cookieProf, /^prof=/);
  // sem alunos marcados, o professor não vê ninguém, mesmo sendo dos instrumentos dele
  assert.match(await (await ir(env, `${PROD}/prof/alunos`, { cookie: cookieProf })).text(), /ainda não marcou alunos para você/);
  // a coordenação marca Heitor (Violão) e Lívia (Teclado) para ele, no /admin/alunos
  const robsonId = env.DB.db.prepare("SELECT id FROM professores WHERE email = 'robson@exemplo.com'").get().id;
  const marcar = (login, professor) => { const u = new URL(`${ADMIN}/admin/alunos/professor`); const f = new FormData(); f.set('id', String(env.DB.db.prepare('SELECT a.id FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id WHERE a.login = ? OR i.nome = ?').get(login, login).id)); f.set('professor', professor); return rotasAdminAlunos(new Request(u, { method: 'POST', body: f, headers: { origin: u.origin } }), env, u); };
  assert.match(decodeURIComponent((await marcar('heitor.almeida', String(robsonId))).headers.get('location')), /heitor\.almeida agora é aluno de Robson/);
  await marcar('Lívia Martins Gomes Da Costa', String(robsonId));
  assert.match(decodeURIComponent((await marcar('heitor.almeida', '999')).headers.get('location')), /não existe mais/);
  // chamada: vê Heitor e Lívia (marcados), não vê Maria (sem professor); sem os botões de mudar o sábado
  const ch = await (await ir(env, `${PROD}/prof/presenca?data=2026-11-28`, { cookie: cookieProf })).text();
  assert.match(ch, /Heitor Rafael/);
  assert.match(ch, /Lívia Martins/);
  assert.doesNotMatch(ch, /Maria fernanda/);
  assert.doesNotMatch(ch, /Mudar este sábado/);
  const maria = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'maria.costa'").get().id;
  const heitor = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'heitor.almeida'").get().id;
  let j = await (await ir(env, `${PROD}/prof/presenca`, { metodo: 'POST', dados: { aluno: maria, data: '2026-11-28', status: 'presente' }, cookie: cookieProf, json: true })).json();
  assert.equal(j.ok, false);
  j = await (await ir(env, `${PROD}/prof/presenca`, { metodo: 'POST', dados: { aluno: heitor, data: '2026-11-28', status: 'presente' }, cookie: cookieProf, json: true })).json();
  assert.equal(j.ok, true);
  await ir(env, `${PROD}/prof/presenca/resto`, { metodo: 'POST', dados: { data: '2026-11-28' }, cookie: cookieProf });
  assert.equal(env.DB.db.prepare("SELECT count(*) n FROM presencas WHERE aluno_id = ?").get(maria).n, 0); // falta só para a turma dele
  // turma sem telefone
  const turma = await (await ir(env, `${PROD}/prof/alunos`, { cookie: cookieProf })).text();
  assert.match(turma, /heitor\.almeida/);
  assert.doesNotMatch(turma, /98888|99999-0000|wa\.me/);
  // conteúdo: só os módulos dele
  const cont = await (await ir(env, `${PROD}/prof/conteudo?modulo=Bateria`, { cookie: cookieProf })).text();
  assert.match(cont, /<h1>Violão<\/h1>/); // pediu bateria, caiu no primeiro dele
  assert.doesNotMatch(cont, />Bateria<\/a>/);
  // sem acesso ao admin nem às inscrições
  assert.equal((await ir(env, `${ADMIN}/admin`, { cookie: cookieProf })).status, 404);
  // cookie de aluno não serve como professor
  const { cookie: cAluno } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  assert.equal((await ir(env, `${PROD}/prof/alunos`, { cookie: cAluno.replace(/^aluno=/, 'prof=') })).status, 303);
  // desativado não entra
  const pid = env.DB.db.prepare('SELECT id FROM professores').get().id;
  await admin('/admin/professores/acao', { id: pid, acao: 'desativar' });
  assert.equal((await ir(env, `${PROD}/prof/alunos`, { cookie: cookieProf })).status, 303);
  assert.equal((await entrarProf('robson@exemplo.com', '61987654321')).status, 401);
});

test('trilha estilo Duolingo: fases, XP, ofensiva e gravação', async () => {
  const { trilhaDo, resumoJogos } = await import('../src/jogos.js');
  for (const m of NOMES_MODULOS) {
    const t = trilhaDo(m);
    assert.ok(t.fases.length >= 5 && t.fases.at(-1).desafio, m);
    assert.equal(new Set(t.fases.map((f) => f.id)).size, t.fases.length, m);
    for (const f of t.fases) for (const x of f.fontes) (x.perguntas || []).forEach((q) => assert.ok(q && q.opcoes[q.certa] !== undefined, `${m} ${f.id}`));
  }
  const r = resumoJogos([
    { fase: 'a1-notas', xp: 85, concluida: 1, feita_em: '2026-11-28 20:00:00' },
    { fase: 'a1-cifras', xp: 80, concluida: 1, feita_em: '2026-11-27 12:00:00' },
  ], new Date('2026-11-29T15:00:00Z'));
  assert.deepEqual([r.xp, r.ofensiva, r.jogouHoje], [165, 2, false]);
  assert.equal(resumoJogos([{ fase: 'a1-notas', xp: 10, concluida: 1, feita_em: '2026-11-20 12:00:00' }], new Date('2026-11-29T15:00:00Z')).ofensiva, 0);

  const env = ambiente();
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  const pag = await (await ir(env, `${PROD}/aluno/jogos`, { cookie })).text();
  const dados = JSON.parse(pag.match(/<script type="application\/json" id="trilha-dados">([\s\S]*?)<\/script>/)[1]);
  assert.equal(dados.trilha.fases[0].id, 'a1-notas');
  assert.equal(dados.salvar, '/aluno/jogos/fase');
  let j = await (await ir(env, `${PROD}/aluno/jogos/fase`, { metodo: 'POST', dados: { fase: 'a1-notas', acertos: 8, total: 8, xp: 85 }, cookie, json: true })).json();
  assert.equal(j.ok, true);
  assert.equal(j.resumo.xp, 85 + 10); // XP da fase e a missão "Conclua uma fase da trilha"
  assert.deepEqual(j.motivacao.cumpriu, ['Conclua uma fase da trilha']);
  assert.deepEqual(j.resumo.feitas, ['a1-notas']);
  assert.equal(j.resumo.ofensiva, 1);
  j = await (await ir(env, `${PROD}/aluno/jogos/fase`, { metodo: 'POST', dados: { fase: 'a1-notas', acertos: 8, total: 8, xp: 99999 }, cookie, json: true })).json();
  assert.equal(j.ok, false); // XP impossível
  j = await (await ir(env, `${PROD}/aluno/jogos/fase`, { metodo: 'POST', dados: { fase: 'bateria-x', acertos: 1, total: 8, xp: 10 }, cookie, json: true })).json();
  assert.equal(j.ok, false); // fase de outro módulo
  const { cookie: cp } = await entrar(env, PREVIA, 'heitor.almeida', '61988887777');
  j = await (await ir(env, `${PREVIA}/aluno/jogos/fase`, { metodo: 'POST', dados: { fase: 'a1-cifras', acertos: 8, total: 8, xp: 80 }, cookie: cp, json: true })).json();
  assert.match(j.aviso, /Prévia/);
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM jogos_partidas').get().n, 1);
});

test('sugestões no modo revisão e professor que revisa todos os instrumentos', async () => {
  const env = ambiente();
  await criarAcessos(env);
  const { rotasAdminProfessores } = await import('../src/professor.js');
  const { rotasAdminSugestoes } = await import('../src/sugestoes.js');
  const ADMIN = 'https://aulasonline.adoremore.com.br'; // o painel fica no domínio principal
  const req = (caminho, dados, json = false) => {
    const url = new URL(`${ADMIN}${caminho}`);
    const f = new FormData();
    for (const [k, v] of Object.entries(dados || {})) [].concat(v).forEach((x) => f.append(k, x));
    return [new Request(url, { method: dados ? 'POST' : 'GET', body: dados ? f : undefined, headers: { origin: url.origin, ...(json ? { accept: 'application/json' } : {}) } }), env, url];
  };
  // admin: o modo revisão tem os botões "Sugerir" e a caixa
  const conteudo = await (await rotasAdminAlunos(...req('/admin/conteudo?modulo=Violão'))).text();
  assert.match(conteudo, /data-sugerir="Violão › Aulas › Aula 1 › Resumo › Cordas soltas"/);
  assert.match(conteudo, /class="sug-dialogo" data-url="\/admin\/sugestoes\/nova"/);
  assert.match(await (await rotasAdminAlunos(...req('/admin/conteudo/prova/violao-p1?modulo=Violão'))).text(), /data-sugerir="Violão › Provas › Prova 1: aula 1, fácil › Pergunta 1"/);
  // a área do aluno não tem botão de sugerir
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  assert.doesNotMatch(await (await ir(env, `${PROD}/aluno`, { cookie })).text(), /data-sugerir/);
  // admin sugere
  let j = await (await rotasAdminSugestoes(...req('/admin/sugestoes/nova', { modulo: 'Violão', onde: 'Violão › Aulas › Aula 1', trecho: 'x', texto: 'Trocar o exemplo.' }, true), 'lucas@exemplo.com')).json();
  assert.equal(j.ok, true);
  // professor só de Teclado, com "revisa todos": vê e sugere no Violão; turma continua só Teclado
  await rotasAdminProfessores(...req('/admin/professores/novo', { nome: 'Ana Paula', email: 'ana@exemplo.com', telefone: '61911112222', instrumento: 'Teclado', todos: '1' }));
  await profsComSenha(env);
  const login = await ir(env, `${PROD}/prof/entrar`, { metodo: 'POST', dados: { email: 'ana@exemplo.com', senha: '61911112222' } });
  const cp = cookieDe(login);
  const cont = await (await ir(env, `${PROD}/prof/conteudo?modulo=Violão`, { cookie: cp })).text();
  assert.match(cont, /<h1>Violão<\/h1>/);
  assert.match(cont, /data-url="\/prof\/sugestoes\/nova"/);
  assert.match(cont, /Minhas sugestões/);
  j = await (await ir(env, `${PROD}/prof/sugestoes/nova`, { metodo: 'POST', dados: { modulo: 'Violão', onde: 'Violão › Ferramentas › Afinador', texto: 'Explicar melhor o ponteiro.' }, cookie: cp, json: true })).json();
  assert.equal(j.ok, true);
  const turma = await (await ir(env, `${PROD}/prof/alunos`, { cookie: cp })).text();
  assert.match(turma, /Lívia Martins/);
  assert.doesNotMatch(turma, /Heitor Rafael/); // violão não é turma dela
  // sem "revisa todos": não sugere fora dos instrumentos dela
  const pid = env.DB.db.prepare("SELECT id FROM professores WHERE email = 'ana@exemplo.com'").get().id;
  await rotasAdminProfessores(...req('/admin/professores/instrumentos', { id: pid, instrumento: 'Teclado' }));
  j = await (await ir(env, `${PROD}/prof/sugestoes/nova`, { metodo: 'POST', dados: { modulo: 'Violão', onde: 'x', texto: 'y' }, cookie: cp, json: true })).json();
  assert.equal(j.ok, false);
  // lista no admin e "minhas" no professor
  let lista = await (await rotasAdminSugestoes(...req('/admin/sugestoes'), 'lucas@exemplo.com')).text();
  assert.match(lista, /Trocar o exemplo/);
  assert.match(lista, /Explicar melhor o ponteiro/);
  assert.match(lista, /Ana Paula/);
  assert.match(lista, /Coordenação \(lucas@exemplo\.com\)/);
  const minhas = await (await ir(env, `${PROD}/prof/sugestoes`, { cookie: cp })).text();
  assert.match(minhas, /Explicar melhor o ponteiro/);
  assert.doesNotMatch(minhas, /Trocar o exemplo/);
  // marcar como feita
  const sid = env.DB.db.prepare("SELECT id FROM sugestoes WHERE texto LIKE 'Trocar%'").get().id;
  await rotasAdminSugestoes(...req('/admin/sugestoes/acao', { id: sid, acao: 'feita' }), 'x');
  assert.equal(env.DB.db.prepare('SELECT status FROM sugestoes WHERE id = ?').get(sid).status, 'feita');
  lista = await (await rotasAdminSugestoes(...req('/admin/sugestoes'), 'x')).text();
  assert.doesNotMatch(lista, /Trocar o exemplo/); // abertas por padrão
  // /admin/sugestoes só com o Access
  assert.equal((await ir(env, `${ADMIN}/admin/sugestoes`)).status, 404);
});

test('fliperama: ritmo, relâmpago (com verdadeiro ou falso) e memória de som, com dados válidos por instrumento', async () => {
  const { arcadeDo } = await import('../src/jogos.js');
  const { paginaJogos } = await import('../src/aluno.js');
  const js = readFileSync(new URL('../public/aluno/arcade.js', import.meta.url), 'utf8');
  for (const modulo of NOMES_MODULOS) {
    const a = arcadeDo(modulo);
    assert.equal(a.pares, undefined); assert.equal(a.palavras, undefined); // a memória agora é de som e a forca saiu
    assert.ok(a.vf.length >= 6); // as cartas de verdadeiro ou falso vão para o Quiz relâmpago
    for (const v of a.vf) assert.equal(typeof v[1], 'boolean');
    const n = a.ritmo.pistas.length;
    assert.ok(n >= 3 && n <= 8); // melodia: Dó a Dó agudo (8); bateria: 3
    assert.ok(a.ritmo.musicas.length >= 3);
    for (const mu of a.ritmo.musicas) {
      assert.ok(mu.bpm > 40 && mu.notas.length > 8, mu.nome);
      for (let i = 0; i < mu.notas.length; i++) {
        const [b, p] = mu.notas[i];
        assert.ok(p >= 0 && p < n, `${mu.nome}: pista ${p}`);
        if (i) assert.ok(b >= mu.notas[i - 1][0], `${mu.nome}: fora de ordem`);
      }
    }
    assert.ok(a.relampago.length >= 6);
    const h = paginaJogos({ id: 1, nome: 'Teste', modulo, login: 't' }, []);
    assert.match(h, /id="arcade-dados"/);
    const fl = h.match(/<section class="fliperama" [\s\S]*?<\/section>/)[0];
    assert.deepEqual([...fl.matchAll(/data-arcade="([a-z]+)"/g)].map((x) => x[1]), ['ritmo', 'relampago', 'memoria'], modulo);
    assert.match(fl, /Memória de som/);
    for (const id of ['forca', 'vf', 'toque', 'ditado']) assert.doesNotMatch(h, new RegExp(`data-arcade="${id}"`), `${modulo}: ${id}`);
    assert.doesNotMatch(h, /<button[^>]*fl-cartao[^>]*>(?:(?!<\/button>).)*<button/s, 'botão dentro de botão');
  }
  // o relâmpago mistura o verdadeiro ou falso; a memória toca sons (notas e acordes, ou peças da bateria)
  assert.match(js, /Verdadeiro ou falso\?/);
  assert.match(js, /function sonsDaMemoria/);
  for (const id of ['forca', 'vf', 'toque', 'ditado']) assert.doesNotMatch(js, new RegExp(`const JOGOS = \\{[^}]*\\b${id}\\b`), id);
});

test('histórico: partidas do fliperama e do treino no banco, aulas abertas, linha do tempo e recordes', async () => {
  const { validarPlacar, recordesDe, montarHistorico } = await import('../src/historico.js');
  // validação do placar
  assert.deepEqual(validarPlacar('Violão', { jogo: 'fliperama:memoria', valor: '12', estrelas: '2' }), { jogo: 'fliperama:memoria', valor: 12, total: null, erros: null, estrelas: 2 });
  assert.equal(validarPlacar('Violão', { jogo: 'fliperama:memoria', valor: '3' }), null); // menos de 6 jogadas é impossível
  assert.equal(validarPlacar('Violão', { jogo: 'fliperama:ouvido', valor: '13', total: '12' }), null); // mais acertos que rodadas
  for (const j of ['fliperama:vf', 'fliperama:forca', 'fliperama:toque', 'fliperama:ditado', 'treino:quiz']) assert.equal(validarPlacar('Violão', { jogo: j, valor: '5', total: '10' }), null, j); // jogos que saíram
  assert.equal(validarPlacar('Violão', { jogo: 'fliperama:ritmo-groove', valor: '100' }), null); // música da bateria
  assert.ok(validarPlacar('Bateria', { jogo: 'fliperama:ritmo-groove', valor: '100' }));
  // rudimentos do Segure o tempo: só na bateria, de 0 a 100%
  for (const r of ['simples', 'duplo', 'paradiddle']) assert.ok(validarPlacar('Bateria', { jogo: `fliperama:microfone-${r}`, valor: '80' }), r);
  assert.equal(validarPlacar('Bateria', { jogo: 'fliperama:microfone-paradiddle', valor: '101' }), null);
  assert.equal(validarPlacar('Violão', { jogo: 'fliperama:microfone-simples', valor: '80' }), null);
  assert.equal(validarPlacar('Violão', { jogo: 'treino:ordem', valor: '85', erros: '0' }), null); // o Treino livre entrou na trilha
  assert.equal(validarPlacar('Violão', { jogo: 'nada', valor: '1' }), null);
  // recorde: menor é melhor na memória; no tempo só vale sem erro
  const r = recordesDe([
    { jogo: 'fliperama:memoria', valor: 14, feita_em: '2026-11-29 10:00:00' },
    { jogo: 'fliperama:memoria', valor: 9, feita_em: '2026-11-29 11:00:00' },
    { jogo: 'treino:ordem', valor: 40, erros: 2, feita_em: '2026-11-29 10:00:00' },
    { jogo: 'treino:ordem', valor: 70, erros: 0, feita_em: '2026-11-29 10:05:00' },
  ]);
  assert.deepEqual([r['fliperama:memoria'].valor, r['fliperama:memoria'].vezes, r['treino:ordem'].valor], [9, 2, 70]);

  const env = ambiente();
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  const placar = (dados, base = PROD, c = cookie) => ir(env, `${base}/aluno/jogos/placar`, { metodo: 'POST', dados, cookie: c, json: true }).then((x) => x.json());
  let j = await placar({ jogo: 'fliperama:memoria', valor: 14, estrelas: 1 });
  assert.deepEqual({ ...j, motivacao: undefined }, { ok: true, recorde: { valor: 14, total: null }, motivacao: undefined });
  assert.match(j.motivacao.missoesHTML, /data-missoes/);
  j = await placar({ jogo: 'fliperama:memoria', valor: 9, estrelas: 3 });
  assert.equal(j.recorde.valor, 9);
  j = await placar({ jogo: 'fliperama:memoria', valor: 20 });
  assert.equal(j.recorde.valor, 9); // pior partida não tira o recorde
  assert.equal((await placar({ jogo: 'treino:quiz', valor: 7, total: 9 })).ok, false); // o Treino livre saiu
  assert.equal((await placar({ jogo: 'fliperama:vf', valor: 9, total: 10 })).ok, false); // entrou no Quiz relâmpago
  assert.equal((await placar({ jogo: 'fliperama:genius-mic', valor: 7, estrelas: 2 })).recorde.valor, 7); // Genius no instrumento
  assert.equal((await ir(env, `${PROD}/aluno/jogos/placar`, { metodo: 'POST', dados: { jogo: 'fliperama:memoria', valor: 9 } })).status, 303); // sem login
  // o recorde do banco vai para a página dos jogos (vale em qualquer aparelho)
  const pag = await (await ir(env, `${PROD}/aluno/jogos`, { cookie })).text();
  const arcade = JSON.parse(pag.match(/<script type="application\/json" id="arcade-dados">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual([arcade.recordes.memoria.valor, arcade.placar, arcade.recordes['genius-mic'].valor], [9, '/aluno/jogos/placar', 7]);
  assert.doesNotMatch(pag, /id="jogos-dados"/);
  // aula de sábado aberta: conta as vezes por versão
  const vista = (dados) => ir(env, `${PROD}/aluno/aula/vista`, { metodo: 'POST', dados, cookie, json: true }).then((x) => x.json());
  assert.equal((await vista({ encontro: 'aula-2026-11-28', versao: 'resumo' })).ok, true);
  await vista({ encontro: 'aula-2026-11-28', versao: 'resumo' });
  await vista({ encontro: 'aula-2026-11-28', versao: 'completo' });
  assert.equal((await vista({ encontro: 'aula-x', versao: 'resumo' })).ok, false);
  assert.deepEqual(env.DB.db.prepare('SELECT versao, vezes FROM aulas_vistas ORDER BY versao').all().map((x) => [x.versao, x.vezes]), [['completo', 1], ['resumo', 2]]);
  assert.match(await (await ir(env, `${PROD}/aluno`, { cookie })).text(), /data-vista="\/aluno\/aula\/vista"[\s\S]*data-encontro="aula-2026-11-28"[\s\S]*data-versao="completo"/);
  // prévia: responde, mas não grava nada
  const { cookie: cp } = await entrar(env, PREVIA, 'heitor.almeida', '61988887777');
  assert.match((await placar({ jogo: 'fliperama:memoria', valor: 6 }, PREVIA, cp)).aviso, /Prévia/);
  assert.match((await ir(env, `${PREVIA}/aluno/aula/vista`, { metodo: 'POST', dados: { encontro: 'aula-2026-11-28', versao: 'resumo' }, cookie: cp, json: true }).then((x) => x.json())).aviso, /Prévia/);
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM placares').get().n, 4);

  // histórico do aluno em /aluno/conta: resumo, linha do tempo, recordes, provas e presença
  const heitor = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'heitor.almeida'").get().id;
  env.DB.db.prepare("INSERT INTO presencas (aluno_id, data, status) VALUES (?, '2026-11-28', 'presente')").run(heitor);
  await ir(env, `${PROD}/aluno/progresso`, { metodo: 'POST', dados: { item: 'violao-1-postura', feito: '1' }, cookie, json: true });
  await ir(env, `${PROD}/aluno/jogos/fase`, { metodo: 'POST', dados: { fase: 'a1-notas', acertos: 8, total: 8, xp: 85 }, cookie, json: true });
  // partidas de antes da mudança (Treino livre) continuam no histórico
  env.DB.db.prepare("INSERT INTO placares (aluno_id, modulo, jogo, valor, erros, feita_em) VALUES (?, 'Violão', 'treino:ordem', 63, 0, '2026-11-29 09:00:00')").run(heitor);
  const conta = await (await ir(env, `${PROD}/aluno/conta`, { cookie })).text();
  for (const t of ['Linha do tempo', 'Recordes', 'Jogou <b>Memória de som</b>', 'Genius no instrumento', 'recorde</span>', 'Abriu o resumo da <b>aula 1</b>', '(2 vezes)', 'Fez o exercício <b>Postura</b>', 'Concluiu a fase <b>As 7 notas</b>', 'Aula de 28/11: <b>Presente</b>', 'Notas em ordem', '6,3 s', '/historico.css', 'Trocar a senha']) assert.ok(conta.includes(t), t);
  // o total conta as aulas de sábado que já aconteceram (hoje em diante entra a aula 2, de 05/12)
  const { encontrosDo } = await import('../src/encontros.js');
  const dadas = encontrosDo('Violão').filter((e) => e.data <= new Date().toISOString().slice(0, 10)).length;
  assert.match(conta, new RegExp(`<b class="num">1/${dadas}</b><span>aulas lidas</span>`));

  // coordenação: /admin/alunos tem o link; /admin/alunos/historico mostra o mesmo histórico (só com o Access)
  const ADMIN = 'https://aulasonline.adoremore.com.br'; // o painel fica no domínio principal
  assert.equal((await ir(env, `${ADMIN}/admin/alunos/historico?id=${heitor}`)).status, 404);
  const adm = (caminho) => { const u = new URL(`${ADMIN}${caminho}`); return rotasAdminAlunos(new Request(u), env, u); };
  assert.match(await (await adm('/admin/alunos')).text(), new RegExp(`/admin/alunos/historico\\?id=${heitor}`));
  const h = await (await adm(`/admin/alunos/historico?id=${heitor}`)).text();
  assert.match(h, /Heitor Rafael Fernandes Almeida/);
  assert.match(h, /Jogou <b>Memória de som<\/b>/);
  assert.equal((await adm('/admin/alunos/historico?id=999')).status, 303);

  // professor: só o histórico dos alunos dos instrumentos dele
  const { rotasAdminProfessores } = await import('../src/professor.js');
  const u = new URL(`${ADMIN}/admin/professores/novo`);
  const f = new FormData(); f.set('nome', 'Robson Junior'); f.set('email', 'robson@exemplo.com'); f.set('telefone', '61987654321'); f.set('instrumento', 'Teclado');
  await rotasAdminProfessores(new Request(u, { method: 'POST', body: f, headers: { origin: u.origin } }), env, u);
  await profsComSenha(env);
  const cprof = cookieDe(await ir(env, `${PROD}/prof/entrar`, { metodo: 'POST', dados: { email: 'robson@exemplo.com', senha: '61987654321' } }));
  const livia = env.DB.db.prepare("SELECT id FROM alunos WHERE modulo = 'Teclado'").get().id;
  assert.match(await (await ir(env, `${PROD}/prof/alunos`, { cookie: cprof })).text(), new RegExp(`/prof/alunos/historico\\?id=${livia}`));
  assert.equal((await ir(env, `${PROD}/prof/alunos/historico?id=${livia}`, { cookie: cprof })).status, 200);
  assert.equal((await ir(env, `${PROD}/prof/alunos/historico?id=${heitor}`, { cookie: cprof })).status, 303); // aluno de violão
});

test('histórico: linha do tempo agrupa por dia em Brasília e marca recorde só quando bate o anterior', async () => {
  const { montarHistorico } = await import('../src/historico.js');
  const h = montarHistorico({ modulo: 'Violão' }, {
    placares: [
      { id: 1, jogo: 'fliperama:relampago', valor: 500, feita_em: '2026-11-29 01:30:00' }, // 28/11 22h30 em Brasília
      { id: 2, jogo: 'fliperama:relampago', valor: 300, feita_em: '2026-11-29 14:00:00' },
      { id: 3, jogo: 'fliperama:relampago', valor: 900, feita_em: '2026-11-29 15:00:00' },
    ],
  }, new Date('2026-11-29T18:00:00Z'));
  assert.equal(h.eventos.length, 3);
  assert.deepEqual(h.eventos.map((e) => e.texto.includes('recorde')), [true, false, false]);
  assert.equal(h.recordes[0].valor, 900);
  assert.equal(h.resumo.diasAtivos, 2);
});

test('interesse em outras aulas e turmas online: formulário da página, API e painel', async () => {
  const { validarInteresse, rotasAdminInteresses, mensagemInteresse } = await import('../src/interesses.js');
  const f = (o) => { const x = new FormData(); for (const [k, v] of Object.entries(o)) for (const y of [].concat(v)) x.append(k, y); return x; };
  const ok = { nome: 'Joana Lima', idade: '16', responsavel: 'marta lima', whatsapp: '(61) 98888-1111', area: ['Voz', 'Som'], autorizo: 'Sim' };
  assert.deepEqual(validarInteresse(f(ok)).dados, { nome: 'Joana Lima', idade: 16, responsavel: 'Marta Lima', whatsapp: '(61) 98888-1111', areas: 'Voz,Som', instrumento_online: null, instrumento_fevereiro: null, obs: null });
  // Menor de 18 precisa do responsável (como na inscrição); adulto não guarda responsável
  assert.match(validarInteresse(f({ ...ok, responsavel: '' })).erro, /responsável/);
  assert.equal(validarInteresse(f({ ...ok, idade: '30' })).dados.responsavel, null);
  assert.match(mensagemInteresse({ nome: 'Joana Lima', responsavel: 'Marta Lima', areas: 'Voz' }), /^Olá, Marta!.*interesse de Joana em aulas de voz/);
  // Turma presencial de fevereiro: pede o instrumento
  assert.match(validarInteresse(f({ ...ok, area: ['Fevereiro'] })).erro, /fevereiro/);
  assert.deepEqual(validarInteresse(f({ ...ok, area: ['Fevereiro', 'Voz'], instrumento_fevereiro: 'Bateria' })).dados.instrumento_fevereiro, 'Bateria');
  assert.equal(mensagemInteresse({ nome: 'Joana Lima', areas: 'Fevereiro', instrumento_fevereiro: 'Bateria' }), 'Olá, Joana! Aqui é da coordenação das aulas de música da Igreja Metodista em Ceilândia Norte. Você deixou seu interesse em turma presencial de bateria em fevereiro no nosso site.');
  assert.match(validarInteresse(f({ ...ok, area: [] })).erro, /pelo menos uma/);
  assert.match(validarInteresse(f({ ...ok, area: ['Dança'] })).erro, /pelo menos uma/);
  assert.match(validarInteresse(f({ ...ok, area: ['Turma online'] })).erro, /turma online/);
  assert.equal(validarInteresse(f({ ...ok, area: ['Turma online', 'Projeção'], instrumento_online: 'Teclado' })).dados.areas, 'Projeção,Turma online');
  assert.match(validarInteresse(f({ ...ok, whatsapp: '9999' })).erro, /DDD/);
  assert.match(validarInteresse(f({ ...ok, autorizo: '' })).erro, /autorizar/);

  // a página principal manda os mesmos campos que a API lê, e as telas da amostra existem
  const ler = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  const pagina = ler('outras-aulas.html');
  for (const t of ['name="area" value="Fevereiro"', 'name="instrumento_fevereiro"', 'id="outras-aulas"', 'name="area" value="Voz"', 'name="area" value="Som"', 'name="area" value="Projeção"', 'name="area" value="Turma online"', 'name="instrumento_online"', "fetch('/api/interesse'"]) assert.ok(pagina.includes(t), t);
  assert.match(ler('index.html'), /href="\/outras-aulas\?quero=online#outras-aulas">Quero a turma online/);
  const telas = [...ler('area-do-aluno.html').matchAll(/src="\/(img\/area\/[a-z]+\.webp)"/g)].map((m) => m[1]);
  assert.deepEqual(telas.map((t) => t.split('/').pop()), ['estudar.webp', 'treinar.webp', 'gravar.webp', 'jogar.webp', 'instrumento.webp', 'acompanhar.webp']);
  for (const t of telas) assert.ok(readdirSync(new URL('../public/img/area/', import.meta.url)).includes(t.split('/').pop()), t);

  // API: grava em produção, não grava na prévia, robô é ignorado
  const env = ambiente();

  const lista = (dados) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(dados)) for (const y of [].concat(v)) u.append(k, y); return u; };
  const enviar = (base, dados) => worker.fetch(new Request(`${base}/api/interesse`, { method: 'POST', body: lista(dados), headers: { origin: base } }), env).then(async (r) => ({ status: r.status, ...(await r.json()) }));
  assert.deepEqual(await enviar(PROD, ok), { status: 200, ok: true });
  assert.deepEqual(await enviar(PROD, { ...ok, nome: 'Pedro Souza', area: ['Turma online'], instrumento_online: 'Violão' }), { status: 200, ok: true });
  assert.equal((await enviar(PREVIA, ok)).previa, true);
  assert.equal((await enviar(PROD, { ...ok, site: 'spam' })).ok, true);
  assert.equal((await enviar(PROD, { ...ok, area: [] })).status, 400);
  assert.equal((await ir(env, `${PROD}/api/interesse`)).status, 405);
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM interesses').get().n, 2);


  // painel: lista, filtro por área, WhatsApp com a mensagem e ações
  const ADMIN = 'https://aulasonline.adoremore.com.br'; // o painel fica no domínio principal
  const adm = (caminho, dados) => { const u = new URL(`${ADMIN}${caminho}`); return rotasAdminInteresses(new Request(u, dados ? { method: 'POST', body: form(dados), headers: { origin: u.origin } } : undefined), env, u); };
  const h = await (await adm('/admin/interesses')).text();
  assert.match(h, /Joana Lima/);
  assert.match(h, /Pedro Souza/);
  assert.match(h, /aria-current="page">Interesses/);
  assert.match(h, /<b class="num">1<\/b> Voz \(canto\)/);
  assert.match(h, /Turma online em 2027: Violão/);
  assert.doesNotMatch(await (await adm('/admin/interesses?area=Voz')).text(), /Pedro Souza/);
  assert.equal(mensagemInteresse({ nome: 'Pedro Souza', areas: 'Voz,Turma online', instrumento_online: 'Violão' }), 'Olá, Pedro! Aqui é da coordenação das aulas de música da Igreja Metodista em Ceilândia Norte. Você deixou seu interesse em aulas de voz e turma online de violão em 2027 no nosso site.');
  const id = env.DB.db.prepare("SELECT id FROM interesses WHERE nome = 'Joana Lima'").get().id;
  let r = await adm('/admin/interesses/acao', { id, acao: 'chamado' });
  assert.match(decodeURIComponent(r.headers.get('location')), /Joana Lima marcado como chamado/);
  assert.ok(env.DB.db.prepare('SELECT contatado_em FROM interesses WHERE id = ?').get(id).contatado_em);
  r = await adm('/admin/interesses/acao', { id, acao: 'excluir' });
  assert.equal(env.DB.db.prepare('SELECT count(*) n FROM interesses').get().n, 1);
  const u = new URL(`${ADMIN}/admin/interesses/acao`);
  assert.equal((await rotasAdminInteresses(new Request(u, { method: 'POST', body: form({ id: 1, acao: 'excluir' }), headers: { origin: 'https://outro.site' } }), env, u)).status, 403);
  assert.equal((await ir(env, `${ADMIN}/admin/interesses`)).status, 404); // sem o Access
});

test('site em páginas: o mesmo menu e o mesmo rodapé em todas, links que existem e endereços antigos', () => {
  const ler = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  const PAGINAS = { '/': 'index.html', '/aulas': 'aulas.html', '/area-do-aluno': 'area-do-aluno.html', '/outras-aulas': 'outras-aulas.html', '/professores': 'professores.html', '/duvidas': 'duvidas.html', '/ofertar': 'ofertar.html' };
  const topos = {}, rodapes = new Set();
  const ICONES = ler('icones.svg');
  let dicas = 0;
  for (const [rota, f] of Object.entries(PAGINAS)) {
    const h = ler(f);
    const topo = h.match(/<header class="topo">[\s\S]*?<\/header>/)?.[0];
    assert.ok(topo, `${f}: sem o menu`);
    const atual = [...topo.matchAll(/href="([^"]+)" aria-current="page"/g)].map((m) => m[1]);
    assert.deepEqual(atual, rota === '/' || rota === '/ofertar' ? [] : [rota], `${f}: página atual no menu`);
    topos[f] = topo.replace(/ aria-current="page"/g, '');
    rodapes.add(h.match(/<footer class="foot">[\s\S]*?<\/footer>/)[0]);
    assert.equal((h.match(/<h1[\s>]/g) || []).length, 1, `${f}: um h1 só`);
    assert.match(h, /<script src="\/site\.js" defer><\/script>/);
    dicas += (h.match(/class="dica__botao"/g) || []).length;
    // balões de dúvida: cada botão aponta para um balão que existe e começa fechado
    for (const [, id] of h.matchAll(/class="dica__botao" aria-expanded="false" aria-controls="([a-z-]+)"/g)) assert.match(h, new RegExp(`class="dica__balao" id="${id}" role="note" hidden>`), `${f}: balão ${id}`);
    for (const [, ic] of h.matchAll(/href="\/icones\.svg#([a-z]+)"/g)) assert.match(ICONES, new RegExp(`<symbol id="${ic}"`), `${f}: ícone ${ic} não existe`);
    assert.doesNotMatch(h, /(src|href)="img\//, `${f}: imagem com caminho relativo quebra em /aulas`);
    for (const [, alvo] of h.matchAll(/href="(\/[a-z-]*)(?:#[a-z-]+)?"/g)) if (!alvo.startsWith('/aluno')) assert.ok(PAGINAS[alvo], `${f}: link para ${alvo}, que não existe`);
    for (const [, id] of h.matchAll(/href="#([a-z-]+)"/g)) assert.match(h, new RegExp(`id="${id}"`), `${f}: âncora #${id} sem destino`);
  }
  assert.equal(new Set(Object.values(topos)).size, 1, 'o menu mudou numa página e não nas outras');
  assert.ok(dicas >= 8, `só ${dicas} balões de dúvida`);
  assert.equal(rodapes.size, 1, 'o rodapé mudou numa página e não nas outras');
  // a inscrição e o interesse continuam com os campos e scripts certos
  assert.match(ler('aulas.html'), /id="inscricao"[\s\S]*id="form"[\s\S]*fetch\('\/api\/inscricao'/);
  assert.match(ler('aulas.html'), /id="encerrado"/);
  assert.doesNotMatch(ler('aulas.html'), /i-whatsapp/);
  // /#inscricao, /#professores... da página única levam para a página nova
  const inicio = ler('index.html');
  for (const [ancora, destino] of [['inscricao', '/aulas#inscricao'], ['professores', '/professores'], ['duvidas', '/duvidas'], ['onde', '/duvidas#onde'], ['outras-aulas', '/outras-aulas'], ['area-do-aluno', '/area-do-aluno']]) {
    assert.ok(inicio.includes(`${ancora.includes('-') ? `'${ancora}'` : ancora}: '${destino}'`), ancora);
    const [pag, id] = destino.split('#');
    if (id) assert.match(ler(PAGINAS[pag]), new RegExp(`id="${id}"`));
  }
});

test('o G maiúsculo vem de uma fonte própria (na Chillax ele parece um C), e só ele', () => {
  const base = readFileSync(new URL('../public/base.css', import.meta.url), 'utf8');
  const face = base.match(/@font-face \{[^}]*font-family: "G legivel"[^}]*\}/)?.[0];
  assert.ok(face, 'sem o @font-face do G');
  assert.match(face, /unicode-range: U\+0047;/);
  assert.match(face, /url\("\/fontes\/g-outfit\.woff"\)/);
  assert.match(base, /--font-display: "G legivel", "Chillax"/);
  const fonte = readFileSync(new URL('../public/fontes/g-outfit.woff', import.meta.url));
  assert.equal(fonte.subarray(0, 4).toString('latin1'), 'wOFF');
  assert.ok(fonte.length < 4000);
  assert.ok(readdirSync(new URL('../public/fontes/', import.meta.url)).includes('OFL-Outfit.txt'), 'falta a licença da fonte');
});

test('ritmo: músicas novas cabem nas pistas, têm id único e entram no placar', async () => {
  const { arcadeDo } = await import('../src/jogos.js');
  const { validarPlacar } = await import('../src/historico.js');
  const { pistas, musicas } = arcadeDo('Teclado').ritmo;
  assert.ok(musicas.length >= 8);
  assert.equal(new Set(musicas.map((m) => m.id)).size, musicas.length);
  for (const m of musicas) {
    assert.ok(m.notas.length >= 10, m.id);
    for (const [t, p] of m.notas) assert.ok(Number.isFinite(t) && t >= 0 && p >= 0 && p < pistas.length, `${m.id}: nota fora das pistas`);
    for (let i = 1; i < m.notas.length; i++) assert.ok(m.notas[i][0] > m.notas[i - 1][0], `${m.id}: notas fora de ordem`);
    assert.ok(validarPlacar('Teclado', { jogo: `fliperama:ritmo-${m.id}`, valor: '1200' }), m.id);
  }
  for (const id of ['do-re-mi-fa', 'carneirinho', 'ponte', 'sino', 'santos']) assert.ok(musicas.some((m) => m.id === id), id);
  // o clique do metrônomo tem volume escolhido pelo aluno e acento no 1º tempo
  const js = readFileSync(new URL('../public/aluno/arcade.js', import.meta.url), 'utf8');
  assert.match(js, /const CLIQUE = \{ sem: .*baixo: .*normal: .*alto: /);
  assert.match(js, /clique\(t0 \+ k \* seg, k % 4 === 0\)/);
});

test('sala de som: ouvido, genius e o jogo de cada instrumento, com dados, cartões e placar', async () => {
  const { arcadeDo } = await import('../src/jogos.js');
  const { validarPlacar, catalogoJogos } = await import('../src/historico.js');
  const { paginaJogos } = await import('../src/aluno.js');
  const js = readFileSync(new URL('../public/aluno/arcade.js', import.meta.url), 'utf8');
  const ESPERADO = { Violão: 'batida', Guitarra: 'batida', Baixo: 'linha', Teclado: 'guiado', Bateria: 'groove' };
  for (const [modulo, especial] of Object.entries(ESPERADO)) {
    const { som, ritmo } = arcadeDo(modulo);
    assert.equal(som.especial.id, especial, modulo);
    assert.equal(som.genius.length, 4, `${modulo}: 4 posições no Genius`);
    // o Genius acende posições do desenho: notas diferentes (o microfone precisa saber qual foi) e que existem no desenho
    if (som.tipo !== 'bateria') {
      assert.equal(new Set(som.genius.map((x) => x % 12)).size, 4, `${modulo}: notas repetidas no Genius`);
      const posicoes = som.tipo === 'teclado' ? [...Array(som.ate - som.de + 1)].map((_, k) => som.de + k) : som.cordas.flatMap((c) => [...Array(som.casas + 1)].map((_, k) => c.midi + k));
      for (const x of som.genius) assert.equal(posicoes.filter((y) => y === x).length, 1, `${modulo}: ${x} no desenho`);
    } else for (const x of som.genius) assert.ok(som.pecas.includes(x));
    // os cartões da Sala de som, e cada um abre um jogo que existe no arcade.js
    const h = paginaJogos({ modulo, nome: 'Ana', login: 'ana' }, [], []);
    const sala = h.match(/<section class="fliperama sala-som"[\s\S]*?<\/section>/)[0];
    const ids = [...sala.matchAll(/data-arcade="([a-z]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids, ['ouvido', 'genius', especial, ...som.desafios.jogos], modulo);
    for (const id of ids) assert.match(js, new RegExp(`const JOGOS = \\{[^}]*\\b${id}\\b`), `${id} sem jogo no arcade.js`);
    // placar de todos os jogos novos é aceito
    const cat = catalogoJogos(modulo);
    assert.ok(validarPlacar(modulo, { jogo: 'fliperama:ouvido', valor: '10', total: '12' }));
    assert.ok(validarPlacar(modulo, { jogo: 'fliperama:genius', valor: '12' }));
    assert.equal(Boolean(validarPlacar(modulo, { jogo: 'fliperama:genius-mic', valor: '6' })), modulo !== 'Bateria'); // Genius no instrumento
    assert.equal(validarPlacar(modulo, { jogo: 'fliperama:toque', valor: '10', total: '10' }), null); // entrou no Genius
    assert.equal(validarPlacar(modulo, { jogo: 'fliperama:ouvido', valor: '13', total: '12' }), null);
    // o Ritmo também no instrumento, música por música
    for (const m of ritmo.musicas) assert.ok(cat[`fliperama:ritmo-mic-${m.id}`]?.mic, `${modulo}: ritmo-mic-${m.id}`);
    const e = som.especial;
    if (e.musicas) {
      assert.ok(e.musicas.length >= 3);
      for (const m of e.musicas) {
        assert.ok(cat[`fliperama:${e.id}-${m.id}`], m.id);
        for (const [t, p] of m.notas) assert.ok(t >= 0 && p >= 0 && p < e.pistas.length, `${e.id}-${m.id}: pista`);
      }
    }
    if (e.id === 'guiado') { assert.ok(validarPlacar(modulo, { jogo: 'fliperama:guiado', valor: '95' })); assert.ok(ritmo.pistas.every((p) => p.midi >= som.de && p.midi <= som.ate), 'teclado cobre as 8 notas'); }
    if (e.id === 'groove') {
      assert.ok(e.grooves.length >= 5);
      for (const g of e.grooves) for (const l of ['chimbal', 'caixa', 'bumbo']) assert.ok(g[l].every((k) => Number.isInteger(k) && k >= 0 && k < 8), `${g.titulo}: ${l}`);
      assert.ok(validarPlacar(modulo, { jogo: 'fliperama:groove', valor: '6' }));
    }
    if (som.tipo === 'corda' || som.tipo === 'baixo') assert.ok(som.cordas.length === (som.tipo === 'baixo' ? 4 : 6) && som.casas >= 3);
  }
  // o jogo de um instrumento não vale no outro
  assert.equal(validarPlacar('Teclado', { jogo: 'fliperama:groove', valor: '3' }), null);
  assert.equal(validarPlacar('Bateria', { jogo: 'fliperama:batida-pop', valor: '300' }), null);
  // músicas com 8 notas (Si e Dó agudo) no Ritmo
  const mus = arcadeDo('Violão').ritmo.musicas;
  for (const id of ['escala-completa', 'kumbaya', 'susana', 'ninar', 'graca']) assert.ok(mus.some((m) => m.id === id), id);
  assert.ok(mus.some((m) => m.notas.some(([, p]) => p === 7)), 'alguma música usa o Dó agudo');
});

test('jogos no instrumento: tirar de ouvido, toque o acorde e segure o tempo, sempre com a opção na tela', async () => {
  const { arcadeDo, FIGURAS } = await import('../src/jogos.js');
  const { validarPlacar, catalogoJogos } = await import('../src/historico.js');
  const js = readFileSync(new URL('../public/aluno/arcade.js', import.meta.url), 'utf8');
  const ESPERADO = { Violão: ['ouvir', 'acorde'], Guitarra: ['ouvir', 'acorde'], Baixo: ['ouvir'], Teclado: ['ouvir', 'acorde'], Bateria: ['microfone'] };
  for (const [modulo, jogos] of Object.entries(ESPERADO)) {
    const { som } = arcadeDo(modulo), d = som.desafios;
    assert.deepEqual(d.jogos, jogos, modulo);
    // ritmos do Ouvido (era o Ditado): cada compasso soma 4 tempos, com figuras conhecidas
    for (const nivel of d.ditados) for (const c of nivel) assert.equal(c.reduce((t, f) => t + FIGURAS[f].tempos, 0), 4, `${modulo}: ${c.join(' ')}`);
    assert.equal(d.ditados.length, 3);
    if (jogos.includes('acorde')) {
      assert.ok(d.acordes.length >= 6, `${modulo}: acordes`);
      for (const a of d.acordes) {
        if (a.desenho) { assert.match(a.desenho, /^[x0-4]{6}$/); assert.ok([...a.desenho].filter((c) => c !== 'x').length >= 3); }
        else { assert.equal(a.pcs.length, 3); for (const pc of a.pcs) assert.ok([...Array(som.ate - som.de + 1)].some((_, k) => (som.de + k) % 12 === pc), `${a.id}: tecla ${pc} fora do teclado`); }
      }
      // no instrumento (o microfone reconhece maior, menor e com quinta) e na tela (monte o acorde)
      assert.ok(d.acordes.filter((a) => /^[A-G](#|b)?(m|5)?$/.test(a.id)).length >= 4, `${modulo}: acordes que o microfone reconhece`);
      assert.ok(validarPlacar(modulo, { jogo: 'fliperama:acorde-mic', valor: '5', total: '6' }));
      assert.ok(validarPlacar(modulo, { jogo: 'fliperama:acorde', valor: '5', total: '6' }));
    } else assert.equal(validarPlacar(modulo, { jogo: 'fliperama:acorde-mic', valor: '5', total: '6' }), null);
    assert.equal(validarPlacar(modulo, { jogo: 'fliperama:ditado', valor: '7', total: '8' }), null); // entrou no Ouvido
    assert.equal(Boolean(validarPlacar(modulo, { jogo: 'fliperama:microfone', valor: '88' })), modulo === 'Bateria');
    assert.equal(Boolean(validarPlacar(modulo, { jogo: 'fliperama:ouvir-mic', valor: '420' })), jogos.includes('ouvir'));
    assert.equal(Boolean(validarPlacar(modulo, { jogo: 'fliperama:ouvir', valor: '420' })), jogos.includes('ouvir'));
    // os jogos no instrumento ficam marcados (missão e medalha do microfone)
    const cat = catalogoJogos(modulo);
    for (const [k, def] of Object.entries(cat)) if (/-mic(-|$)|:microfone$/.test(k)) assert.ok(def.mic, k);
  }
  // cada jogo que escuta tem a escolha "No instrumento" / "Na tela" e usa a mesma escuta de notas
  for (const f of ['function genius()', 'function ouvir()', 'function acorde()']) {
    const corpoF = js.slice(js.indexOf(f), js.indexOf('\n  }\n', js.indexOf(f)));
    assert.match(corpoF, /escolherModo\(/, f);
  }
  assert.match(js, /function escutarNotas/);
  assert.match(js, /name="rt-modo"/); // Ritmo: na tela ou no instrumento
  assert.match(js, /window\.ACORDE/);
  // o violão tem os 4 acordes da aula 1 no Toque o acorde
  const v = arcadeDo('Violão').som.desafios.acordes.map((a) => a.id);
  for (const id of ['G', 'D', 'Em', 'C']) assert.ok(v.includes(id), id);
});

test('motivação: missões do dia, XP, nível, medalhas e desafio da semana com placar da turma', async () => {
  const M = await import('../src/motivacao.js');
  // Missões: a fase da trilha sempre primeiro; as outras duas iguais para o mesmo aluno e dia, e mudam com o dia.
  const a = M.missoesDoDia(7, '2026-11-29'), b = M.missoesDoDia(7, '2026-11-29');
  assert.equal(a[0].id, 'fase');
  assert.equal(a.length, 3);
  assert.deepEqual(a.map((m) => m.id), b.map((m) => m.id));
  const dias = Array.from({ length: 14 }, (_, i) => M.missoesDoDia(7, `2026-12-${String(i + 1).padStart(2, '0')}`).map((m) => m.id).join());
  assert.ok(new Set(dias).size > 3);
  // Nível: 100, 300, 600, 1000.
  assert.deepEqual([0, 99, 100, 299, 300, 1000].map((x) => M.nivelDe(x).n), [1, 1, 2, 2, 3, 5]);
  // Semana: começa na segunda, rodízio fixo, limites em UTC (meia-noite de Brasília = 03:00).
  const s = M.desafioDaSemana('2026-11-29');
  assert.deepEqual([s.segunda, s.domingo, s.de, s.ate, s.jogo], ['2026-11-23', '2026-11-29', '2026-11-23 03:00:00', '2026-11-30 03:00:00', 'fliperama:genius']);
  assert.equal(M.desafioDaSemana('2026-11-30').jogo, 'fliperama:relampago');
  assert.equal(M.desafioDaSemana('2026-12-21').jogo, 'fliperama:genius'); // rodízio de 4: Genius, Relâmpago, Ouvido e Memória de som
  assert.equal(M.desafioDaSemana('2026-12-14').jogo, 'fliperama:memoria');

  // Estado: um dia com as 3 missões cumpridas.
  const aluno = { id: 7, modulo: 'Violão', nome: 'Ana Clara', idade: 14 };
  const dia = '2026-11-29', ms = M.missoesDoDia(7, dia).map((m) => m.id);
  const placares = [{ id: 1, jogo: 'fliperama:genius', valor: 11, total: null, estrelas: 3, feita_em: '2026-11-29 13:00:00' }];
  const extra = { sala: 'fliperama:ouvido', fliperama: 'fliperama:memoria', ritmo: 'fliperama:ritmo-ode', estrelas: 'fliperama:relampago', memoria: 'fliperama:memoria', desafio: 'fliperama:genius-mic', semana: 'fliperama:genius', genius: 'fliperama:genius' };
  for (const id of ms.slice(1)) for (let i = 0; i < 2; i++) placares.push({ id: placares.length + 1, jogo: extra[id], valor: 5, total: 10, estrelas: 3, feita_em: '2026-11-29 14:00:00' });
  const dados = { partidas: [{ id: 1, fase: 'a1-notas', xp: 85, concluida: 1, feita_em: '2026-11-29 12:00:00' }], placares, presencas: [], progresso: [], provas: [{ acertos: 10, total: 10 }] };
  const e = M.estadoMotivacao(aluno, dados, new Date('2026-11-29T20:00:00Z'));
  assert.ok(e.missoes.every((m) => m.feita));
  assert.equal(e.xp, 85 + 3 * M.XP_MISSAO + M.XP_DIA_COMPLETO);
  const ganhas = e.medalhas.filter((m) => m.ganha).map((m) => m.id);
  for (const id of ['dia-completo', 'genius-10', 'prova-10', 'tres-estrelas']) assert.ok(ganhas.includes(id), id);
  assert.ok(!ganhas.includes('ofensiva-3'));
  assert.match(M.missoesHTML(e), /3 de 3/);
  assert.match(M.medalhasHTML(e), /medalha--ganha/);
  // Ofensiva: a maior sequência de dias com fase concluída.
  const seq = ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-25'].map((d, i) => ({ id: i, fase: 'a1-notas', xp: 10, concluida: 1, feita_em: `${d} 15:00:00` }));
  assert.ok(M.estadoMotivacao(aluno, { partidas: seq }).medalhas.find((m) => m.id === 'ofensiva-3').ganha);

  // Apelido
  assert.deepEqual(M.validarApelido('  Ana   Rock '), { apelido: 'Ana Rock' });
  assert.deepEqual(M.validarApelido(''), { apelido: null });
  assert.ok(M.validarApelido('a').erro);
  assert.ok(M.validarApelido('<b>oi</b>').erro);
  assert.ok(M.validarApelido('61999990000').erro);

  // Placar: adulto aparece pelo primeiro nome; menor só se escolher; nomes repetidos ganham a inicial;
  // quem está escondido se vê ("só você vê") e some para os outros.
  const def = { melhor: 'maior', fmt: (v) => `seq ${v}` };
  const alunos = [
    { id: 1, nome: 'Pedro Souza', idade: 30 }, { id: 2, nome: 'Pedro Lima', idade: 25 },
    { id: 3, nome: 'Davi Rocha', idade: 12 }, { id: 4, nome: 'Bia Melo', idade: 13, placar_mostrar: 1, apelido: 'Bia do Teclado' },
    { id: 5, nome: 'Carla Dias', idade: 40, placar_mostrar: 0 },
  ];
  const pl = [[1, 8], [2, 6], [3, 12], [4, 9], [5, 7], [1, 10]].map(([id, v], i) => ({ aluno_id: id, valor: v, total: null, feita_em: `2026-11-2${i % 9} 12:00:00` }));
  const visto = (eu) => M.montarPlacar(def, pl, alunos, eu).map((l) => `${l.pos}:${l.nome}${l.escondido ? '*' : ''}`);
  assert.deepEqual(visto(1), ['1:Pedro S.', '2:Bia do Teclado', '3:Pedro L.']);
  assert.deepEqual(visto(3), ['1:Davi*', '1:Pedro S.', '2:Bia do Teclado', '3:Pedro L.']);
  assert.deepEqual(visto(5), ['1:Pedro S.', '2:Bia do Teclado', '3:Carla*', '3:Pedro L.']);
  const html = M.semanaHTML({ ...s, def, linhas: M.montarPlacar(def, pl, alunos, 3) }, { modulo: 'Violão' });
  assert.match(html, /só você vê/);
  assert.doesNotMatch(html, /Davi/);
  assert.doesNotMatch(html, /Rocha|Souza|Carla/);

  // Na área do aluno: Jogos mostra missões e desafio; Eu mostra nível, medalhas e o formulário do placar.
  const env = ambiente();
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  const jogos = await (await ir(env, `${PROD}/aluno/jogos`, { cookie })).text();
  assert.match(jogos, /Missões do dia/);
  assert.match(jogos, /Desafio da semana/);
  assert.match(jogos, /data-nivel/);
  assert.match(jogos, /\/aluno\/missoes\.js/);
  const conta = await (await ir(env, `${PROD}/aluno/conta`, { cookie })).text();
  for (const t of ['Nível 1', 'Medalhas', 'Placar da turma', 'name="apelido"']) assert.ok(conta.includes(t), t);
  assert.doesNotMatch(conta, /name="mostrar" value="1" checked/); // Heitor tem 11 anos: o padrão é não aparecer
  // Jogar o desafio da semana devolve o placar da turma novo; o menor escondido se vê.
  const semana = M.desafioDaSemana();
  let j = await (await ir(env, `${PROD}/aluno/jogos/placar`, { metodo: 'POST', dados: { jogo: semana.jogo, valor: 8, total: semana.jogo.match(/ouvido|vf/) ? 10 : '', estrelas: 2 }, cookie, json: true })).json();
  assert.equal(j.ok, true);
  assert.match(j.motivacao.semanaHTML, /só você vê/);
  // Escolher aparecer, com apelido.
  let r = await ir(env, `${PROD}/aluno/placar`, { metodo: 'POST', dados: { mostrar: '1', apelido: 'Heitão' }, cookie });
  assert.equal(r.status, 303);
  assert.deepEqual({ ...env.DB.db.prepare("SELECT placar_mostrar, apelido FROM alunos WHERE login = 'heitor.almeida'").get() }, { placar_mostrar: 1, apelido: 'Heitão' });
  r = await ir(env, `${PROD}/aluno/placar`, { metodo: 'POST', dados: { mostrar: '1', apelido: 'x' }, cookie });
  assert.match(decodeURIComponent(r.headers.get('location')), /apelido precisa/);
  const r2 = await ir(env, `${PREVIA}/aluno/placar`, { metodo: 'POST', dados: { mostrar: '0', apelido: '' }, cookie: (await entrar(env, PREVIA, 'heitor.almeida', '61988887777')).cookie });
  assert.match(decodeURIComponent(r2.headers.get('location')), /Prévia/);
  j = await (await ir(env, `${PROD}/aluno/jogos/placar`, { metodo: 'POST', dados: { jogo: semana.jogo, valor: 9, total: semana.jogo.match(/ouvido|vf/) ? 10 : '', estrelas: 2 }, cookie, json: true })).json();
  assert.match(j.motivacao.semanaHTML, /Heitão/);
});

test('gravações para o professor, resumo da semana no WhatsApp e alunos sumidos', async () => {
  const G = await import('../src/gravacoes.js');
  const A = await import('../src/acompanhamento.js');
  // Range do áudio (o Safari do iPhone pede assim)
  assert.deepEqual(G.lerRange('bytes=0-1', 100), { ini: 0, fim: 1 });
  assert.deepEqual(G.lerRange('bytes=10-', 100), { ini: 10, fim: 99 });
  assert.deepEqual(G.lerRange('bytes=-20', 100), { ini: 80, fim: 99 });
  assert.equal(G.lerRange('bytes=200-', 100), 'invalido');
  assert.equal(G.lerRange('', 100), null);
  assert.equal(G.tipoBase('audio/webm;codecs=opus'), 'audio/webm');

  // R2 de mentira
  const ADMIN = 'https://aulasonline.adoremore.com.br';
  const r2 = new Map();
  const env = ambiente();
  env.GRAVACOES = {
    put: async (k, v, o) => { r2.set(k, { bytes: new Uint8Array(v), tipo: o?.httpMetadata?.contentType }); },
    get: async (k, o) => { const x = r2.get(k); if (!x) return null; const b = o?.range ? x.bytes.slice(o.range.offset, o.range.offset + o.range.length) : x.bytes; return { body: b }; },
    delete: async (k) => { r2.delete(k); },
  };
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  const heitor = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'heitor.almeida'").get().id;
  const enviar = (base, campos, c = cookie) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(campos)) fd.set(k, v);
    return worker.fetch(new Request(`${base}/aluno/gravacoes`, { method: 'POST', body: fd, headers: { origin: base, cookie: c, accept: 'application/json' } }), env);
  };
  const audio = new File([new Uint8Array(1000).fill(7)], 'g.webm', { type: 'audio/webm;codecs=opus' });
  // a página mostra o gravador
  const ferr = await (await ir(env, `${PROD}/aluno/ferramentas`, { cookie })).text();
  assert.match(ferr, /Gravar para o Prof Júnior/);
  assert.match(ferr, /\/aluno\/gravador\.js/);
  // envio
  let r = await enviar(PROD, { audio, segundos: '42', titulo: 'Troca G para D', recado: 'O D sai abafado' });
  assert.equal((await r.json()).ok, true);
  const g = env.DB.db.prepare('SELECT * FROM gravacoes').get();
  assert.equal(g.aluno_id, heitor);
  assert.equal(g.tipo, 'audio/webm');
  assert.equal(g.segundos, 42);
  assert.ok(r2.has(g.chave));
  // formato errado, vazio e prévia
  assert.equal((await enviar(PROD, { audio: new File(['x'], 'a.txt', { type: 'text/plain' }) })).status, 400);
  assert.equal((await enviar(PROD, { segundos: '3' })).status, 400);
  const cPrevia = (await entrar(env, PREVIA, 'heitor.almeida', '61988887777')).cookie;
  assert.match((await (await enviar(PREVIA, { audio }, cPrevia)).json()).aviso, /Prévia/);
  assert.equal(env.DB.db.prepare('SELECT count(*) AS n FROM gravacoes').get().n, 1);
  // o aluno ouve a dele (inteira e por pedaço)
  r = await worker.fetch(new Request(`${PROD}/aluno/gravacoes/${g.id}/audio`, { headers: { cookie } }), env);
  assert.equal(r.status, 200);
  assert.equal((await r.arrayBuffer()).byteLength, 1000);
  r = await worker.fetch(new Request(`${PROD}/aluno/gravacoes/${g.id}/audio`, { headers: { cookie, range: 'bytes=0-1' } }), env);
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('content-range'), 'bytes 0-1/1000');
  // outro aluno não ouve
  const cLivia = (await entrar(env, PROD, 'livia.costa', '61999990000')).cookie;
  assert.equal((await worker.fetch(new Request(`${PROD}/aluno/gravacoes/${g.id}/audio`, { headers: { cookie: cLivia } }), env)).status, 404);

  // Só a coordenação (Lucas) ouve e comenta; professor nenhum vê as gravações.
  const { rotasAdminProfessores } = await import('../src/professor.js');
  const up = new URL(`${ADMIN}/admin/professores/novo`);
  const fp = new FormData(); fp.set('nome', 'Ana Prof'); fp.set('email', 'ana@exemplo.com'); fp.set('telefone', '61911112222'); fp.set('instrumento', 'Violão');
  await rotasAdminProfessores(new Request(up, { method: 'POST', body: fp, headers: { origin: up.origin } }), env, up);
  await profsComSenha(env);
  const cAna = cookieDe(await ir(env, `${PROD}/prof/entrar`, { metodo: 'POST', dados: { email: 'ana@exemplo.com', senha: '61911112222' } }));
  const turmaProf = await (await ir(env, `${PROD}/prof/alunos`, { cookie: cAna })).text();
  assert.doesNotMatch(turmaProf, /\/prof\/gravacoes/);
  const rp = await ir(env, `${PROD}/prof/gravacoes`, { cookie: cAna });
  assert.doesNotMatch(await rp.text(), /O D sai abafado/);
  assert.notEqual((await ir(env, `${PROD}/prof/gravacoes/${g.id}/audio`, { cookie: cAna })).status, 200);
  const { rotasGravacoesEquipe } = await import('../src/gravacoes.js');
  const { NOMES_MODULOS } = await import('../src/conteudo.js');
  const equipe = (u, init) => rotasGravacoesEquipe(new Request(u, init), env, new URL(u), { base: '/admin/gravacoes', autor: 'Prof Júnior', modulos: NOMES_MODULOS, pagina: (c) => new Response(c) });
  const lista = await (await equipe(`${ADMIN}/admin/gravacoes`)).text();
  assert.match(lista, /Heitor Rafael/);
  assert.match(lista, /O D sai abafado/);
  assert.match(lista, /1 gravação espera/);
  assert.equal((await equipe(`${ADMIN}/admin/gravacoes/${g.id}/audio`)).status, 200);
  const fc = new FormData(); fc.set('id', String(g.id)); fc.set('comentario', 'Boa! Aperte mais a corda 3 no D.');
  r = await equipe(`${ADMIN}/admin/gravacoes/comentar`, { method: 'POST', body: fc, headers: { origin: ADMIN } });
  assert.equal(r.status, 303);
  assert.deepEqual({ ...env.DB.db.prepare('SELECT comentario, comentado_por, comentario_visto FROM gravacoes').get() }, { comentario: 'Boa! Aperte mais a corda 3 no D.', comentado_por: 'Prof Júnior', comentario_visto: 0 });
  // o aluno vê o aviso na página de aulas; ao abrir as ferramentas, o comentário fica visto
  assert.match(await (await ir(env, `${PROD}/aluno`, { cookie })).text(), /O Prof Júnior comentou a sua gravação/);
  const f2 = await (await ir(env, `${PROD}/aluno/ferramentas`, { cookie })).text();
  assert.match(f2, /Aperte mais a corda 3/);
  assert.match(f2, /grav__coment--novo/);
  assert.equal(env.DB.db.prepare('SELECT comentario_visto FROM gravacoes').get().comentario_visto, 1);
  assert.doesNotMatch(await (await ir(env, `${PROD}/aluno`, { cookie })).text(), /O Prof Júnior comentou/);
  // a coordenação vê todas
  // apagar
  r = await ir(env, `${PROD}/aluno/gravacoes/apagar`, { metodo: 'POST', dados: { id: g.id }, cookie });
  assert.equal(r.status, 303);
  assert.equal(r2.size, 0);
  assert.equal(env.DB.db.prepare('SELECT count(*) AS n FROM gravacoes').get().n, 0);

  // Resumo da semana: o responsável recebe na terceira pessoa; o adulto, na segunda.
  const agora = new Date('2026-11-29T20:00:00Z');
  const heitorAluno = { id: heitor, nome: 'Heitor Rafael Fernandes Almeida', modulo: 'Violão', responsavel: 'Mãe do Heitor', whatsapp_de: 'responsavel', idade: 11 };
  const dados = {
    placares: [{ id: 1, jogo: 'fliperama:genius', valor: 4, estrelas: 1, feita_em: '2026-11-28 15:00:00' }, { id: 2, jogo: 'fliperama:memoria', valor: 12, estrelas: 2, feita_em: '2026-11-26 15:00:00' }],
    partidas: [{ id: 1, fase: 'a1-notas', xp: 80, concluida: 1, feita_em: '2026-11-28 14:00:00' }],
    provas: [{ prova: 'violao-p1', acertos: 8, total: 10, feita_em: '2026-11-28 16:00:00' }],
    progresso: [{ item: 'violao-1-postura', feito_em: '2026-10-01 10:00:00' }],
    vistas: [{ encontro: 'aula-2026-11-28', versao: 'resumo', ultima_em: '2026-11-28 23:00:00', primeira_em: '2026-11-28 23:00:00' }],
    presencas: [{ data: '2026-11-28', status: 'presente' }],
  };
  const res = A.resumoSemana(heitorAluno, dados, agora);
  assert.match(res.texto, /^Oi, Mãe!/);
  assert.match(res.texto, /Resumo da semana de Heitor nas aulas de música \(23\/11 a 29\/11\)/);
  assert.match(res.texto, /Treinou em 2 dias/);
  assert.match(res.texto, /Presença no sábado 28\/11: presente/);
  assert.match(res.texto, /Fez a .*: 8\/10/);
  assert.match(res.texto, /Chegou na fase 1 de \d+ da trilha/);
  assert.match(res.texto, /Ganhou \d+ XP/);
  assert.doesNotMatch(res.texto, /exercício/); // o exercício foi em outubro
  const vazio = A.resumoSemana({ ...heitorAluno, responsavel: null, whatsapp_de: null, idade: 30 }, { placares: [], partidas: [], provas: [], progresso: [], vistas: [], presencas: [] }, agora);
  assert.match(vazio.texto, /^Oi, Heitor!\nSeu resumo/);
  assert.match(vazio.texto, /você não entrou/);

  // Sumidos: mais de 7 dias sem nada; quem nunca entrou conta 7 dias depois do acesso criado.
  assert.equal(A.sumido({ ultimo_acesso: '2026-11-25 10:00:00' }, undefined, agora), null);
  assert.deepEqual(A.sumido({ ultimo_acesso: '2026-11-10 10:00:00' }, { ...dados, placares: [], partidas: [], provas: [], vistas: [], progresso: [] }, agora), { dias: 19, nunca: false });
  assert.equal(A.sumido({ ultimo_acesso: '2026-11-10 10:00:00' }, dados, agora), null); // jogou dia 28
  assert.deepEqual(A.sumido({ criado_em: '2026-11-01 10:00:00' }, undefined, agora), { dias: 28, nunca: true });
  assert.equal(A.sumido({ criado_em: '2026-11-27 10:00:00' }, undefined, agora), null);
  assert.match(A.mensagemSumido({ nome: 'Ana Clara', responsavel: 'Mãe da Ana', whatsapp_de: 'responsavel' }, { dias: 9 }), /Faz 9 dias que Ana não entra/);

  // Painel: resumo da semana em cada aluno e a lista de sumidos; o professor vê os sumidos sem botão de WhatsApp.
  env.DB.db.prepare("UPDATE alunos SET criado_em = '2026-10-01 10:00:00'").run();
  env.DB.db.prepare("UPDATE alunos SET ultimo_acesso = '2026-10-02 10:00:00' WHERE modulo = 'Violão'").run();
  const u = new URL(`${ADMIN}/admin/alunos`);
  const painel = await (await rotasAdminAlunos(new Request(u), env, u)).text();
  assert.match(painel, /Resumo da semana/);
  assert.match(painel, /Sumidos há mais de 7 dias/);
  assert.match(painel, /sumido há \d+ dias/);
  const turma = await (await ir(env, `${PROD}/prof/alunos`, { cookie: cAna })).text();
  assert.match(turma, /Sumidos há mais de 7 dias/);
  assert.doesNotMatch(turma, /wa\.me/);
});

test('app instalável, certificado do módulo e turma de fevereiro', async () => {
  const ler = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  // PWA: manifesto, ícones, service worker e página sem internet
  const man = JSON.parse(ler('aluno/app.webmanifest'));
  assert.equal(man.start_url, '/aluno');
  assert.equal(man.scope, '/aluno');
  assert.equal(man.display, 'standalone');
  for (const i of man.icons) assert.ok(readdirSync(new URL('../public/img/', import.meta.url)).includes(i.src.split('/').pop()), i.src);
  assert.ok(man.icons.some((i) => i.purpose === 'maskable'));
  const sw = ler('sw.js');
  for (const u of sw.match(/const BASE = \[([^\]]+)\]/)[1].match(/'[^']+'/g).map((x) => x.slice(1, -1))) assert.ok(readFileSync(new URL(`../public${u}`, import.meta.url)), u);
  assert.match(sw, /\/aluno\/sair/); // ao sair, apaga as páginas guardadas
  const env = ambiente();
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  const aulas = await (await ir(env, `${PROD}/aluno`, { cookie })).text();
  assert.match(aulas, /rel="manifest" href="\/aluno\/app\.webmanifest"/);
  assert.match(aulas, /\/aluno\/app\.js/);
  assert.match(aulas, /data-instalar data-fechavel/);
  // o manifesto e a página sem internet saem dos arquivos, não caem na rota do aluno
  let pedidos = [];
  env.ASSETS = { fetch: async (r) => { pedidos.push(new URL(r.url).pathname); return new Response('arquivo'); } };
  await worker.fetch(new Request(`${PROD}/aluno/app.webmanifest`), env);
  await worker.fetch(new Request(`${PROD}/aluno/offline.html`), env);
  assert.deepEqual(pedidos, ['/aluno/app.webmanifest', '/aluno/offline.html']);

  // Certificado: todos os exercícios e 70% ou mais em todas as provas
  const { requisitosCertificado, paginaCertificado } = await import('../src/certificado.js');
  const aluno = { id: 7, nome: 'Heitor Rafael Fernandes Almeida', modulo: 'Violão' };
  const ex = exerciciosDo('Violão');
  const provas = MODULOS['Violão'] ? (await import('../src/conteudo.js')).conteudoDo('Violão').provas : [];
  const todos = ex.map((e, i) => ({ item: e.id, feito_em: `2026-12-0${1 + (i % 5)} 12:00:00` }));
  let r = requisitosCertificado(aluno, { progresso: todos.slice(1), provas: [] });
  assert.equal(r.completo, false);
  assert.equal(r.exercicios, ex.length - 1);
  const passou = provas.map((p) => ({ prova: p.id, acertos: p.perguntas.length, total: p.perguntas.length, feita_em: '2026-12-10 15:00:00' }));
  r = requisitosCertificado(aluno, { progresso: todos, provas: [...passou.slice(1), { prova: provas[0].id, acertos: 1, total: 6, feita_em: '2026-12-09 15:00:00' }] });
  assert.equal(r.completo, false);
  assert.deepEqual(r.faltamProvas, [provas[0].titulo]);
  r = requisitosCertificado(aluno, { progresso: todos, provas: [...passou, { prova: provas[0].id, acertos: 1, total: 6, feita_em: '2026-12-09 15:00:00' }] });
  assert.equal(r.completo, true);
  assert.equal(r.concluidoEm, '2026-12-10 15:00:00');
  const html = paginaCertificado(aluno, r);
  assert.match(html, /Heitor Rafael Fernandes Almeida/);
  assert.match(html, /módulo de Violão/);
  assert.match(html, /10 de dezembro de 2026/);
  assert.match(html, /@page \{ size: A4 landscape/);
  // na área do aluno: antes de completar, a rota volta para a aba Eu; depois, mostra o certificado
  assert.equal((await ir(env, `${PROD}/aluno/certificado`, { cookie })).status, 303);
  assert.match(await (await ir(env, `${PROD}/aluno/conta`, { cookie })).text(), /Certificado do módulo/);
  const heitor = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'heitor.almeida'").get().id;
  for (const e of ex) env.DB.db.prepare('INSERT INTO progresso (aluno_id, item) VALUES (?, ?)').run(heitor, e.id);
  for (const p of passou) env.DB.db.prepare("INSERT INTO provas (aluno_id, prova, acertos, total, respostas) VALUES (?, ?, ?, ?, '[]')").run(heitor, p.prova, p.acertos, p.total);
  assert.match(await (await ir(env, `${PROD}/aluno/conta`, { cookie })).text(), /href="\/aluno\/certificado"/);
  const cert = await ir(env, `${PROD}/aluno/certificado`, { cookie });
  assert.equal(cert.status, 200);
  assert.match(await cert.text(), /Salvar em PDF/);
  // a coordenação emite o de qualquer um, com aviso quando ainda não está completo
  const livia = env.DB.db.prepare("SELECT id FROM alunos WHERE modulo = 'Teclado'").get().id;
  const u = new URL(`https://aulasonline.adoremore.com.br/admin/alunos/certificado?id=${livia}`);
  const c2 = await (await rotasAdminAlunos(new Request(u), env, u)).text();
  assert.match(c2, /Lívia Martins Gomes Da Costa/);
  assert.match(c2, /ainda não completo/);

  // Inscrições reabertas: a home leva à inscrição; a página de aulas e as dúvidas levam à lista da próxima turma quando encerrar
  assert.match(ler('index.html'), /href="\/aulas#inscricao">Fazer minha inscrição/);
  for (const f of ['aulas.html', 'duvidas.html']) assert.match(ler(f), /\/outras-aulas\?quero=fevereiro#outras-aulas/, f);
});

test('vídeos: envio direto, limite por dia, apagar depois da revisão e limpeza de 14 dias', async () => {
  const G = await import('../src/gravacoes.js');
  const ADMIN = 'https://aulasonline.adoremore.com.br';
  const r2 = new Map();
  const env = ambiente();
  env.GRAVACOES = {
    put: async (k, v) => { r2.set(k, new Uint8Array(v)); },
    get: async (k, o) => { const x = r2.get(k); if (!x) return null; return { body: o?.range ? x.slice(o.range.offset, o.range.offset + o.range.length) : x }; },
    delete: async (k) => { for (const x of [].concat(k)) r2.delete(x); },
  };
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  const enviar = (bytes, tipo, meta = {}, base = PROD, c = cookie) => worker.fetch(new Request(`${base}/aluno/gravacoes/enviar`, {
    method: 'POST', body: new Uint8Array(bytes).fill(1),
    headers: { origin: base, cookie: c, accept: 'application/json', 'content-type': tipo, 'content-length': String(bytes), 'x-gravacao': encodeURIComponent(JSON.stringify(meta)) },
  }), env);
  // a página tem os dois modos
  const ferr = await (await ir(env, `${PROD}/aluno/ferramentas`, { cookie })).text();
  assert.match(ferr, /data-modo="video"/);
  // vídeo pelo envio direto
  let r = await enviar(5000, 'video/mp4', { segundos: 61, titulo: 'Batida pop', recado: 'Olha a mão direita' });
  let j = await r.json();
  assert.equal(j.ok, true, j.erro);
  assert.match(j.aviso, /Vídeo enviado/);
  const v = env.DB.db.prepare("SELECT * FROM gravacoes WHERE tipo = 'video/mp4'").get();
  assert.deepEqual([v.segundos, v.titulo, v.recado, v.tamanho], [61, 'Batida pop', 'Olha a mão direita', 5000]);
  assert.ok(v.chave.endsWith('.mp4'));
  assert.ok(r2.has(v.chave));
  // áudio também vai pelo envio direto
  assert.equal((await (await enviar(800, 'audio/webm;codecs=opus', { segundos: 12 })).json()).ok, true);
  // formato errado, grande demais, vazio
  assert.equal((await enviar(10, 'image/png')).status, 400);
  assert.equal((await enviar(G.MAX_BYTES + 1, 'audio/webm')).status, 400);
  assert.match((await (await worker.fetch(new Request(`${PROD}/aluno/gravacoes/enviar`, { method: 'POST', headers: { origin: PROD, cookie, 'content-type': 'video/mp4', 'content-length': String(G.MAX_VIDEO_BYTES + 1) } }), env)).json()).erro, /grande demais/);
  // no máximo 3 vídeos por dia
  assert.equal((await (await enviar(100, 'video/webm')).json()).ok, true);
  assert.equal((await (await enviar(100, 'video/webm')).json()).ok, true);
  r = await enviar(100, 'video/webm');
  assert.equal(r.status, 429);
  assert.match((await r.json()).erro, /3 vídeos/);
  // prévia não grava
  const cPrevia = (await entrar(env, PREVIA, 'heitor.almeida', '61988887777')).cookie;
  assert.match((await (await enviar(100, 'video/mp4', {}, PREVIA, cPrevia)).json()).aviso, /Prévia/);

  // Prof Júnior comenta e apaga o vídeo de uma vez; o comentário fica
  const { NOMES_MODULOS } = await import('../src/conteudo.js');
  const equipe = (u, init) => G.rotasGravacoesEquipe(new Request(u, init), env, new URL(u), { base: '/admin/gravacoes', autor: 'Prof Júnior', modulos: NOMES_MODULOS, pagina: (c) => new Response(c) });
  const lista = await (await equipe(`${ADMIN}/admin/gravacoes`)).text();
  assert.match(lista, /Guardado agora/);
  assert.match(lista, /some em 14 dias/);
  assert.match(lista, /<video controls/);
  const f = new FormData(); f.set('id', String(v.id)); f.set('comentario', 'Boa batida! Solte o pulso.'); f.set('apagar', '1');
  r = await equipe(`${ADMIN}/admin/gravacoes/comentar`, { method: 'POST', body: f, headers: { origin: ADMIN } });
  assert.match(decodeURIComponent(r.headers.get('location')), /vídeo apagado/);
  const depois = env.DB.db.prepare('SELECT * FROM gravacoes WHERE id = ?').get(v.id);
  assert.equal(depois.comentario, 'Boa batida! Solte o pulso.');
  assert.equal(depois.apagado_por, 'revisão');
  assert.ok(depois.arquivo_apagado_em);
  assert.ok(!r2.has(v.chave));
  assert.equal((await worker.fetch(new Request(`${PROD}/aluno/gravacoes/${v.id}/audio`, { headers: { cookie } }), env)).status, 410);
  const aluno = await (await ir(env, `${PROD}/aluno/ferramentas`, { cookie })).text();
  assert.match(aluno, /O vídeo foi apagado depois da revisão/);
  assert.match(aluno, /Solte o pulso/);

  // cron: vídeo com mais de 14 dias sai sozinho; áudio fica
  env.DB.db.prepare("UPDATE gravacoes SET criada_em = datetime('now', '-15 days')").run();
  assert.equal(await G.limparVideos(env), 2);
  assert.equal(env.DB.db.prepare("SELECT count(*) AS n FROM gravacoes WHERE apagado_por = 'automático'").get().n, 2);
  assert.equal(env.DB.db.prepare("SELECT count(*) AS n FROM gravacoes WHERE tipo LIKE 'audio/%' AND arquivo_apagado_em IS NULL").get().n, 1);
  assert.equal(r2.size, 1);
  assert.equal(await G.limparVideos(env), 0);
  // o Worker tem o cron ligado
  assert.equal(typeof worker.scheduled, 'function');
  assert.match(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"crons": \["17 12 \* \* \*", "0 21 \* \* 3"\]/);
});

test('acompanhamento: minutos de treino e online, lição de casa, painel e resumo da semana', async () => {
  const T = await import('../src/treino.js');
  const A = await import('../src/acompanhamento.js');
  // validação do uso: só páginas e ferramentas conhecidas, segundos limitados
  assert.deepEqual(T.validarUso(JSON.stringify({ itens: [{ tipo: 'pagina', item: 'ferramentas', s: 90 }, { tipo: 'ferramenta', item: 'metronomo', s: 60, n: 1 }, { tipo: 'pagina', item: 'admin', s: 10 }, { tipo: 'ferramenta', item: 'metronomo', s: 99999 }] })),
    [{ tipo: 'pagina', item: 'ferramentas', s: 90, n: 0 }, { tipo: 'ferramenta', item: 'metronomo', s: 60, n: 1 }, { tipo: 'ferramenta', item: 'metronomo', s: 3600, n: 0 }]);
  assert.deepEqual(T.validarUso('lixo'), []);
  // Modo treino: só o item foco, até 2 horas de uma vez (o aluno pode ter treinado com o app fechado)
  assert.deepEqual(T.validarUso(JSON.stringify({ itens: [{ tipo: 'treino', item: 'foco', s: 99999 }, { tipo: 'treino', item: 'outro', s: 60 }] })), [{ tipo: 'treino', item: 'foco', s: 7200, n: 0 }]);
  assert.deepEqual(T.validarUso(JSON.stringify({ itens: Array(5).fill({ tipo: 'pagina', item: 'jogos', s: 3600 }) })), []);

  const env = ambiente();
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'heitor.almeida', '61988887777');
  const heitor = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'heitor.almeida'").get().id;
  // a página carrega o contador com a aba certa
  const ferr = await (await ir(env, `${PROD}/aluno/ferramentas`, { cookie })).text();
  assert.match(ferr, /\/aluno\/uso\.js" data-aba="ferramentas"/);
  assert.match(ferr, /\/aluno\/modo-treino\.js/);
  assert.ok(ferr.indexOf('id="modo-treino"') < ferr.indexOf('id="gravar"'), 'Modo treino vem antes do gravador');
  const usar = (itens, base = PROD, c = cookie, origin = base) => worker.fetch(new Request(`${base}/aluno/uso`, { method: 'POST', body: JSON.stringify({ itens }), headers: { origin, cookie: c, 'content-type': 'text/plain' } }), env);
  assert.equal((await usar([{ tipo: 'pagina', item: 'ferramentas', s: 600 }, { tipo: 'ferramenta', item: 'metronomo', s: 540, n: 1 }])).status, 204);
  assert.equal((await usar([{ tipo: 'pagina', item: 'ferramentas', s: 300 }, { tipo: 'ferramenta', item: 'metronomo', s: 300, n: 1 }])).status, 204);
  assert.deepEqual(env.DB.db.prepare("SELECT tipo, item, segundos, vezes FROM atividade WHERE aluno_id = ? ORDER BY tipo").all(heitor).map((x) => ({ ...x })),
    [{ tipo: 'ferramenta', item: 'metronomo', segundos: 840, vezes: 2 }, { tipo: 'pagina', item: 'ferramentas', segundos: 900, vezes: 0 }]);
  assert.equal((await usar([{ tipo: 'pagina', item: 'jogos', s: 60 }], PROD, cookie, 'https://outro.site')).status, 403);
  const cPrevia = (await entrar(env, PREVIA, 'heitor.almeida', '61988887777')).cookie;
  await usar([{ tipo: 'pagina', item: 'jogos', s: 60 }], PREVIA, cPrevia);
  assert.equal(env.DB.db.prepare("SELECT count(*) AS n FROM atividade WHERE item = 'jogos'").get().n, 0);

  // lição de casa: a coordenação cria para a turma de Violão
  const disp = T.itensDisponiveis('Violão');
  const ex = disp.exercicio[0].id;
  const f = (o) => { const x = new FormData(); for (const [k, v] of Object.entries(o)) for (const y of [].concat(v)) x.append(k, y); return x; };
  assert.match(T.validarLicao(f({ modulo: 'Violão', titulo: 'x' }), ['Violão']).erro, /nome/);
  assert.match(T.validarLicao(f({ modulo: 'Violão', titulo: 'Lição 1' }), ['Violão']).erro, /pelo menos uma/);
  assert.match(T.validarLicao(f({ modulo: 'Teclado', titulo: 'Lição 1', item: `exercicio:${ex}` }), ['Violão']).erro, /instrumento/);
  const adm = (caminho, dados) => { const u = new URL(`https://aulasonline.adoremore.com.br${caminho}`); return rotasAdminAlunos(new Request(u, { method: dados ? 'POST' : 'GET', body: dados ? f(dados) : undefined, headers: { origin: u.origin } }), env, u); };
  let r = await adm('/admin/licoes/nova', { modulo: 'Violão', titulo: 'Lição da aula 1', prazo: '2099-12-31', item: [`exercicio:${ex}`, 'jogo:fliperama:genius', 'exercicio:inventado'], 'min:metronomo': '10', gravacao: '1', treino: '20' });
  assert.match(decodeURIComponent(r.headers.get('location')), /Lição criada/);
  const l = env.DB.db.prepare('SELECT * FROM licoes').get();
  assert.deepEqual(JSON.parse(l.itens).map((i) => `${i.tipo}:${i.meta}`), ['exercicio:1', 'jogo:1', 'ferramenta:10', 'gravacao:1', 'treino:20']);
  assert.equal(l.criada_por, 'Prof Júnior');
  // o aluno vê na página de aulas; o metrônomo e o treino de antes da lição também contam (mesmo dia)
  env.DB.db.prepare("UPDATE licoes SET criada_em = datetime('now', '-1 minute')").run();
  let aulas = await (await ir(env, `${PROD}/aluno`, { cookie })).text();
  assert.match(aulas, /Lição de casa/);
  assert.match(aulas, /Lição da aula 1/);
  assert.match(aulas, /1 de 5/); // o metrônomo (14 de 10 min) já conta; o treino (15 de 20 min) ainda não
  // faz o exercício e joga o Genius: 3 de 5
  await ir(env, `${PROD}/aluno/progresso`, { metodo: 'POST', dados: { item: ex, feito: '1' }, cookie });
  await ir(env, `${PROD}/aluno/jogos/placar`, { metodo: 'POST', dados: { jogo: 'fliperama:genius', valor: 6, estrelas: 2 }, cookie, json: true });
  aulas = await (await ir(env, `${PROD}/aluno`, { cookie })).text();
  assert.match(aulas, /3 de 5/);
  // treina 21 minutos no Modo treino: o treino da lição (20 min) fica feito e o cartão mostra o tempo de hoje
  assert.equal((await usar([{ tipo: 'treino', item: 'foco', s: 1260 }])).status, 204);
  aulas = await (await ir(env, `${PROD}/aluno`, { cookie })).text();
  assert.match(aulas, /4 de 5/);
  assert.match(aulas, /id="modo-treino"[^>]*data-hoje="1260"/);
  assert.match(aulas, /data-mt-hoje>21</);
  assert.match(aulas, /Lição de casa: <b class="num" data-mt-meta-txt>20 de 20 min/);
  assert.ok(aulas.indexOf('id="modo-treino"') < aulas.indexOf('class="dever'), 'Modo treino vem antes da lição');
  const prog = T.progressoLicao(l, { ...(await (await import('../src/historico.js')).carregarHistorico(env, heitor)), ...(await T.carregarDoAluno(env, heitor)) });
  assert.deepEqual(prog.itens.map((i) => i.feito), [true, true, true, false, true]);

  // painel: tabela com minutos da semana, detalhe do aluno, lição com progresso por aluno
  const painel = await (await adm('/admin/acompanhamento')).text();
  assert.match(painel, /Treino da turma/);
  assert.match(painel, /Heitor Rafael/);
  assert.match(painel, /<b class="num">21 min<\/b><small>de treino<\/small><small class="num">15 min no app<\/small>/); // 21 min de treino, 900 s online
  assert.match(painel, /4\/5/);
  const det = await (await adm(`/admin/acompanhamento/aluno?id=${heitor}`)).text();
  assert.match(det, /Metrônomo/);
  assert.match(det, /14 min/);
  assert.match(det, /Treino e tempo online por dia/);
  assert.match(det, /<th scope="row">Treino<\/th><td class="num"><b>21 min<\/b>/);
  const lic = await (await adm('/admin/licoes?modulo=Violão')).text();
  assert.match(lic, /\d+ completaram<\/span>/);
  assert.match(lic, /aria-current="page"[^>]*>Lições</); // a aba marcada é Lições, não Treino
  assert.match(lic, /name="min:metronomo"/);
  // professor de teclado não vê a turma de violão nem cria lição para ela
  const { rotasAdminProfessores } = await import('../src/professor.js');
  const up = new URL('https://aulasonline.adoremore.com.br/admin/professores/novo');
  await rotasAdminProfessores(new Request(up, { method: 'POST', body: f({ nome: 'Robson Junior', email: 'robson@exemplo.com', telefone: '61987654321', instrumento: 'Teclado' }), headers: { origin: up.origin } }), env, up);
  await profsComSenha(env);
  const cRob = cookieDe(await ir(env, `${PROD}/prof/entrar`, { metodo: 'POST', dados: { email: 'robson@exemplo.com', senha: '61987654321' } }));
  const pr = await (await ir(env, `${PROD}/prof/acompanhamento`, { cookie: cRob })).text();
  assert.doesNotMatch(pr, /Heitor Rafael/);
  assert.match(pr, /Lívia/);
  r = await ir(env, `${PROD}/prof/licoes/nova`, { metodo: 'POST', dados: { modulo: 'Violão', titulo: 'Intrometida', item: `exercicio:${ex}` }, cookie: cRob });
  assert.match(decodeURIComponent(r.headers.get('location')), /instrumento/);
  assert.equal((await ir(env, `${PROD}/prof/acompanhamento/aluno?id=${heitor}`, { cookie: cRob })).status, 303);

  // resumo da semana: minutos, ferramentas e lição
  const acomp = await A.carregarAcompanhamento(env);
  const heitorAluno = env.DB.db.prepare("SELECT a.*, i.nome, i.idade, i.responsavel, i.whatsapp, i.whatsapp_de FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id WHERE a.id = ?").get(heitor);
  const res = A.resumoSemana(heitorAluno, acomp[heitor], new Date(), { licao: l });
  assert.match(res.texto, /Treinou 21 minutos no Modo treino/);
  assert.match(res.texto, /Ficou 15 minutos online no app/);
  assert.match(res.texto, /Ferramentas: Metrônomo 14 min/);
  assert.match(res.texto, /Lição de casa \(Lição da aula 1\): 4 de 5/);
  // a aba Eu conta o que fica registrado
  assert.match(await (await ir(env, `${PROD}/aluno/conta`, { cookie })).text(), /O que fica registrado/);
});

test('lição de casa com jogo que saiu conta o jogo novo (e o Treino livre conta a trilha)', async () => {
  const { progressoLicao } = await import('../src/treino.js');
  const licao = { modulo: 'Violão', criada_em: '2026-11-29 10:00:00', itens: JSON.stringify([{ tipo: 'jogo', id: 'fliperama:vf', meta: 1 }, { tipo: 'jogo', id: 'fliperama:toque', meta: 1 }, { tipo: 'jogo', id: 'treino:quiz', meta: 1 }, { tipo: 'jogo', id: 'fliperama:microfone', meta: 1 }]) };
  const dados = {
    placares: [{ jogo: 'fliperama:relampago', feita_em: '2026-11-29 11:00:00' }, { jogo: 'fliperama:genius', feita_em: '2026-11-29 11:00:00' }, { jogo: 'fliperama:genius-mic', feita_em: '2026-11-29 11:00:00' }],
    partidas: [{ fase: 'a1-notas', concluida: 1, feita_em: '2026-11-29 12:00:00' }],
  };
  const p = progressoLicao(licao, dados);
  assert.deepEqual(p.itens.map((i) => [i.nome, i.feito]), [['Jogar Quiz relâmpago', true], ['Jogar Genius', true], ['Jogar uma fase da trilha', true], ['Jogar Genius no instrumento', true]]);
  assert.ok(p.completa);
});

test('ícones: setas e símbolos de texto viraram os ícones do /icones.svg', () => {
  const ls = readdirSync;
  const sprite = readFileSync(new URL('../public/icones.svg', import.meta.url), 'utf8');
  const ids = new Set([...sprite.matchAll(/<symbol id="([a-z-]+)"/g)].map((m) => m[1]));
  const pastas = [['../src/', /\.js$/], ['../public/', /\.(html|js|css)$/], ['../public/aluno/', /\.(js|css)$/]];
  for (const [pasta, tipo] of pastas) for (const f of ls(new URL(pasta, import.meta.url)).filter((x) => tipo.test(x))) {
    const texto = readFileSync(new URL(pasta + f, import.meta.url), 'utf8');
    // sem comentários, onde as setas explicam o código
    const codigo = texto.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n').replace(/\/\/ .*$/gm, '');
    for (const g of ['←', '‹', '✕', '✓', '★', '▶', '🏆', '⏱', '♪', '▲', '◆', '■']) assert.ok(!codigo.includes(g), `${f}: ${g}`);
    // todo ícone usado existe no sprite
    for (const m of texto.matchAll(/icones\.svg#([a-z-]+)/g)) assert.ok(ids.has(m[1]), `${f}: #${m[1]}`);
    for (const m of texto.matchAll(/(?:ico|ICO)\('([a-z-]+)'/g)) assert.ok(ids.has(m[1]), `${f}: ${m[1]}`);
  }
});

test('login aceita o nome completo e acha o aluno certo pela senha', async () => {
  const { candidatosLogin } = await import('../src/aluno.js');
  assert.deepEqual(candidatosLogin('Maria fernanda nunes da Costa').slice(0, 2), ['maria.fernanda.nunes.da.costa', 'maria.costa']);
  assert.deepEqual(candidatosLogin('maria.costa'), ['maria.costa']);
  assert.ok(candidatosLogin('Davi Lucas Nunes Morais').includes('davi.morais'));
  assert.deepEqual(candidatosLogin('   '), []);
});

test('coordenação libera e recolhe provas; professor só vê o estado; lição com prova libera a prova', async () => {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) db.exec(readFileSync(`migrations/${f}`, 'utf8'));
  const env = { DB: { db, prepare: (q) => { const st = db.prepare(q); const w = (a = []) => ({ bind: (...b) => w(b), first: async () => st.get(...a) ?? null, all: async () => ({ results: st.all(...a) }), run: async () => st.run(...a) }); return w(); }, batch: async (l) => Promise.all(l.map((x) => x.run())) } };
  const f = (o) => { const x = new FormData(); for (const [k, v] of Object.entries(o)) for (const y of [].concat(v)) x.append(k, y); return x; };
  const adm = (caminho, dados) => { const u = new URL(`https://aulasonline.adoremore.com.br${caminho}`); return rotasAdminAlunos(new Request(u, { method: dados ? 'POST' : 'GET', body: dados ? f(dados) : undefined, headers: { origin: u.origin } }), env, u); };
  let pag = await (await adm('/admin/conteudo/provas?modulo=Viol%C3%A3o')).text();
  assert.ok(pag.includes('Ainda não liberada') && pag.includes('Liberar para os alunos'));
  let r = await adm('/admin/conteudo/liberar', { modulo: 'Violão', prova: 'violao-p1', liga: '1' });
  assert.match(decodeURIComponent(r.headers.get('location')), /liberada/);
  assert.deepEqual([...await provasLiberadas(env)], ['violao-p1']);
  pag = await (await adm('/admin/conteudo/provas?modulo=Viol%C3%A3o')).text();
  assert.ok(pag.includes('Liberada para os alunos') && pag.includes('Recolher'));
  r = await adm('/admin/conteudo/liberar', { modulo: 'Violão', prova: 'violao-p1', liga: '0' });
  assert.equal((await provasLiberadas(env)).size, 0);
  r = await adm('/admin/conteudo/liberar', { modulo: 'Violão', prova: 'inventada', liga: '1' });
  assert.match(decodeURIComponent(r.headers.get('location')), /não encontrada/);
  // prévia não grava
  const u = new URL('https://previa.aulas-musica.workers.dev/admin/conteudo/liberar');
  r = await rotasAdminAlunos(new Request(u, { method: 'POST', body: f({ modulo: 'Violão', prova: 'violao-p1', liga: '1' }), headers: { origin: u.origin } }), env, u);
  assert.equal((await provasLiberadas(env)).size, 0);
  // lição de casa com prova libera a prova
  r = await adm('/admin/licoes/nova', { modulo: 'Violão', titulo: 'Lição com prova', prazo: '2099-12-31', item: ['prova:violao-p1'] });
  assert.match(decodeURIComponent(r.headers.get('location')), /com a prova liberada/);
  assert.equal((await provasLiberadas(env)).size, 0, 'não libera para todo mundo: a prova vem com a lição');
  assert.ok((await (await import('../src/treino.js')).provasDoAluno(env, { modulo: 'Violão', professor_id: null })).has('violao-p1'));
});

test('inscrições reabertas: até 40 vagas e até sexta, 11/12, 18h; o acesso sai na hora', async (t) => {
  const { VAGAS, PRAZO } = await import('../src/index.js');
  assert.equal(VAGAS, 40);
  assert.equal(PRAZO.toISOString(), '2026-12-11T21:00:00.000Z');
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-05T12:00:00-03:00') });
  const env = ambiente(); // 3 inscrições
  // acesso privilegiado não ocupa vaga
  env.DB.db.prepare("INSERT INTO inscricoes (nome, idade, whatsapp, igreja, instrumento1, tem_instrumento, experiencia, pagamento, autorizo) VALUES ('Parente Privilegiado', 50, '61900000000', 'Nenhuma igreja', 'Violão', 'Não', 'Nunca toquei', 'Acesso privilegiado', 'Sim')").run();
  const inscricao = (nome, whats) => ({ nome, idade: '30', whatsapp: whats, igreja: 'Nenhuma igreja', instrumento1: 'Violão', tem_instrumento: 'Não', experiencia: 'Nunca toquei', pagamento: 'Sim, me comprometo', autorizo: 'Sim' });
  let v = await (await ir(env, `${PROD}/api/vagas`)).json();
  assert.deepEqual([v.aberta, v.restantes, v.vagas], [true, 37, 40]);
  let r = await ir(env, `${PROD}/api/inscricao`, { metodo: 'POST', dados: inscricao('Joana Teste Nova', '61911110000') });
  let j = await r.json();
  assert.equal(j.ok, true);
  assert.equal(j.login, 'joana.nova');
  assert.equal(j.grupo, null);
  assert.equal(env.DB.db.prepare("SELECT count(*) AS n FROM alunos WHERE login = 'joana.nova'").get().n, 1);
  // a home mostra inscrições de hoje e a hora da última (sem nomes); isento não conta
  v = await (await ir(env, `${PROD}/api/vagas`)).json();
  assert.equal(v.restantes, 36);
  assert.equal(v.hoje, 4);
  assert.match(v.ultima, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.ok(!JSON.stringify(v).includes('Joana'));
  // a nova aluna já entra com o nome completo e o WhatsApp
  assert.equal((await entrar(env, PROD, 'Joana Teste Nova', '61911110000')).r.status, 303);
  // enche até 40
  for (let i = 0; i < 36; i++) DB_INSC(env, i);
  v = await (await ir(env, `${PROD}/api/vagas`)).json();
  assert.deepEqual([v.aberta, v.restantes, v.motivo], [false, 0, 'vagas']);
  r = await ir(env, `${PROD}/api/inscricao`, { metodo: 'POST', dados: inscricao('Pedro Atrasado', '61922220000') });
  j = await r.json();
  assert.equal(r.status, 410);
  assert.equal(j.encerrado, 'vagas');
  assert.equal(env.DB.db.prepare("SELECT count(*) AS n FROM inscricoes WHERE pagamento <> 'Acesso privilegiado'").get().n, 40);
  // depois do prazo
  t.mock.timers.setTime(new Date('2026-12-11T18:00:01-03:00').getTime());
  r = await ir(env, `${PROD}/api/inscricao`, { metodo: 'POST', dados: inscricao('Pedro Atrasado', '61922220000') });
  assert.equal((await r.json()).encerrado, 'prazo');
  v = await (await ir(env, `${PROD}/api/vagas`)).json();
  assert.equal(v.motivo, 'prazo');
});
function DB_INSC(env, i) { env.DB.db.prepare(INSC).run(`Pessoa Numero${i} Teste`, 30, null, `(61) 9${String(10000000 + i)}`, 'Violão', null); }

test('acesso privilegiado: a coordenação cria; fica fora da chamada e da turma do professor, mas entra na área do aluno', async () => {
  const env = ambiente();
  const f = (o) => { const x = new FormData(); for (const [k, v] of Object.entries(o)) x.append(k, v); return x; };
  const adm = (caminho, dados) => { const u = new URL(`${PROD}${caminho}`); return rotasAdminAlunos(new Request(u, { method: dados ? 'POST' : 'GET', body: dados ? f(dados) : undefined, headers: { origin: u.origin } }), env, u); };
  let r = await adm('/admin/alunos/privilegiado', { nome: 'Lidia', idade: '60', whatsapp: '61999991111', instrumento: 'Teclado' });
  assert.match(decodeURIComponent(r.headers.get('location')), /nome completo/);
  r = await adm('/admin/alunos/privilegiado', { nome: 'Lidia Nunes Morais', idade: '60', whatsapp: '+55 (61) 99999-1111', instrumento: 'Teclado' });
  assert.match(decodeURIComponent(r.headers.get('location')), /login lidia\.morais/);
  const i = env.DB.db.prepare("SELECT * FROM inscricoes WHERE nome = 'Lidia Nunes Morais'").get();
  assert.equal(i.pagamento, 'Acesso privilegiado');
  assert.equal(i.whatsapp, '(61) 99999-1111');
  // entra na área do aluno
  assert.equal((await entrar(env, PROD, 'Lidia Nunes Morais', '61999991111')).r.status, 303);
  // aparece em Alunos com a etiqueta, mas não na chamada de Teclado
  assert.match(await (await adm('/admin/alunos')).text(), /acesso privilegiado/);
  const chamada = await (await adm('/admin/presenca?data=2026-11-28')).text();
  assert.ok(chamada.includes('Lívia Martins') && !chamada.includes('Lidia Nunes'));
  // não ocupa vaga
  const v = await (await ir(env, `${PROD}/api/vagas`)).json();
  assert.equal(v.restantes, 37);
});

test('primeiro acesso: entra com o WhatsApp, confirma o login com nome e guarda no próprio WhatsApp; irmãos no mesmo número escolhem quem entra', async () => {
  const env = ambiente();
  env.DB.db.prepare(INSC).run('Pedro Fernandes Almeida', 9, 'Mãe do Heitor', '(61) 98888-7777', 'Bateria', 'responsavel'); // irmão, mesmo WhatsApp
  await criarAcessos(env);
  // um número: entra direto e cai no primeiro acesso
  let { r, cookie } = await entrar(env, PROD, '61 99999-0000', '61999990000', { primeiroAcesso: true });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/aluno/primeiro-acesso');
  assert.equal((await ir(env, `${PROD}/aluno`, { cookie })).headers.get('location'), `${PROD}/aluno/primeiro-acesso`);
  let pag = await (await ir(env, `${PROD}/aluno/primeiro-acesso`, { cookie })).text();
  assert.match(pag, /value="livia\.costa"/);
  // login ocupado: sugere outro
  pag = await (await ir(env, `${PROD}/aluno/primeiro-acesso`, { metodo: 'POST', dados: { login: 'heitor.almeida' }, cookie })).text();
  assert.match(pag, /Já tem um aluno com o login heitor\.almeida/);
  pag = await (await ir(env, `${PROD}/aluno/primeiro-acesso`, { metodo: 'POST', dados: { login: '61999990000' }, cookie })).text();
  assert.match(pag, /começar com uma letra/);
  pag = await (await ir(env, `${PROD}/aluno/primeiro-acesso`, { metodo: 'POST', dados: { login: 'lu' }, cookie })).text();
  assert.match(pag, /pelo menos 3/);
  // salva (com acento e espaço vira login limpo) e mostra o botão para guardar no WhatsApp
  pag = await (await ir(env, `${PROD}/aluno/primeiro-acesso`, { metodo: 'POST', dados: { login: 'Lívia Gomes' }, cookie })).text();
  assert.match(pag, /Tudo pronto/);
  assert.match(pag, /https:\/\/wa\.me\/5561999990000\?text=/);
  assert.match(decodeURIComponent(pag.match(/wa\.me\/5561999990000\?text=([^"]+)/)[1]), /Login: livia\.gomes[\s\S]*Senha: este número de WhatsApp/);
  assert.equal(env.DB.db.prepare("SELECT login FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id WHERE i.nome LIKE 'L%via Martins%'").get().login, 'livia.gomes');
  assert.equal((await ir(env, `${PROD}/aluno`, { cookie })).status, 200);
  // depois: o login novo e o WhatsApp entram
  assert.equal((await entrar(env, PROD, 'livia.gomes', '61999990000')).r.headers.get('location'), '/aluno');
  assert.equal((await entrar(env, PROD, '61999990000', '61999990000')).r.headers.get('location'), '/aluno');
  // irmãos no mesmo número: pergunta quem vai entrar
  r = await ir(env, `${PROD}/aluno/entrar`, { metodo: 'POST', dados: { login: '(61) 98888-7777', senha: '61988887777' } });
  pag = await r.text();
  assert.match(pag, /Quem vai entrar\?/);
  assert.ok(pag.includes('Heitor Rafael') && pag.includes('Pedro Fernandes'));
  const ficha = pag.match(/name="ficha" value="([^"]+)"/)[1];
  const pedro = env.DB.db.prepare("SELECT a.id FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id WHERE i.nome LIKE 'Pedro%'").get().id;
  r = await ir(env, `${PROD}/aluno/entrar/quem`, { metodo: 'POST', dados: { ficha, id: String(pedro) } });
  assert.equal(r.status, 303);
  assert.match(r.headers.get('set-cookie'), new RegExp(`^aluno=${pedro}\\.`));
  // ficha adulterada ou de outro aluno não entra
  const livia = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'livia.gomes'").get().id;
  assert.equal((await ir(env, `${PROD}/aluno/entrar/quem`, { metodo: 'POST', dados: { ficha, id: String(livia) } })).headers.get('set-cookie'), null);
  assert.equal((await ir(env, `${PROD}/aluno/entrar/quem`, { metodo: 'POST', dados: { ficha: ficha.replace(/.$/, (c) => (c === 'x' ? 'y' : 'x')), id: String(pedro) } })).headers.get('set-cookie'), null); // troca sempre o último caractere (antes, ficha terminada em x não mudava)
  // senha errada pelo número: não entra
  assert.equal((await entrar(env, PROD, '61988887777', '61900000000')).r.status, 401);
});

test('estrelas nas fases da trilha: 3 sem errar, 2 com um erro, 1 com dois; contam na missão e na medalha de 3 estrelas', async () => {
  const { estrelasFase, resumoJogos } = await import('../src/jogos.js');
  assert.deepEqual([estrelasFase(6, 6), estrelasFase(5, 6), estrelasFase(4, 6), estrelasFase(2, 6)], [3, 2, 1, 1]);
  const agora = new Date('2026-12-01T15:00:00Z');
  const partidas = [
    { id: 1, fase: 'violao-1', acertos: 5, total: 6, xp: 50, concluida: 1, feita_em: '2026-12-01 14:00:00' },
    { id: 2, fase: 'violao-1', acertos: 6, total: 6, xp: 70, concluida: 1, feita_em: '2026-12-01 14:10:00' },
    { id: 3, fase: 'violao-2', acertos: 4, total: 6, xp: 40, concluida: 1, feita_em: '2026-12-01 14:20:00' },
  ];
  assert.deepEqual(resumoJogos(partidas, agora).estrelas, { 'violao-1': 3, 'violao-2': 1 });
  const { estadoMotivacao } = await import('../src/motivacao.js');
  const mot = estadoMotivacao({ id: 7, modulo: 'Violão' }, { partidas, placares: [] }, agora);
  assert.ok(mot.medalhas.find((m) => m.id === 'tres-estrelas').ganha);
});

test('professor com todos os instrumentos só mexe nos alunos marcados; lição com rascunho, início e escopo; prova liberada pelo professor', async () => {
  const env = ambiente();
  env.DB.db.prepare(INSC).run('Pedro Lima Souza', 30, null, '61 97777-2222', 'Violão', null);
  await criarAcessos(env);
  const { rotasAdminProfessores } = await import('../src/professor.js');
  const T = await import('../src/treino.js');
  const f = (o) => { const x = new FormData(); for (const [k, v] of Object.entries(o)) for (const y of [].concat(v)) x.append(k, y); return x; };
  const adm = (caminho, dados) => { const u = new URL(`${PROD}${caminho}`); return rotasAdminAlunos(new Request(u, { method: dados ? 'POST' : 'GET', body: dados ? f(dados) : undefined, headers: { origin: u.origin } }), env, u); };
  const aviso = async (r) => decodeURIComponent((await r).headers.get('location'));
  const up = new URL(`${PROD}/admin/professores/novo`);
  await rotasAdminProfessores(new Request(up, { method: 'POST', body: f({ nome: 'Robson Barros', email: 'robson@exemplo.com', telefone: '61987654321', instrumento: ['Violão', 'Guitarra', 'Baixo', 'Teclado', 'Bateria'], todos: '1' }), headers: { origin: up.origin } }), env, up);
  const id = (login) => env.DB.db.prepare('SELECT id FROM alunos WHERE login = ?').get(login).id;
  const rob = env.DB.db.prepare('SELECT id FROM professores').get().id;
  // só Pedro (Violão) é do Robson; Heitor (Violão) fica com a coordenação
  assert.match(await aviso(adm('/admin/alunos/professor', { id: id('pedro.souza'), professor: String(rob) })), /pedro\.souza agora é aluno de Robson/);
  const painelAlunos = await (await adm('/admin/alunos')).text();
  assert.match(painelAlunos, /action="\/admin\/alunos\/professor"/);
  assert.match(painelAlunos, new RegExp(`<option value="${rob}" selected>Robson Barros</option>`));
  for (const p of env.DB.db.prepare('SELECT id, telefone FROM professores').all()) env.DB.db.prepare('UPDATE professores SET senha_hash = ? WHERE id = ?').run(await hashSenha(p.telefone.replace(/\D/g, '')), p.id);
  const cRob = cookieDe(await ir(env, `${PROD}/prof/entrar`, { metodo: 'POST', dados: { email: 'robson@exemplo.com', senha: '61987654321' } }));
  const turma = await (await ir(env, `${PROD}/prof/alunos`, { cookie: cRob })).text();
  assert.match(turma, /Pedro Lima Souza/);
  assert.doesNotMatch(turma, /Heitor Rafael|Lívia|Maria fernanda/);
  const ch = await (await ir(env, `${PROD}/prof/presenca?data=2026-11-28`, { cookie: cRob })).text();
  assert.match(ch, /Pedro Lima Souza/);
  assert.doesNotMatch(ch, /Heitor Rafael/);
  assert.equal((await ir(env, `${PROD}/prof/alunos/historico?id=${id('heitor.almeida')}`, { cookie: cRob })).status, 303);

  // lição do Robson: só para os alunos dele; rascunho e agendada não aparecem; a prova vem quando a lição começa
  const heitor = { modulo: 'Violão', professor_id: null }, pedro = { modulo: 'Violão', professor_id: rob };
  const ex = T.itensDisponiveis('Violão').exercicio[0].id;
  const prof = (caminho, dados) => ir(env, `${PROD}${caminho}`, { metodo: 'POST', dados, cookie: cRob });
  assert.match(await aviso(prof('/prof/licoes/nova', { modulo: 'Violão', titulo: 'Rascunho do Robson', item: [`exercicio:${ex}`, 'prova:violao-p1'], rascunho: '1' })), /Rascunho guardado/);
  assert.match(await aviso(prof('/prof/licoes/nova', { modulo: 'Violão', titulo: 'Para sábado que vem', inicio: '2099-01-01', item: `exercicio:${ex}` })), /agendada para os seus alunos de Violão: aparece em 01\/01/);
  assert.match(await aviso(prof('/prof/licoes/nova', { modulo: 'Violão', titulo: 'Fim antes do começo', inicio: '2099-01-10', prazo: '2099-01-01', item: `exercicio:${ex}` })), /prazo vem antes/);
  let licoes = await T.carregarLicoes(env);
  assert.equal(T.licaoAtual(licoes, pedro), null, 'rascunho e agendada não valem ainda');
  assert.ok(!(await T.provasDoAluno(env, pedro)).has('violao-p1'));
  const lic = await (await ir(env, `${PROD}/prof/licoes?modulo=Violão`, { cookie: cRob })).text();
  assert.match(lic, /Rascunho<\/span>/);
  assert.match(lic, /Começa em 01\/01/);
  assert.match(lic, /Guardar rascunho/);
  assert.match(lic, /name="inicio"/);
  // publica o rascunho: vale para Pedro (aluno dele), não para Heitor
  const rasc = env.DB.db.prepare("SELECT id FROM licoes WHERE titulo = 'Rascunho do Robson'").get().id;
  assert.match(await aviso(prof('/prof/licoes/publicar', { id: rasc, agora: '1' })), /já veem/);
  licoes = await T.carregarLicoes(env);
  assert.equal(T.licaoAtual(licoes, pedro)?.titulo, 'Rascunho do Robson');
  assert.equal(T.licaoAtual(licoes, heitor), null);
  assert.ok((await T.provasDoAluno(env, pedro)).has('violao-p1'));
  assert.ok(!(await T.provasDoAluno(env, heitor)).has('violao-p1'));
  // a lição da coordenação vale para a turma toda, inclusive os alunos do Robson
  await adm('/admin/licoes/nova', { modulo: 'Violão', titulo: 'Da coordenação', item: `exercicio:${ex}` });
  env.DB.db.prepare("UPDATE licoes SET criada_em = datetime('now', '+1 minute') WHERE titulo = 'Da coordenação'").run();
  licoes = await T.carregarLicoes(env);
  assert.equal(T.licaoAtual(licoes, heitor)?.titulo, 'Da coordenação');
  assert.equal(T.licaoAtual(licoes, pedro)?.titulo, 'Da coordenação');
  // o Robson não publica nem apaga a lição da coordenação, e não vê ela na lista dele
  const coord = env.DB.db.prepare("SELECT id FROM licoes WHERE titulo = 'Da coordenação'").get().id;
  assert.match(await aviso(prof('/prof/licoes/apagar', { id: coord })), /não existe mais/);
  assert.doesNotMatch(await (await ir(env, `${PROD}/prof/licoes?modulo=Violão`, { cookie: cRob })).text(), /Da coordenação/);
  assert.match(await (await adm('/admin/licoes?modulo=Violão')).text(), /Rascunho do Robson[\s\S]*só os alunos do professor/);

  // prova: o Robson libera só para os alunos dele; a da coordenação ele só vê
  assert.match(await aviso(prof('/prof/conteudo/liberar', { modulo: 'Violão', prova: 'violao-p2', liga: '1' })), /liberada para os seus alunos de Violão/);
  assert.ok((await T.provasDoAluno(env, pedro)).has('violao-p2'));
  assert.ok(!(await T.provasDoAluno(env, heitor)).has('violao-p2'));
  let provasProf = await (await ir(env, `${PROD}/prof/conteudo/provas?modulo=Violão`, { cookie: cRob })).text();
  assert.match(provasProf, /Liberada para os seus alunos/);
  assert.match(provasProf, /Liberar para os seus alunos/);
  await adm('/admin/conteudo/liberar', { modulo: 'Violão', prova: 'violao-p1', liga: '1' });
  provasProf = await (await ir(env, `${PROD}/prof/conteudo/provas?modulo=Violão`, { cookie: cRob })).text();
  assert.match(provasProf, /Liberada pela coordenação para todos/);
  // a aba Provas do aluno mostra o que vale para ele
  const cPedro = (await entrar(env, PROD, 'pedro.souza', '61977772222')).cookie;
  const abaPedro = await (await ir(env, `${PROD}/aluno/provas`, { cookie: cPedro })).text();
  assert.match(abaPedro, /\/aluno\/prova\/violao-p2/);
  const cHeitor = (await entrar(env, PROD, 'heitor.almeida', '61988887777')).cookie;
  assert.equal((await ir(env, `${PROD}/aluno/prova/violao-p2`, { cookie: cHeitor })).status, 303);
  assert.equal((await ir(env, `${PROD}/aluno/prova/violao-p1`, { cookie: cHeitor })).status, 200);
});

test('feedback: validação, página do painel e botão na área do aluno', async () => {
  const { validarFeedback, paginaFeedback } = await import('../src/feedback.js');
  const { layout } = await import('../src/aluno.js');
  assert.equal(validarFeedback({ tipo: 'problema', texto: '   ' }), null); // sem mensagem
  assert.equal(validarFeedback({ tipo: 'spam', texto: 'oi' }), null); // tipo inventado
  const d = validarFeedback({ tipo: 'sugestao', texto: ' Ícone na carta ', pagina: '/aluno/jogos › memoria', tela: '390x844', aparelho: 'nave', navegador: 'x'.repeat(900) });
  assert.equal(d.texto, 'Ícone na carta');
  assert.equal(d.aparelho, ''); // só celular, tablet ou computador
  assert.equal(d.navegador.length, 400);
  assert.equal(validarFeedback({ tipo: 'outro', texto: 'a', pagina: 'https://outro.site' }).pagina, ''); // só caminho do próprio site
  const lista = [
    { id: 1, autor: 'Davi <b>', modulo: 'Bateria', tipo: 'problema', texto: 'Conferir dá a resposta', pagina: '/aluno/jogos › groove', tela: '390x844', aparelho: 'celular', navegador: 'Safari', status: 'novo', criado_em: '2026-12-03 19:01:00' },
    { id: 2, autor: 'Ana', modulo: 'Violão', tipo: 'elogio', texto: 'Amei', status: 'resolvido', criado_em: '2026-12-02 10:00:00' },
  ];
  const novos = paginaFeedback(lista, { url: new URL('https://x/admin/feedback') });
  assert.match(novos, /Conferir dá a resposta/);
  assert.match(novos, /Davi &#60;b&#62;/); // escapado
  assert.match(novos, /Página: \/aluno\/jogos › groove · Celular · Tela 390x844/);
  assert.doesNotMatch(novos, /Amei/); // resolvido fica fora de Novos
  assert.match(paginaFeedback(lista, { url: new URL('https://x/admin/feedback?ver=todos') }), /Amei/);
  const aluno = { id: 1, nome: 'Ana Souza', modulo: 'Violão' };
  assert.match(layout({ titulo: 'x', aluno, corpo: '' }), /data-feedback[\s\S]*fb-dialogo[\s\S]*\/aluno\/feedback\.js/);
  assert.doesNotMatch(layout({ titulo: 'x', aluno: { ...aluno, revisao: { base: '/admin/conteudo', voltar: '/admin', modulos: ['Violão'] } }, corpo: '' }), /data-feedback/); // modo revisão: não
});

test('insights: grupos, mensagem do grupo principal e regras de envio', async () => {
  const { insightDo, validarDisparo, paginaInsights, numerosDe } = await import('../src/insights.js');
  const agora = new Date('2026-12-03T15:00:00Z'); // quinta, 12h em Brasília
  const base = { nome: 'Ana Souza', modulo: 'Violão', whatsapp: '61988887777', login: 'ana.souza', criado_em: '2026-11-20 10:00:00', presentes: 1, chamadas: 1 };
  // nunca criou o acesso: a mensagem é a do acesso (login e senha)
  const novo = insightDo({ ...base, id: 1, acesso_criado_em: null }, {}, { agora });
  assert.deepEqual(novo.grupos, ['sem_acesso']);
  assert.match(novo.mensagem, /\*Login:\* ana\.souza/);
  assert.ok(novo.pode_mandar);
  // entrou há 2 dias, não treinou, faltou no sábado e tem prova liberada: a prova vem primeiro
  const ativo = { ...base, id: 2, acesso_criado_em: '2026-11-21 10:00:00', ultimo_acesso: '2026-12-01 20:00:00' };
  const dados = { presencas: [{ data: '2026-11-28', status: 'falta' }], provas: [], atividade: [] };
  const x = insightDo(ativo, dados, { agora, ultimaAula: '2026-11-28', liberadas: new Set(['violao-p1']) });
  assert.deepEqual(x.grupos, ['prova', 'faltou', 'sem_treino']);
  assert.match(x.mensagem, /liberada para você[\s\S]*\/aluno\/provas/);
  // destaque: 40 minutos de treino na semana; e mensagem mandada há 2 dias bloqueia o bot
  const ok = insightDo(ativo, { atividade: [{ dia: '2026-12-02', tipo: 'treino', item: 'foco', segundos: 2400, vezes: 1 }] }, { agora, ultimoDisparo: { feito_em: '2026-12-01 12:00:00', grupo: 'sumido', canal: 'manual' } });
  assert.deepEqual(ok.grupos, ['destaque']);
  assert.equal(ok.pode_mandar, false);
  assert.match(ok.motivo, /Já recebeu/);
  // menor com responsável: fala com o responsável
  const menor = insightDo({ ...base, id: 3, acesso_criado_em: null, responsavel: 'Carla Lima', whatsapp_de: 'responsavel' }, {}, { agora });
  assert.equal(menor.destino.para, 'responsável');
  assert.match(menor.mensagem, /^Olá, Carla!/);
  // pediu para não receber
  assert.equal(insightDo({ ...base, id: 4, acesso_criado_em: null, sem_mensagens: 1 }, {}, { agora }).pode_mandar, false);
  // regras do bot: horário e intervalo; o envio manual sempre registra
  const lista = [novo, ok];
  assert.equal(validarDisparo({ aluno_id: 1, canal: 'bot' }, lista, agora).grupo, 'sem_acesso');
  assert.equal(validarDisparo({ aluno_id: 1, canal: 'bot' }, lista, new Date('2026-12-04T01:00:00Z')).status, 409); // 22h em Brasília
  assert.equal(validarDisparo({ aluno_id: 2, canal: 'bot' }, lista, agora).status, 409);
  assert.equal(validarDisparo({ aluno_id: 2, grupo: 'destaque' }, lista, agora).canal, 'manual');
  assert.equal(validarDisparo({ aluno_id: 9 }, lista, agora).status, 404);
  assert.equal(validarDisparo({ aluno_id: 1, grupo: 'pagamento' }, lista, agora).status, 400);
  // página: números e filtro "prontos"
  assert.deepEqual(numerosDe(lista), { alunos: 2, criaram: 1, ativos: 1, treino: 40, licao: null, prontos: 1, fila: 1, push: 0 }); // o do treino entrou ontem
  // a página abre na fila do WhatsApp, com Enviar e próximo
  const f = paginaInsights(lista, { url: new URL('https://x/admin/insights'), agora });
  assert.match(f, /data-fila[\s\S]*Enviar e próximo/);
  assert.equal((f.match(/ data-fila>/g) || []).length, 1); // o destaque que já recebeu mensagem fica fora
  const h = paginaInsights(lista, { url: new URL('https://x/admin/insights?ver=prontos'), agora });
  assert.match(h, /Abrir no WhatsApp/);
  assert.doesNotMatch(h, /Já recebeu/); // o que não pode mandar fica fora de "prontos"
  assert.match(paginaInsights(lista, { url: new URL('https://x/admin/insights?ver=todos'), agora }), /Abrir mesmo assim/);

  // fila do WhatsApp: com push ligado, o que o push cobre fica fora; falta e sem acesso continuam
  assert.equal(insightDo(ativo, dados, { agora, ultimaAula: '2026-11-28', liberadas: new Set(['violao-p1']) }).fila.grupo, 'prova'); // sem push: tudo pelo WhatsApp
  const comPush = insightDo(ativo, dados, { agora, ultimaAula: '2026-11-28', liberadas: new Set(['violao-p1']), push: true });
  assert.equal(comPush.fila.grupo, 'faltou');
  assert.match(comPush.fila.mensagem, /Sentimos sua falta/);
  assert.equal(comPush.principal, 'prova');
  assert.equal(insightDo(ativo, {}, { agora, push: true }).fila, null); // só sem_treino: o push cobre
  // sumiu: push primeiro; WhatsApp se continuar sumido 3 dias depois do push
  const sumiu = { ...ativo, ultimo_acesso: '2026-11-20 10:00:00' };
  assert.equal(insightDo(sumiu, {}, { agora, push: true }).fila, null);
  assert.equal(insightDo(sumiu, {}, { agora, push: true, ultimoPush: '2026-12-02 21:00:00' }).fila, null);
  assert.equal(insightDo(sumiu, {}, { agora, push: true, ultimoPush: '2026-11-29 21:00:00' }).fila.grupo, 'sumido');
});

// ---------- Avisos no celular (Web Push) ----------
const b64u = (b) => Buffer.from(b).toString('base64url');
const sub = crypto.subtle;
const hk = async (salt, ikm, info, n) => new Uint8Array(await sub.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await sub.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
const te = (x) => new TextEncoder().encode(x);
// O que o aparelho faz ao receber (RFC 8291): abre o aviso com a chave privada dele.
async function abrirAviso(corpo, uaPrivada, uaPublica, auth) {
  const salt = corpo.slice(0, 16), n = corpo[20], as = corpo.slice(21, 21 + n), ct = corpo.slice(21 + n);
  assert.equal(new DataView(corpo.buffer, corpo.byteOffset).getUint32(16), 4096);
  const seg = await sub.deriveBits({ name: 'ECDH', public: await sub.importKey('raw', as, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, uaPrivada, 256);
  const ikm = await hk(auth, new Uint8Array(seg), Buffer.concat([te('WebPush: info\0'), uaPublica, as]), 32);
  const cek = await hk(salt, ikm, te('Content-Encoding: aes128gcm\0'), 16), nonce = await hk(salt, ikm, te('Content-Encoding: nonce\0'), 12);
  const claro = new Uint8Array(await sub.decrypt({ name: 'AES-GCM', iv: nonce }, await sub.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), ct));
  assert.equal(claro.at(-1), 2);
  return new TextDecoder().decode(claro.slice(0, -1));
}
const ecdhDe = (privada, publica) => sub.importKey('jwk', { kty: 'EC', crv: 'P-256', d: privada, x: b64u(Buffer.from(publica, 'base64url').subarray(1, 33)), y: b64u(Buffer.from(publica, 'base64url').subarray(33)) }, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);

test('push: a cifra bate com o exemplo do RFC 8291', async () => {
  const { cifrar } = await import('../src/push.js');
  const AS_PUB = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const UA_PUB = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
  const privateKey = await ecdhDe('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', AS_PUB);
  const publicKey = await sub.importKey('raw', Buffer.from(AS_PUB, 'base64url'), { name: 'ECDH', namedCurve: 'P-256' }, true, []);
  const corpo = await cifrar('When I grow up, I want to be a watermelon', { p256dh: UA_PUB, auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { salt: Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'), par: { privateKey, publicKey } });
  assert.equal(b64u(corpo), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  // e o aparelho do exemplo abre
  assert.equal(await abrirAviso(corpo, await ecdhDe('q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94', UA_PUB), Buffer.from(UA_PUB, 'base64url'), Buffer.from('BTBZMqHH6r4Tts7J_aSIgg', 'base64url')), 'When I grow up, I want to be a watermelon');
});

test('push: aluno ativa os avisos, prova liberada chega cifrada e assinada; 410 apaga; "não mandar mais" e prévia não mandam', async () => {
  const { chavePublica, validarInscricao } = await import('../src/push.js');
  const vp = await sub.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const env = { ...ambiente(), VAPID_PRIVATE: JSON.stringify(await sub.exportKey('jwk', vp.privateKey)) };
  await criarAcessos(env);
  const ua = await sub.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const uaPub = new Uint8Array(await sub.exportKey('raw', ua.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const inscr = { endpoint: 'https://push.exemplo.com/envio/abc', keys: { p256dh: b64u(uaPub), auth: b64u(auth) } };
  assert.equal(validarInscricao({ ...inscr, endpoint: 'http://push.exemplo.com/x' }), null);
  assert.equal(validarInscricao({ ...inscr, keys: { ...inscr.keys, auth: 'curta' } }), null);

  const { cookie } = await entrar(env, PROD, 'livia.costa', '61999990000');
  const conta = await (await ir(env, `${PROD}/aluno/conta`, { cookie })).text();
  assert.ok(conta.includes(`data-chave="${chavePublica(env)}"`));
  assert.ok(!(await (await ir({ ...env, VAPID_PRIVATE: undefined }, `${PROD}/aluno/conta`, { cookie })).text()).includes('data-avisos'));
  const push = (base, corpo, c = cookie, caminho = '/aluno/push') => worker.fetch(new Request(`${base}${caminho}`, { method: 'POST', body: JSON.stringify(corpo), headers: { origin: base, cookie: c, 'content-type': 'application/json' } }), env);
  assert.equal((await push(PROD, { endpoint: 'x' })).status, 400);
  assert.equal((await push(PROD, inscr)).status, 200);
  assert.equal((await push(PROD, inscr)).status, 200); // de novo: atualiza, não duplica
  assert.equal(env.DB.db.prepare('SELECT count(*) AS n FROM push_inscricoes').get().n, 1);

  const enviados = [];
  let resposta = 201;
  const antes = globalThis.fetch;
  globalThis.fetch = async (u, o) => { enviados.push({ u: String(u), o }); return new Response(null, { status: resposta }); };
  try {
    const liberar = (prova) => { const u = new URL(`${PROD}/admin/conteudo/liberar`); return rotasAdminAlunos(new Request(u, { method: 'POST', body: form({ modulo: 'Teclado', prova, liga: '1' }), headers: { origin: u.origin } }), env, u); };
    const [p1, p2] = conteudoDo('Teclado').provas.map((p) => p.id);
    await liberar(p1);
    assert.equal(enviados.length, 1);
    const { u, o } = enviados[0];
    assert.equal(u, inscr.endpoint);
    assert.equal(o.headers['content-encoding'], 'aes128gcm');
    const aviso = JSON.parse(await abrirAviso(o.body, ua.privateKey, uaPub, auth));
    assert.equal(aviso.title, 'Prova liberada');
    assert.equal(aviso.url, '/aluno/provas');
    // VAPID: JWT assinado com a chave do servidor, para a origem do serviço de push
    const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(o.headers.authorization);
    assert.equal(k, chavePublica(env));
    const [cab, corpo, ass] = jwt.split('.');
    assert.ok(await sub.verify({ name: 'ECDSA', hash: 'SHA-256' }, vp.publicKey, Buffer.from(ass, 'base64url'), te(`${cab}.${corpo}`)));
    assert.equal(JSON.parse(Buffer.from(corpo, 'base64url')).aud, 'https://push.exemplo.com');

    // "não mandar mais" vale para o push
    env.DB.db.prepare('UPDATE alunos SET sem_mensagens = 1').run();
    await liberar(p2);
    assert.equal(enviados.length, 1);
    env.DB.db.prepare('UPDATE alunos SET sem_mensagens = 0').run();
    // o aparelho desligou: 410 apaga a inscrição
    resposta = 410;
    await liberar(p2);
    assert.equal(enviados.length, 2);
    assert.equal(env.DB.db.prepare('SELECT count(*) AS n FROM push_inscricoes').get().n, 0);
  } finally { globalThis.fetch = antes; }

  // prévia não grava; desligar apaga só a do próprio aluno
  const { cookie: cPrev } = await entrar(env, PREVIA, 'livia.costa', '61999990000');
  assert.deepEqual(await (await push(PREVIA, inscr, cPrev)).json(), { ok: true, previa: true });
  assert.equal(env.DB.db.prepare('SELECT count(*) AS n FROM push_inscricoes').get().n, 0);
  await push(PROD, inscr);
  await push(PROD, { endpoint: inscr.endpoint }, cookie, '/aluno/push/sair');
  assert.equal(env.DB.db.prepare('SELECT count(*) AS n FROM push_inscricoes').get().n, 0);
});

test('lembretes: quarta manda 1 push por aluno por semana, sem travar o WhatsApp; lição agendada avisa no dia, uma vez', async () => {
  const L = await import('../src/lembretes.js');
  const { carregarInsights } = await import('../src/insights.js');
  const { hojeBR } = await import('../src/comum.js');
  const vp = await sub.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const env = { ...ambiente(), VAPID_PRIVATE: JSON.stringify(await sub.exportKey('jwk', vp.privateKey)) };
  await criarAcessos(env);
  const { cookie } = await entrar(env, PROD, 'livia.costa', '61999990000');
  const ua = await sub.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const inscr = { endpoint: 'https://push.exemplo.com/envio/lembrete', keys: { p256dh: b64u(new Uint8Array(await sub.exportKey('raw', ua.publicKey))), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) } };
  await worker.fetch(new Request(`${PROD}/aluno/push`, { method: 'POST', body: JSON.stringify(inscr), headers: { origin: PROD, cookie, 'content-type': 'application/json' } }), env);
  const id = env.DB.db.prepare("SELECT id FROM alunos WHERE login = 'livia.costa'").get().id;

  const enviados = [];
  const antes = globalThis.fetch;
  globalThis.fetch = async (u) => { enviados.push(String(u)); return new Response(null, { status: 201 }); };
  try {
    const quarta = new Date(Date.now() + 30 * 864e5); // um mês sem aparecer: sumiu
    assert.equal(await L.lembretesDaSemana(env, quarta), 1);
    assert.deepEqual(enviados, [inscr.endpoint]);
    const d = env.DB.db.prepare('SELECT grupo, canal FROM disparos WHERE aluno_id = ?').get(id);
    assert.equal(d.canal, 'push');
    assert.ok(Object.keys(L.LEMBRETES).includes(d.grupo));
    // na mesma semana não repete
    assert.equal(await L.lembretesDaSemana(env, quarta), 0);
    // o push não conta para a regra do WhatsApp
    const x = (await carregarInsights(env, quarta)).find((i) => i.id === id);
    assert.equal(x.ultimo_disparo, null);

    // lição agendada para hoje: avisa uma vez; a que já avisou ao ser criada, não
    const hoje = hojeBR();
    env.DB.db.prepare("INSERT INTO licoes (modulo, titulo, itens, inicio, rascunho) VALUES ('Teclado', 'Lição 2', '[]', ?, 0)").run(hoje);
    env.DB.db.prepare("INSERT INTO licoes (modulo, titulo, itens, inicio, rascunho, avisada_em) VALUES ('Teclado', 'Lição já avisada', '[]', ?, 0, datetime('now'))").run(hoje);
    env.DB.db.prepare("INSERT INTO licoes (modulo, titulo, itens, inicio, rascunho) VALUES ('Teclado', 'Rascunho', '[]', ?, 1)").run(hoje);
    enviados.length = 0;
    assert.equal(await L.licoesDeHoje(env), 1);
    assert.equal(enviados.length, 1);
    assert.equal(await L.licoesDeHoje(env), 0);

    // domingo: parabéns por push para o destaque (40 min de treino na semana); em outro dia, nada
    const dom = new Date('2026-12-06T12:17:00Z'), qui = new Date('2026-12-03T12:17:00Z');
    env.DB.db.prepare("INSERT INTO atividade (aluno_id, dia, tipo, item, segundos, vezes) VALUES (?, '2026-12-05', 'treino', 'foco', 2400, 1)").run(id);
    enviados.length = 0;
    assert.equal(await L.destaquesDoDomingo(env, qui), 0);
    assert.equal(await L.destaquesDoDomingo(env, dom), 1);
    assert.equal(await L.destaquesDoDomingo(env, dom), 0); // uma vez por semana
    assert.equal(env.DB.db.prepare("SELECT count(*) AS n FROM disparos WHERE grupo = 'destaque' AND canal = 'push'").get().n, 1);

    // o Worker escolhe pelo cron
    const esperar = [];
    await worker.scheduled({ cron: L.CRON_LEMBRETES }, env, { waitUntil: (p) => esperar.push(p) });
    assert.equal(esperar.length, 1);
    await Promise.all(esperar);
  } finally { globalThis.fetch = antes; }
});

test('lição de casa: cada link leva a um lugar que existe na página', async () => {
  const { progressoLicao, itensDisponiveis, licaoHTML } = await import('../src/treino.js');
  const { paginaAulas, paginaFerramentas } = await import('../src/aluno.js');
  const { trilhaDo } = await import('../src/jogos.js');
  const { encontrosDo } = await import('../src/encontros.js');
  for (const modulo of NOMES_MODULOS) {
    const itens = [{ tipo: 'exercicio', id: exerciciosDo(modulo).at(-1).id, meta: 1 },
      ...encontrosDo(modulo).map((e) => ({ tipo: 'aula', id: e.id, meta: 1 })),
      ...itensDisponiveis(modulo).ferramenta.map((f) => ({ tipo: 'ferramenta', id: f.id, meta: 5 }))];
    const p = progressoLicao({ modulo, criada_em: '2026-12-06 00:00:00', itens: JSON.stringify(itens) });
    const aluno = { id: 1, nome: 'Ana', modulo };
    const paginas = { '/aluno': paginaAulas(aluno), '/aluno/ferramentas': paginaFerramentas(aluno) };
    for (const i of p.itens) {
      const [rota, ancora] = i.link.split('#');
      assert.ok(paginas[rota].includes(`id="${ancora}"`), `${modulo}: ${i.tipo} ${i.id} → ${i.link}`);
    }
    // fase: o trilha.js acha o botão pela fase; prova: a página da prova
    const fase = itensDisponiveis(modulo).fase.at(-1).id, prova = itensDisponiveis(modulo).prova[0].id;
    const [pf, pp] = progressoLicao({ modulo, criada_em: '2026-12-06 00:00:00', itens: JSON.stringify([{ tipo: 'fase', id: fase, meta: 1 }, { tipo: 'prova', id: prova, meta: 1 }]) }).itens;
    assert.equal(pf.link, `/aluno/jogos#fase-${fase}`);
    assert.ok(trilhaDo(modulo).fases.some((f) => f.id === fase));
    assert.equal(pp.link, `/aluno/prova/${prova}`);
  }
  // na bateria o metrônomo é uma aba do Groove
  const b = progressoLicao({ modulo: 'Bateria', criada_em: '2026-12-06 00:00:00', itens: JSON.stringify([{ tipo: 'ferramenta', id: 'metronomo', meta: 5 }]) });
  assert.equal(b.itens[0].link, '/aluno/ferramentas#groove-aba-1');
  // o cartão: separado por onde se faz, com o próximo item em destaque
  const l = { modulo: 'Violão', titulo: 'Lição 1', criada_em: '2026-12-06 00:00:00', itens: JSON.stringify([{ tipo: 'exercicio', id: 'violao-2-em', meta: 1 }, { tipo: 'ferramenta', id: 'troca', meta: 5 }]) };
  const h = licaoHTML(l, progressoLicao(l, { progresso: [{ item: 'violao-2-em' }] }));
  assert.match(h, /No instrumento/);
  assert.match(h, /marque a caixinha/);
  assert.match(h, /class="btn btn--cheio dever__proximo" href="\/aluno\/ferramentas#metronomo-aba-1"/);
});

test('Ver e ouvir: cada passo da demonstração acende uma parte que existe no desenho', async () => {
  const { demoDe, demoHTML, midiDe } = await import('../src/demos.js');
  const { paginaAulas } = await import('../src/aluno.js');
  assert.equal(midiDe('C4'), 60);
  assert.equal(midiDe('E1'), 28);
  let com = 0;
  for (const modulo of NOMES_MODULOS) {
    for (const e of exerciciosDo(modulo)) {
      const d = demoDe(modulo, e.id);
      assert.ok(d, `${modulo}: ${e.id} sem demonstração`);
      com++;
      const html = demoHTML(modulo, e.id);
      const partes = new Set([...html.matchAll(/data-k="([^"]+)"/g)].map((m) => m[1]));
      for (const p of d.passos) {
        assert.ok(p.b > 0 && p.s.length, `${e.id}: passo sem tempo ou sem som`);
        for (const k of p.on) assert.ok(partes.has(k), `${modulo}: ${e.id} acende ${k}, que não está no desenho`);
        for (const s of p.s) assert.ok(s.p || (s.m >= 28 && s.m <= 84), `${e.id}: nota fora do alcance ${s.m}`);
      }
    }
    assert.match(paginaAulas({ id: 1, nome: 'T', login: 't', modulo }), /\/aluno\/demo\.js/);
  }
  assert.equal(com, NOMES_MODULOS.reduce((t, m) => t + exerciciosDo(m).length, 0)); // todo exercício tem ajuda
  // todo passo de exercício de instrumento diz a mão; o teclado dá o nome do dedo; o acorde mostra os dedos
  for (const modulo of NOMES_MODULOS) for (const e of exerciciosDo(modulo).filter((x) => !x.id.startsWith('teoria-') && x.id !== 'violao-1-postura')) {
    for (const p of demoDe(modulo, e.id).passos) assert.match(p.r, /m[ãa]o|pé/i, `${e.id}: "${p.r}" sem a mão`);
  }
  assert.match(demoDe('Teclado', 'teclado-1-cinco').passos[0].r, /mão direita, dedo 1 \(polegar\)/);
  assert.match(demoHTML('Teclado', 'teclado-1-cinco'), /demo__dedos/);
  assert.deepEqual(demoDe('Violão', 'violao-2-am').passos.at(-1).d, { c2f2: '2', c3f2: '3', c4f1: '1' });
  assert.match(demoHTML('Violão', 'violao-2-em'), /Canhoto\? Troque as mãos/);
  assert.match(demoHTML('Violão', 'violao-2-em'), /demo__inicio[\s\S]*data-passo="-1"[\s\S]*demo__tocar[\s\S]*data-passo="1"/);
  // o Em do violão: as casas 2 das cordas 5 e 4 e as soltas
  const em = demoDe('Violão', 'violao-2-em').passos.at(-1);
  assert.deepEqual(em.s.map((s) => s.m), [40, 47, 52, 55, 59, 64]);
});

test('aulas de sábado: seletor no topo, uma aula por vez (a mais nova aberta)', async () => {
  const { paginaAulas } = await import('../src/aluno.js');
  const { encontrosDo } = await import('../src/encontros.js');
  const html = paginaAulas({ id: 1, nome: 'Ana', login: 'ana', modulo: 'Violão' });
  const n = encontrosDo('Violão').length;
  assert.ok(n > 1);
  assert.equal((html.match(/role="tab" id="aba-enc-/g) || []).length, n);
  const [nova, velha] = [...encontrosDo('Violão')].sort((a, b) => b.data.localeCompare(a.data));
  assert.match(html, new RegExp(`id="aba-enc-${nova.id}" aria-controls="enc-${nova.id}" aria-selected="true"`));
  assert.match(html, new RegExp(`<article class="cartao encontro" id="enc-${velha.id}"[^>]* hidden>`));
  assert.doesNotMatch(html, new RegExp(`<article class="cartao encontro" id="enc-${nova.id}"[^>]* hidden>`));
  // aula 2 com sustenido: o 7 do C7 é Lá#
  assert.match(html, /o 7 do C7 é o Lá#/);
});

test('Lições: resumo por situação, alunos do mais atrasado ao mais adiantado, prévia e filtro por turma', async () => {
  const { licoesHTML } = await import('../src/treino.js');
  const itens = JSON.stringify([{ tipo: 'exercicio', id: 'violao-1-postura', meta: 1 }, { tipo: 'treino', id: 'treino', meta: 30 }]);
  const licoes = [
    { id: 1, modulo: 'Violão', titulo: 'Lição 1', itens, criada_em: '2026-12-06 02:00:00', rascunho: 0, inicio: null, professor_id: null },
    { id: 2, modulo: 'Violão', titulo: 'Lição 2', itens, criada_em: '2026-12-07 14:00:00', rascunho: 1, inicio: '2026-12-12', professor_id: null },
    { id: 3, modulo: 'Baixo', titulo: 'Lição B', itens, criada_em: '2026-12-06 02:00:00', rascunho: 0, inicio: null, professor_id: null },
  ];
  const alunos = [{ id: 1, nome: 'Zé', modulo: 'Violão', ultimo_acesso: '2026-12-07 10:00:00' }, { id: 2, nome: 'Ana', modulo: 'Violão', ultimo_acesso: null }];
  const acomp = { 1: { progresso: [{ item: 'violao-1-postura' }] } };
  const opts = { base: '/admin', modulos: ['Violão', 'Baixo'], modulo: 'Violão', agora: new Date('2026-12-08T12:00:00Z') };
  const h = licoesHTML(licoes, alunos, acomp, opts);
  assert.match(h, /0 completaram<\/span><span class="tag">1 fazendo<\/span><span class="tag tag--sumido">1 não começaram/);
  assert.ok(h.indexOf('>Ana<') < h.indexOf('>Zé<'), 'quem fez menos aparece primeiro');
  assert.match(h, /ainda não entrou no app/);
  assert.match(h, /Próximo: Treinar 30 min no Modo treino/);
  assert.match(h, /Os alunos ainda não veem esta lição/); // o rascunho não mostra o resumo
  assert.match(h, /Prévia: como o aluno vê \(2 itens\)[^]*No instrumento/);
  assert.ok(h.includes('Lição B'));
  assert.ok(!licoesHTML(licoes, alunos, acomp, { ...opts, ver: 'Violão' }).includes('Lição B'), 'o filtro esconde as outras turmas');
});

test('provas: 4 por instrumento, 1 e 2 da aula 1, 3 e 4 da aula 2, sem pergunta repetida e com gabarito válido', () => {
  for (const m of NOMES_MODULOS) {
    const ps = conteudoDo(m).provas;
    assert.deepEqual(ps.map((p) => [p.aula, p.nivel]), [[1, 'fácil'], [1, 'desafio'], [2, 'fácil'], [2, 'desafio']], m);
    const todas = ps.flatMap((p) => p.perguntas.map((x) => x.p));
    assert.equal(new Set(todas).size, todas.length, `${m}: pergunta repetida entre as provas`);
    for (const p of ps) {
      assert.ok(p.perguntas.length >= 6, `${p.id}: poucas perguntas`);
      for (const x of p.perguntas) {
        assert.ok(x.certa >= 0 && x.certa < x.opcoes.length && x.explica, `${p.id}: ${x.p}`);
        assert.equal(new Set(x.opcoes).size, x.opcoes.length, `${p.id}: opção repetida em ${x.p}`);
      }
    }
  }
});

test('provas: a resposta certa não fica sempre na mesma posição', () => {
  for (const m of NOMES_MODULOS) {
    const qs = conteudoDo(m).provas.flatMap((p) => p.perguntas);
    const pos = [0, 1, 2, 3].map((i) => qs.filter((x) => x.certa === i).length);
    assert.ok(Math.max(...pos) <= qs.length * 0.45, `${m}: ${pos}`);
  }
});
