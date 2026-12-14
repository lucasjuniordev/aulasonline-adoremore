// App da área do aluno (PWA). Escopo /aluno.
// - Páginas: primeiro a internet; sem internet, a cópia da última vez que a página abriu (as Ferramentas
//   funcionam assim: afinador, metrônomo e companhia não precisam de rede) ou a página "sem internet".
// - Arquivos (CSS, JS, imagens, fontes): sai da cópia na hora e atualiza por trás.
// - Nada de POST, áudio de gravação ou painel no cache. Ao sair da conta, as páginas guardadas são apagadas.
const VERSAO = 'v20'; // v20: aula 3 (12/12), desafios das aulas 1 e 2; v19: aula 2 com sustenidos e seletor de aulas; v18: aula 2 (05/12), exercícios e fases da aula 2; v17: pausa nas ajudas, dedos e mãos, ajustes de celular; v16: Ver e ouvir nos exercícios; v15: avisos no celular (push); v14: botão Feedback; v13: sugestões do Prof Robson na bateria
const ARQUIVOS = `arquivos-${VERSAO}`;
const PAGINAS = `paginas-${VERSAO}`;
const BASE = ['/tokens.css', '/base.css', '/aluno/aluno.css', '/aluno/app.js', '/aluno/ferramentas.js', '/aluno/modo-treino.js', '/aluno/sons.js', '/aluno/acorde.js', '/aluno/demo.js', '/tocador.js', '/aluno/offline.html', '/img/adoremore.svg', '/img/app-192.png', '/fontes/g-outfit.woff'];
// Páginas guardadas para usar sem internet (só as que não mudam a cada partida).
const GUARDAR = /^\/aluno(\/(ferramentas|jogos|provas|conta))?$/;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(ARQUIVOS);
    await Promise.all(BASE.map((u) => c.add(u).catch(() => {})));
    // Já deixa as Ferramentas prontas para o modo sem internet, se o aluno estiver logado.
    try {
      const r = await fetch('/aluno/ferramentas', { credentials: 'same-origin' });
      if (r.ok && !r.redirected) await (await caches.open(PAGINAS)).put('/aluno/ferramentas', r);
    } catch { /* sem internet agora */ }
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== ARQUIVOS && k !== PAGINAS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.method === 'POST' && url.pathname === '/aluno/sair') { e.waitUntil(caches.delete(PAGINAS)); return; }
  if (req.method !== 'GET' || url.pathname.startsWith('/aluno/gravacoes') || url.pathname.startsWith('/admin') || url.pathname.startsWith('/prof')) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok && !r.redirected && GUARDAR.test(url.pathname)) (await caches.open(PAGINAS)).put(url.pathname, r.clone());
        if (r.redirected && new URL(r.url).pathname === '/aluno/entrar') await caches.delete(PAGINAS); // a sessão acabou
        return r;
      } catch {
        return (await caches.match(url.pathname, { cacheName: PAGINAS })) || (await caches.match('/aluno/offline.html')) || Response.error();
      }
    })());
    return;
  }
  // Sons gravados: não mudam (o nome do arquivo é a nota), então saem da cópia e só baixam uma vez.
  if (url.pathname.startsWith('/sons/') && !url.pathname.endsWith('.json')) {
    e.respondWith((async () => {
      const c = await caches.open(ARQUIVOS);
      const antes = await c.match(req);
      if (antes) return antes;
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone());
      return r;
    })());
    return;
  }
  if (/\.(css|js|json|webp|png|svg|woff2?|webmanifest)$/.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(ARQUIVOS);
      const antes = await c.match(req, { ignoreSearch: true });
      const rede = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
      return antes || (await rede) || Response.error();
    })());
  }
});

// Avisos no celular (src/push.js): o Worker manda { title, body, url } cifrado; o toque abre a página do aviso.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* aviso sem corpo legível */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Aulas Online', { body: d.body || '', icon: '/img/app-192.png', badge: '/img/app-192.png', data: { url: d.url || '/aluno' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const alvo = new URL(e.notification.data?.url || '/aluno', location.origin);
  const url = alvo.origin === location.origin ? alvo.href : `${location.origin}/aluno`;
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window' });
    for (const c of abertas) {
      try { await c.focus(); await c.navigate(url); return; } catch { /* aba fora do controle do app: abre outra */ }
    }
    await self.clients.openWindow(url);
  })());
});
