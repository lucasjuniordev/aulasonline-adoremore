// Script comum do site: menu do topo (no celular, o botão "Menu" abre e fecha a lista de páginas)
// e o formulário "Avise-me" da página Aulas. Sem JavaScript a lista do menu aparece sempre (a classe "js" no <html> é que esconde).
(() => {
  const botao = document.querySelector('.menu__botao');
  const lista = document.getElementById('menu-links');
  if (!botao || !lista) return;
  const abrir = (sim) => {
    botao.setAttribute('aria-expanded', String(sim));
    document.documentElement.classList.toggle('menu-aberto', sim);
  };
  botao.addEventListener('click', () => abrir(botao.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') { abrir(false); botao.focus(); }
  });
  document.addEventListener('click', (e) => {
    if (botao.getAttribute('aria-expanded') === 'true' && !e.target.closest('.menu')) abrir(false);
  });
  lista.addEventListener('click', (e) => { if (e.target.closest('a')) abrir(false); });
})();

// Avise-me (POST /api/interesse) e Assinar (POST /api/assinar, que devolve o link do Mercado Pago): envia e mostra o recebido.
document.querySelectorAll('[data-interesse], [data-assinar]').forEach((form) => {
  const api = form.hasAttribute('data-assinar') ? '/api/assinar' : '/api/interesse';
  const erro = form.querySelector('.form__erro');
  const idade = form.querySelector('[name="idade"]');
  const resp = form.querySelector('[data-responsavel]');
  const fone = form.querySelector('[name="whatsapp"]');
  // Menor de 18 anos: pede o nome do responsável.
  const menor = () => { const n = Number(idade.value); resp.hidden = !(n > 0 && n < 18); resp.querySelector('input').required = !resp.hidden; };
  idade.addEventListener('input', menor);
  // WhatsApp: formata enquanto digita, (61) 99999-0000.
  fone.addEventListener('input', () => {
    let d = fone.value.replace(/\D/g, '');
    if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
    d = d.slice(0, 11);
    const meio = d.length > 10 ? 7 : 6;
    fone.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, meio)}-${d.slice(meio)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d;
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    erro.textContent = '';
    const enviar = form.querySelector('[type="submit"]');
    enviar.disabled = true;
    try {
      const r = await fetch(api, { method: 'POST', body: new FormData(form) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não deu para enviar agora. Tente de novo.');
      if (j.url) { location.href = j.url; return; }
      form.hidden = true;
      const ok = document.getElementById('recebido');
      ok.hidden = false;
      ok.focus();
    } catch (err) {
      erro.textContent = err.message;
    } finally {
      enviar.disabled = false;
    }
  });
});
