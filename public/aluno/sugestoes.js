// Modo revisão: o botão "Sugerir" abre uma caixa, e a sugestão vai para a coordenação (/admin/sugestoes).
(() => {
  const dlg = document.querySelector('.sug-dialogo');
  if (!dlg) return;
  const form = dlg.querySelector('form');
  const elOnde = dlg.querySelector('[data-onde]'), elTrecho = dlg.querySelector('[data-trecho]'), txt = dlg.querySelector('textarea');
  const enviar = dlg.querySelector('[data-enviar]');
  let atual = null;
  const aviso = (t) => {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('p'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2600);
  };
  // Delegação: funciona também nos botões criados depois (dentro da lição da trilha).
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sugerir]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    atual = { onde: b.dataset.sugerir, trecho: b.dataset.trecho || '' };
    elOnde.textContent = atual.onde;
    elTrecho.textContent = atual.trecho; elTrecho.hidden = !atual.trecho;
    txt.value = '';
    dlg.showModal();
    txt.focus();
  });
  dlg.querySelector('[data-cancelar]').addEventListener('click', () => dlg.close());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!txt.value.trim()) return txt.focus();
    enviar.disabled = true;
    try {
      const fd = new FormData();
      fd.set('modulo', dlg.dataset.modulo); fd.set('onde', atual.onde); fd.set('trecho', atual.trecho); fd.set('texto', txt.value.trim());
      const r = await (await fetch(dlg.dataset.url, { method: 'POST', body: fd, headers: { accept: 'application/json' } })).json();
      if (!r.ok) throw new Error(r.erro || 'Não deu certo.');
      dlg.close();
      aviso(r.aviso || 'Sugestão enviada. Obrigado!');
    } catch (err) {
      aviso(`Não consegui enviar: ${err.message}`);
    } finally {
      enviar.disabled = false;
    }
  });
})();
