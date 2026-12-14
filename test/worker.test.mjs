// node --test test/worker.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { wa, dataBR, quando } from '../src/index.js';

test('domínios antigos redirecionam tudo, menos /admin e /api; /admin sem login vai ao endereço com Access', async () => {
  const env = { ASSETS: { fetch: async () => new Response('site') } };
  const ir = (u, init) => worker.fetch(new Request(u, init), env);
  let r = await ir('https://musica.lucasjrdev.com/aulas?x=1');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), 'https://aulasonline.adoremore.com.br/aulas?x=1');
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
  assert.equal((await ir('https://musica.lucasjrdev.com/api/interesse')).status, 405); // a /api continua respondendo nos antigos
  assert.equal((await ir('https://previa.example.workers.dev/admin')).status, 404); // prévia não redireciona para produção
});

test('wrangler manda todas as rotas para o Worker (senão os redirecionamentos não rodam)', () => {
  const cfg = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.equal(cfg.assets.run_worker_first, true);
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
  assert.match(t, /Página não encontrada\./);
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

