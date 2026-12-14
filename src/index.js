// Worker: serve o site (public/), a área do aluno, a do professor e o painel /admin.
import { PROD_HOST, HOSTS_ANTIGOS, ehProducao, dataBR, quando, wa, foneBR, json, destinatario } from './comum.js';
import { rotasAluno } from './aluno.js';
import { rotasAdminAlunos, pagina } from './admin-alunos.js';
import { rotasGravacoesEquipe, limparVideos } from './gravacoes.js';
import { NOMES_MODULOS } from './conteudo.js';
import { rotasProfessor, rotasAdminProfessores } from './professor.js';
import { rotasAdminSugestoes } from './sugestoes.js';
import { rotasAdminFeedback } from './feedback.js';
import { rotasAdminInsights } from './insights.js';
import { CRON_LEMBRETES, lembretesDaSemana, licoesDeHoje, destaquesDoDomingo } from './lembretes.js';
import { salvarInteresse, rotasAdminInteresses } from './interesses.js';
import { assinarCadastro, avisoMP } from './pagamento.js';
export { dataBR, quando, wa, foneBR, destinatario };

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
    if (url.pathname === '/api/interesse') {
      if (req.method !== 'POST') return json({ ok: false, erro: 'Use POST.' }, 405);
      return salvarInteresse(req, env);
    }
    if (url.pathname === '/api/assinar') {
      if (req.method !== 'POST') return json({ ok: false, erro: 'Use POST.' }, 405);
      return assinarCadastro(req, env, url);
    }
    if (url.pathname === '/mp/aviso') return req.method === 'POST' ? avisoMP(req, env) : new Response('ok');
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
      if (['/admin/alunos', '/admin/conteudo', '/admin/acompanhamento', '/admin/licoes'].some((x) => url.pathname.startsWith(x))) {
        const r = await rotasAdminAlunos(req, env, url);
        if (r) return r;
      }
      if (url.pathname === '/admin' || url.pathname === '/admin/') return Response.redirect(`${url.origin}/admin/alunos`, 303);
      // Endereço do painel que não existe: 404 com caminho de volta.
      return new Response(pagina('Página não encontrada', '', '<h1>Essa página do painel não existe</h1><p>Confira o endereço ou volte para <a href="/admin/alunos">Alunos</a>.</p>'), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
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
