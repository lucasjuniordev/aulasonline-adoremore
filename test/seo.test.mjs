// SEO das páginas públicas: metas completas, dados estruturados válidos e iguais ao texto da página,
// sitemap com todas as páginas e prévias fora do Google.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../src/index.js';

const BASE = 'https://aulasonline.adoremore.com.br';
const paginas = readdirSync('public').filter((f) => f.endsWith('.html') && f !== '404.html'); // a 404 fica fora do Google
const ler = (f) => readFileSync(`public/${f}`, 'utf8');
const meta = (s, atr, nome) => s.match(new RegExp(`<meta ${atr}="${nome}" content="([^"]*)"`))?.[1];
const caminho = (f) => (f === 'index.html' ? '/' : `/${f.replace('.html', '')}`);
const desHTML = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

test('cada página pública tem título, descrição, canonical, Open Graph e ícone', () => {
  assert.ok(paginas.length >= 7);
  const titulos = new Set();
  for (const f of paginas) {
    const s = ler(f);
    const titulo = s.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(titulo && titulo.length <= 75, `${f}: título`);
    assert.ok(!titulos.has(titulo), `${f}: título repetido`);
    titulos.add(titulo);
    const desc = meta(s, 'name', 'description');
    assert.ok(desc && desc.length >= 70 && desc.length <= 175, `${f}: descrição com ${desc?.length} caracteres`);
    const canonical = s.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
    assert.equal(canonical, `${BASE}${caminho(f)}`, f);
    assert.equal(meta(s, 'property', 'og:url'), canonical, `${f}: og:url igual ao canonical`);
    assert.equal(meta(s, 'property', 'og:image'), `${BASE}/img/compartilhar.jpg`, f);
    assert.equal(meta(s, 'name', 'twitter:card'), 'summary_large_image', f);
    assert.equal(meta(s, 'property', 'og:locale'), 'pt_BR', f);
    assert.match(s, /<link rel="icon" href="\/favicon\.ico"/, f);
    assert.match(s, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/, f);
    assert.equal((s.match(/<h1[\s>]/g) || []).length, 1, `${f}: um h1 só`);
    for (const img of s.match(/<img\b[^>]*>/g) || []) assert.match(img, /\balt="/, `${f}: imagem sem alt: ${img.slice(0, 60)}`);
  }
  for (const a of ['img/compartilhar.jpg', 'favicon.ico', 'robots.txt', 'sitemap.xml']) assert.ok(readFileSync(`public/${a}`).length > 0, a);
});

test('dados estruturados: JSON válido, endereço igual ao da página e FAQ igual ao texto', () => {
  for (const f of paginas) {
    for (const [, j] of ler(f).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(j);
  }
  const ld = (f) => JSON.parse(ler(f).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const duvidas = ler('duvidas.html');
  const igreja = ld('index.html').find((x) => x['@type'] === 'Church');
  assert.ok(duvidas.includes(igreja.address.streetAddress) && duvidas.includes(igreja.address.postalCode), 'endereço do JSON-LD igual ao da página Dúvidas');
  // O FAQ do JSON-LD tem que ser o mesmo da página: mudou uma pergunta, mude os dois.
  const faq = ld('duvidas.html').find((x) => x['@type'] === 'FAQPage').mainEntity;
  const naPagina = [...duvidas.matchAll(/<summary>(.*?)<\/summary>\s*([\s\S]*?)\s*<\/details>/g)].map(([, q, a]) => [desHTML(q), desHTML(a)]);
  assert.deepEqual(faq.map((q) => [q.name, q.acceptedAnswer.text]), naPagina);
  const cursos = ld('aulas.html').filter((x) => x['@type'] === 'Course');
  assert.deepEqual(cursos.map((c) => c.name), ['Aulas de violão', 'Aulas de guitarra', 'Aulas de baixo', 'Aulas de bateria', 'Aulas de teclado']);
  assert.ok(ler('aulas.html').includes('R$ 150') && cursos.every((c) => c.offers.price === '150'));
});

test('sitemap com todas as páginas públicas; robots não entrega os endereços privados', () => {
  const sitemap = readFileSync('public/sitemap.xml', 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  assert.deepEqual(locs, paginas.map((f) => `${BASE}${caminho(f)}`).sort());
  const robots = readFileSync('public/robots.txt', 'utf8');
  for (const p of ['/admin', '/prof', '/aluno', '/api']) assert.ok(!robots.includes(`Disallow: ${p}`), `robots.txt não lista ${p}`);
  assert.match(robots, /Sitemap: https:\/\/aulasonline\.adoremore\.com\.br\/sitemap\.xml/);
});

test('prévias dos PRs ficam fora do Google; a produção não', async () => {
  const env = { ASSETS: { fetch: async () => new Response('site', { headers: { 'content-type': 'text/html' } }) } };
  const previa = 'https://seo-aulas-musica-metodista.exemplo.workers.dev';
  const r = await worker.fetch(new Request(`${previa}/robots.txt`), env);
  assert.equal(await r.text(), 'User-agent: *\nDisallow: /\n');
  assert.equal((await worker.fetch(new Request(`${previa}/aulas`), env)).headers.get('x-robots-tag'), 'noindex');
  assert.equal((await worker.fetch(new Request(`${BASE}/aulas`), env)).headers.get('x-robots-tag'), null);
  assert.equal(await (await worker.fetch(new Request(`${BASE}/robots.txt`), env)).text(), 'site'); // na produção, o arquivo estático
});

test('segurança: cabeçalhos em toda resposta, noindex nas áreas privadas e 404 para sondas de robôs', async () => {
  const env = { ASSETS: { fetch: async () => new Response('site', { headers: { 'content-type': 'text/html' } }) } };
  const r = await worker.fetch(new Request(`${BASE}/aulas`), env);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.match(r.headers.get('permissions-policy'), /microphone=\(self\)/);
  assert.match(r.headers.get('strict-transport-security'), /max-age=31536000/);
  assert.equal(r.headers.get('x-robots-tag'), null);
  // redirect (cabeçalhos travados) também recebe a proteção
  const red = await worker.fetch(new Request('https://musica.lucasjrdev.com/aulas'), env);
  assert.equal(red.status, 301);
  assert.equal(red.headers.get('x-frame-options'), 'DENY');
  for (const p of ['/aluno/entrar', '/prof/entrar', '/admin']) assert.equal((await worker.fetch(new Request(`${BASE}${p}`), env)).headers.get('x-robots-tag'), 'noindex, nofollow', p);
  // painel sem o login do Access: 404, sem confirmar que existe
  const adm = await worker.fetch(new Request(`${BASE}/admin`), env);
  assert.equal(adm.status, 404);
  assert.doesNotMatch(await adm.text(), /coordenação|admin/i);
  for (const p of ['/wp-login.php', '/wp-admin/', '/.env', '/.git/config', '/xmlrpc.php', '/phpmyadmin/', '/index.php', '/backup.sql', '/config.json', '/cgi-bin/x']) {
    assert.equal((await worker.fetch(new Request(`${BASE}${p}`), env)).status, 404, p);
  }
  // o que é do site continua passando
  for (const p of ['/', '/aulas', '/img/compartilhar.jpg', '/robots.txt', '/sitemap.xml', '/.well-known/security.txt', '/aluno/app.js']) {
    assert.notEqual((await worker.fetch(new Request(`${BASE}${p}`), env)).status, 404, p);
  }
});
