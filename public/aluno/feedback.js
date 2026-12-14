// Botão Feedback (topo da área do aluno): a caixa manda o tipo e a mensagem para /aluno/feedback.
// Com a caixa marcada, vai junto a página (e o jogo aberto), a tela, o tipo de aparelho e o navegador,
// para a coordenação conseguir repetir um problema. A coordenação lê em /admin/feedback.
(() => {
  const dlg = document.querySelector('.fb-dialogo');
  if (!dlg) return;
  const form = dlg.querySelector('form'), txt = form.texto, enviar = dlg.querySelector('[data-enviar]'), conta = dlg.querySelector('[data-conta]');
  const aviso = (t) => {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('p'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2600);
  };
  const aparelho = () => {
    const toque = matchMedia('(pointer: coarse)').matches, menor = Math.min(screen.width, screen.height);
    return !toque ? 'computador' : menor >= 600 ? 'tablet' : 'celular';
  };
  const pagina = () => {
    const jogo = document.getElementById('arcade');
    return location.pathname + (location.hash || '') + (jogo && !jogo.hidden && jogo.dataset.jogo ? ` › ${jogo.dataset.jogo}` : '');
  };
  document.querySelectorAll('[data-feedback]').forEach((b) => b.addEventListener('click', () => { txt.value = ''; conta.textContent = '0'; dlg.showModal(); txt.focus(); }));
  txt.addEventListener('input', () => { conta.textContent = String(txt.value.length); });
  dlg.querySelector('[data-cancelar]').addEventListener('click', () => dlg.close());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!txt.value.trim()) return txt.focus();
    enviar.disabled = true;
    try {
      const fd = new FormData();
      fd.set('tipo', form.tipo.value); fd.set('texto', txt.value.trim());
      if (form.dados.checked) {
        fd.set('pagina', pagina());
        fd.set('tela', `${screen.width}x${screen.height}, janela ${innerWidth}x${innerHeight}`);
        fd.set('aparelho', aparelho());
        fd.set('navegador', navigator.userAgent);
      }
      const r = await (await fetch('/aluno/feedback', { method: 'POST', body: fd, headers: { accept: 'application/json' } })).json();
      if (!r.ok) throw new Error(r.erro || 'Não deu certo.');
      dlg.close();
      aviso(r.aviso || 'Mensagem enviada. Obrigado!');
    } catch (err) {
      aviso(`Não consegui enviar: ${err.message}`);
    } finally {
      enviar.disabled = false;
    }
  });
})();
