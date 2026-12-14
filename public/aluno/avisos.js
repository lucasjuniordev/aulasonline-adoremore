// Cartão "Avisos no celular" (aba Eu): pede a permissão, inscreve o aparelho no push e manda a inscrição ao Worker
// (POST /aluno/push). Ao abrir a aba com os avisos já ligados, manda de novo: se outro aluno entrou neste aparelho, os avisos passam para ele.
// Ao sair da conta, desinscreve o aparelho, para o próximo aluno não receber os avisos de quem saiu.
(() => {
  const c = document.querySelector('[data-avisos]');
  if (!c) return;
  const estado = c.querySelector('[data-avisos-estado]');
  const ligar = c.querySelector('[data-avisos-ligar]');
  const desligar = c.querySelector('[data-avisos-desligar]');
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const suporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const bin = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
  const mandar = (url, corpo) => fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const inscricao = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
  const mostra = (texto, ativo) => { estado.textContent = texto; ligar.hidden = ativo !== false; desligar.hidden = ativo !== true; };

  async function atualizar() {
    if (!suporta) {
      c.querySelector('[data-avisos-ios]').hidden = !ios;
      return mostra(ios ? 'Este iPhone ainda não recebe avisos.' : 'Este navegador não recebe avisos. Tente pelo Chrome.', null);
    }
    if (Notification.permission === 'denied') return mostra('Os avisos estão bloqueados para este site. Libere nas configurações do navegador e volte aqui.', null);
    const sub = await inscricao();
    if (sub) mandar('/aluno/push', sub.toJSON()).catch(() => {});
    mostra(sub ? 'Avisos ligados neste aparelho.' : 'Avisos desligados neste aparelho.', Boolean(sub));
  }

  ligar.addEventListener('click', async () => {
    ligar.disabled = true;
    try {
      if ((await Notification.requestPermission()) !== 'granted') return await atualizar();
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bin(c.dataset.chave) });
      if (!(await mandar('/aluno/push', sub.toJSON())).ok) throw new Error('servidor');
      mostra('Avisos ligados neste aparelho.', true);
    } catch {
      estado.textContent = 'Não deu para ligar os avisos. Tente de novo daqui a pouco.';
    } finally { ligar.disabled = false; }
  });

  desligar.addEventListener('click', async () => {
    desligar.disabled = true;
    try {
      const sub = await inscricao();
      if (sub) { await mandar('/aluno/push/sair', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
      mostra('Avisos desligados neste aparelho.', false);
    } finally { desligar.disabled = false; }
  });

  const sair = document.querySelector('form.sair');
  sair?.addEventListener('submit', async (e) => {
    if (!suporta || sair.dataset.saindo) return;
    e.preventDefault();
    sair.dataset.saindo = '1';
    try { const sub = await inscricao(); if (sub) { await mandar('/aluno/push/sair', { endpoint: sub.endpoint }); await sub.unsubscribe(); } } catch { /* sai mesmo assim */ }
    sair.submit();
  });

  atualizar().catch(() => mostra('Não deu para ver os avisos agora.', null));
})();
