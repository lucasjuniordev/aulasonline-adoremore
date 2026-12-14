// Painel da coordenação para a área do aluno: /admin/alunos (acessos e módulos) e /admin/presenca (chamada).
// O index.js só chega aqui depois de conferir o Cloudflare Access.
import { ico } from './icone.js';
import { ehProducao, PROD_HOST, esc, json, PRIMEIRO, wa, foneBR, quando, hojeBR, destinatario, naTurma, PRIVILEGIADO, nomeBonito } from './comum.js';
import { MODULOS, NOMES_MODULOS, exerciciosDo, conteudoDo } from './conteudo.js';
import { INICIO_AULAS, FIM_AULAS, HORARIO, TIPOS, sabadoDe, todosSabados, ehSabadoDoCurso, diaBR, diaCurto, mesDe, MesDe, tipoDo, mensagemAviso, linkSeguro, selo } from './calendario.js';
import { provasLiberadas, liberarProvas } from './liberadas.js';
import { avisarTurma } from './push.js';
import { criarAcessos, paginaAulas, paginaProvas, paginaProva, paginaFerramentas, paginaJogos, SELECT_ALUNO, link } from './aluno.js';
import { carregarHistorico, historicoHTML } from './historico.js';
import { historicoComXP } from './motivacao.js';
import { requisitosCertificado, paginaCertificado } from './certificado.js';
import { carregarAcompanhamento, sumido, mensagemSumido, resumoSemana, DIAS_SUMIDO } from './acompanhamento.js';
import { rotasTreinoEquipe, carregarLicoes, licaoAtual, modoTreinoHTML, TREINO_CSS } from './treino.js';

// Datas: src/calendario.js (todo sábado de 28/11/2026 até o fim de 2027; online ou cancelada pela tabela dias_aula).
export { INICIO_AULAS, sabadoDe, aulasAte } from './calendario.js';

// ---------- Mensagem com o acesso ----------

const FERRAMENTAS = { afinador: 'afinador', metronomo: 'metrônomo', acordes: 'acordes', teclado: 'teclado virtual', 'acordes-teclado': 'acordes', notas: 'notas no braço', groove: 'groove com metrônomo' };
export function mensagemAcesso(a) {
  const d = destinatario(a);
  const ferr = [...new Set(MODULOS[a.modulo].ferramentas.map((f) => FERRAMENTAS[f]))];
  const lista = ferr.length > 1 ? `${ferr.slice(0, -1).join(', ')} e ${ferr.at(-1)}` : ferr[0];
  // Sem emoji: o wa.me estraga emoji em alguns aparelhos.
  return [
    d.nome ? `Olá, ${d.nome}!` : 'Olá!',
    `Aqui é da coordenação das aulas de música da Igreja Metodista em Ceilândia Norte. ${d.aluno ? 'Sua área do aluno já está no ar' : `A área do aluno de ${PRIMEIRO(a.nome)} já está no ar`}, com as aulas e os exercícios do módulo de ${a.modulo}, as provas e ferramentas como ${lista}.`,
    '',
    `*Endereço:* https://${PROD_HOST}/aluno`,
    `*Login:* ${a.login} (ou o número deste WhatsApp, só números com DDD)`,
    a.senha_hash ? `*Senha:* a que ${d.aluno ? 'você criou' : `${PRIMEIRO(a.nome)} criou`}. Se esqueceu, é só pedir aqui que voltamos para o número do WhatsApp.` : '*Senha:* o número deste WhatsApp, só os números com DDD. Depois dá para trocar.',
    '',
    'Deus abençoe!',
  ].join('\n');
}

// ---------- Visual ----------

export function navAdmin(atual) {
  const itens = [['inscricoes', '/admin', 'Inscrições'], ['alunos', '/admin/alunos', 'Alunos'], ['presenca', '/admin/presenca', 'Presença'], ['conteudo', '/admin/conteudo', 'Conteúdo'], ['professores', '/admin/professores', 'Professores'], ['acompanhamento', '/admin/acompanhamento', 'Treino'], ['insights', '/admin/insights', 'Insights'], ['licoes', '/admin/licoes', 'Lições'], ['gravacoes', '/admin/gravacoes', 'Gravações'], ['sugestoes', '/admin/sugestoes', 'Sugestões'], ['feedback', '/admin/feedback', 'Feedback'], ['interesses', '/admin/interesses', 'Interesses']];
  return `<nav class="adm-nav adm-nav--4" aria-label="Painel">${itens.map(([id, href, nome]) => `<a href="${href}"${id === atual ? ' aria-current="page"' : ''}>${nome}</a>`).join('')}</nav>`;
}
// CSS da navegação, também usado pelo painel de inscrições.
export const NAV_CSS = `.adm-nav { display: flex; gap: var(--space-2xs); margin-bottom: var(--space-lg); padding: var(--space-3xs); border-radius: var(--radius-pill); background: var(--color-paper-2); width: fit-content; max-width: 100%; flex-wrap: wrap; }
.adm-nav:has(a:nth-child(6)) { border-radius: var(--radius-card); }
.adm-nav a { padding: var(--space-2xs) var(--space-md); border-radius: var(--radius-pill); font-weight: 600; text-decoration: none; white-space: nowrap; min-height: 44px; display: inline-flex; align-items: center; }
.adm-nav a[aria-current="page"] { background: var(--color-ink); color: var(--color-paper); }
input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select, textarea { font-size: max(16px, 1rem); }
@media (max-width: 40rem) { .adm-nav { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); width: 100%; gap: var(--space-3xs); border-radius: var(--radius-card); } .adm-nav a { justify-content: center; padding: 0 var(--space-2xs); font-size: var(--text-sm); } .adm-nav--4 { grid-template-columns: repeat(4, minmax(0, 1fr)); } .adm-nav--4 a, .adm-nav--5 a { font-size: var(--text-xs); } .adm-nav--5 { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
@media (max-width: 25rem) { .adm-nav--4, .adm-nav--5 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }`;

const CSS = `body { font-weight: 500; }
main { max-width: 1200px; margin: 0 auto; padding: var(--space-xl) var(--space-lg) var(--space-3xl); }
header { display: flex; flex-wrap: wrap; gap: var(--space-md); align-items: end; justify-content: space-between; margin-bottom: var(--space-lg); }
header h1 { font-size: clamp(1.75rem, 9vw, var(--text-3xl)); line-height: 1; margin-bottom: var(--space-2xs); }
header p { color: var(--color-muted); font-size: var(--text-sm); }
${NAV_CSS}
.btn { display: inline-flex; gap: var(--space-xs); align-items: center; justify-content: center; min-height: 48px; padding: 0 var(--space-lg); border: 0; border-radius: var(--radius-stock); background: var(--color-accent); color: var(--color-ink); font-weight: 600; text-decoration: none; box-shadow: 0 4px 0 var(--color-accent-deep); cursor: pointer; }
.btn:active { translate: 0 3px; box-shadow: 0 1px 0 var(--color-accent-deep); }
.btn--wa { background: var(--color-mint); box-shadow: 0 4px 0 var(--color-mint-deep); }
.btn--leve { background: var(--color-card); box-shadow: inset 0 0 0 1px var(--color-rule); }
.btn--leve:active { box-shadow: inset 0 0 0 1px var(--color-rule); }
.aviso { margin-bottom: var(--space-lg); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-input); background: var(--color-mint); font-weight: 600; }
.numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--space-md); margin: 0 0 var(--space-lg); }
.numeros div { padding: var(--space-md) var(--space-lg); border-radius: var(--radius-card); background: var(--color-card); box-shadow: var(--shadow-card); }
.numeros dt { color: var(--color-muted); font-size: var(--text-sm); }
.numeros dd { margin: 0; font-size: var(--text-display-s); font-weight: 600; line-height: 1.1; }
.numeros dd small { font-size: .5em; color: var(--color-muted); }
.numeros .numeros__nota { margin-top: var(--space-3xs); font-size: var(--text-xs); color: var(--color-muted); }
.chips { display: flex; flex-wrap: wrap; gap: var(--space-xs); margin-bottom: var(--space-md); }
.privilegio { margin-top: var(--space-xl); }
.privilegio summary { min-height: 44px; display: flex; align-items: center; font-weight: 600; cursor: pointer; }
.form-priv { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--space-sm); align-items: end; margin-top: var(--space-sm); }
.form-priv label { display: grid; gap: var(--space-2xs); font-size: var(--text-sm); font-weight: 600; }
.form-priv input, .form-priv select { min-height: 44px; padding: 0 var(--space-sm); border: 1px solid var(--color-edge); border-radius: var(--radius-input); background: var(--color-card); font: inherit; }
.chip { min-height: 44px; padding: 0 var(--space-md); border: 1px solid var(--color-rule); border-radius: var(--radius-pill); background: var(--color-paper); color: var(--color-ink); cursor: pointer; display: inline-flex; align-items: center; gap: var(--space-2xs); text-decoration: none; white-space: nowrap; }
.chip[aria-pressed="true"], .chip[aria-current="date"] { background: var(--color-ink); color: var(--color-paper); border-color: var(--color-ink); }
.modulo { margin-bottom: var(--space-xl); }
.modulo > h2 { display: flex; align-items: center; gap: var(--space-sm); font-size: var(--text-xl); margin-bottom: var(--space-sm); }
.modulo > h2 img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; background: var(--color-paper-2); }
.modulo > h2 small { color: var(--color-muted); font-size: var(--text-sm); font-weight: 500; font-family: var(--font-body); }
.lista { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: var(--space-md); }
.card { display: flex; flex-direction: column; gap: var(--space-sm); padding: var(--space-lg); border-radius: var(--radius-card); background: var(--color-card); box-shadow: var(--shadow-card); }
.card h2, .card h3 { font-size: var(--text-lg); line-height: 1.2; }
.meta { color: var(--color-muted); font-size: var(--text-sm); }
.voltar { display: inline-flex; align-items: center; gap: var(--space-2xs); min-height: 44px; }
.tag { padding: 0 var(--space-xs); border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 600; background: var(--color-sugar); }
.login { display: flex; gap: var(--space-xs); align-items: center; padding: var(--space-xs) var(--space-sm); border-radius: var(--radius-input); background: var(--color-paper-2); font-family: ui-monospace, monospace; font-size: var(--text-sm); }
.login code { flex: 1; overflow-wrap: anywhere; }
.login button { min-height: 44px; padding: 0 var(--space-sm); border: 1px solid var(--color-rule); border-radius: var(--radius-pill); background: var(--color-card); cursor: pointer; font: inherit; font-family: var(--font-body); }
dl.info { display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: var(--space-xs) var(--space-md); margin: 0; font-size: var(--text-sm); }
dl.info dt { color: var(--color-muted); font-size: var(--text-xs); } dl.info dd { margin: 0; font-weight: 600; }
.troca { display: flex; gap: var(--space-xs); align-items: center; font-size: var(--text-sm); }
.troca select { flex: 1; min-height: 44px; padding: 0 var(--space-sm); border: 1px solid var(--color-edge); border-radius: var(--radius-input); background: var(--color-paper); font: inherit; }
.acoes { display: flex; flex-wrap: wrap; gap: var(--space-sm); margin-top: auto; }
.acoes .btn { flex: 1; font-size: var(--text-sm); }
.link-btn { min-height: 48px; padding: 0 var(--space-md); border: 1px solid var(--color-rule); border-radius: var(--radius-stock); background: none; color: var(--color-ink); font-weight: 600; cursor: pointer; font: inherit; font-weight: 600; }
.vazio { color: var(--color-muted); }
.tag--sumido { background: color-mix(in oklab, var(--color-accent-3) 30%, var(--color-card)); }
.tag--nova { background: var(--color-accent); }
.sumidos { margin-bottom: var(--space-lg); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-card); background: color-mix(in oklab, var(--color-accent-3) 12%, var(--color-card)); box-shadow: var(--shadow-card); }
.sumidos h2 { font-size: var(--text-lg); margin-bottom: var(--space-xs); }
.sumidos h2 small { color: var(--color-muted); }
.sumidos ul { display: grid; gap: var(--space-xs); margin: 0; padding: 0; list-style: none; }
.sumidos li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-xs) var(--space-md); padding: var(--space-xs) 0; border-top: 1px solid var(--color-rule); }
.sumidos li span { display: grid; flex: 1 1 220px; min-width: 0; }
.sumidos li small { color: var(--color-muted); font-size: var(--text-sm); }
.sumidos .btn { min-height: 44px; flex: none; }
.grav-card audio, .grav-card video { width: 100%; }
.grav-card video { max-height: 70vh; border-radius: var(--radius-input); background: var(--color-ink); }
.grav-card .botoes { display: flex; flex-wrap: wrap; gap: var(--space-xs); }
.grav__apagado { color: var(--color-muted); font-style: italic; }
.grav-card--nova { background: color-mix(in oklab, var(--color-accent) 12%, var(--color-card)); }
.grav-recado { margin: 0; padding: var(--space-xs) var(--space-md); border-radius: var(--radius-input); background: var(--color-paper-2); color: var(--color-ink-2); font-size: var(--text-sm); }
.grav-form { display: grid; gap: var(--space-xs); }
.grav-form textarea { padding: var(--space-sm) var(--space-md); border: 1px solid var(--color-edge); border-radius: var(--radius-input); background: var(--color-paper); font: inherit; font-weight: 500; resize: vertical; }
.datas { display: flex; gap: var(--space-xs); overflow-x: auto; padding-bottom: var(--space-2xs); margin-bottom: var(--space-md); }
.chamada { display: grid; gap: var(--space-xs); }
.linha { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-sm); align-items: center; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-card); background: var(--color-card); box-shadow: var(--shadow-card); }
.linha b { display: block; line-height: 1.25; }
.linha .meta { font-size: var(--text-xs); }
.marcas { display: flex; gap: var(--space-3xs); }
.marcas button { min-width: 48px; min-height: 48px; padding: 0 var(--space-sm); border: 1px solid var(--color-rule); border-radius: var(--radius-input); background: var(--color-paper); color: var(--color-ink); font: inherit; font-weight: 600; cursor: pointer; }
.marcas button[value="presente"][aria-pressed="true"] { background: var(--color-mint); border-color: var(--color-mint-deep); }
.marcas button[value="falta"][aria-pressed="true"] { background: var(--color-error); border-color: var(--color-error); color: var(--color-card); }
.marcas button[value="justificada"][aria-pressed="true"] { background: var(--color-sand); border-color: var(--color-kraft); }
.marcas button[aria-busy="true"] { opacity: .5; }
.rodape { display: flex; flex-wrap: wrap; gap: var(--space-sm); align-items: center; justify-content: space-between; margin-top: var(--space-lg); padding-top: var(--space-lg); border-top: 1px solid var(--color-rule); }
.mes { margin-bottom: var(--space-md); padding: var(--space-md); border-radius: var(--radius-card); background: var(--color-card); box-shadow: var(--shadow-card); }
.mes__topo { display: grid; grid-template-columns: 48px 1fr 48px; align-items: center; margin-bottom: var(--space-sm); }
.mes__topo h2 { text-align: center; font-size: var(--text-lg); }
.mes__seta { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; font-size: 28px; line-height: 1; text-decoration: none; color: var(--color-ink); }
a.mes__seta { background: var(--color-paper-2); }
.mes__dias { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-xs); }
.dia { display: grid; justify-items: center; align-content: center; min-height: 64px; padding: var(--space-2xs); border: 1px solid var(--color-rule); border-radius: var(--radius-input); background: var(--color-paper); color: var(--color-ink); text-decoration: none; }
.dia b { font-family: var(--font-display); font-size: var(--text-xl); line-height: 1.1; }
.dia { min-width: 0; }
.dia small { font-size: var(--text-xs); line-height: 1.15; text-align: center; color: var(--color-muted); } /* "sem chamada" quebra em 2 linhas no celular estreito */
.dia--feita { background: color-mix(in oklab, var(--color-mint) 35%, var(--color-card)); border-color: var(--color-mint-deep); }
.dia--pendente small { color: var(--color-error); font-weight: 600; }
.dia--futura { border-style: dashed; }
.dia--online { box-shadow: inset 0 -4px 0 var(--color-accent-2); }
.dia--online small { color: var(--color-accent-2); font-weight: 600; }
.dia--cancelada { background: var(--color-paper-2); }
.dia--cancelada b { text-decoration: line-through; color: var(--color-muted); }
.dia--cancelada small { color: var(--color-error); font-weight: 600; }
.dia[aria-current="date"] { outline: 3px solid var(--color-ink); outline-offset: 1px; }
.mes__hoje { display: inline-flex; align-items: center; min-height: 44px; margin-top: var(--space-xs); font-size: var(--text-sm); font-weight: 600; }
.dia-cartao { margin-bottom: var(--space-lg); }
.dia-cartao__topo { display: flex; justify-content: space-between; align-items: start; gap: var(--space-sm); }
.dia-cartao h2 { font-size: var(--text-2xl); }
.selo { flex: none; padding: var(--space-3xs) var(--space-sm); border-radius: var(--radius-pill); font-size: var(--text-xs); font-weight: 600; background: var(--color-mint); }
.selo--online { background: var(--color-sugar); } .selo--cancelada { background: color-mix(in oklab, var(--color-error) 18%, var(--color-card)); color: var(--color-error); }
.mudar { margin-top: var(--space-sm); }
.mudar summary { display: inline-flex; align-items: center; gap: var(--space-xs); min-height: 44px; padding: 0 var(--space-md); border: 1px solid var(--color-rule); border-radius: var(--radius-pill); background: var(--color-paper); font-weight: 600; cursor: pointer; list-style: none; }
.mudar summary::-webkit-details-marker { display: none; }
.mudar summary::after { content: ''; width: 8px; height: 8px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; rotate: 45deg; translate: 0 -2px; }
.mudar[open] summary::after { rotate: 225deg; translate: 0 2px; }
.dia-cartao > .btn--wa { margin-top: var(--space-sm); }
.mudar__form { display: grid; gap: var(--space-md); padding-top: var(--space-sm); }
.tipos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2xs); margin: 0; padding: 0; border: 0; }
.tipos legend { margin-bottom: var(--space-2xs); font-size: var(--text-sm); font-weight: 600; }
.tipos label { position: relative; }
.tipos input { position: absolute; opacity: 0; }
.tipos span { display: grid; place-items: center; min-height: 48px; border: 1px solid var(--color-rule); border-radius: var(--radius-input); background: var(--color-paper); font-weight: 600; cursor: pointer; }
.tipos input:checked + span { background: var(--color-ink); color: var(--color-paper); border-color: var(--color-ink); }
.tipos input:focus-visible + span { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.campo { display: grid; gap: var(--space-3xs); font-size: var(--text-sm); font-weight: 600; }
.campo input { min-height: 48px; padding: 0 var(--space-md); border: 1px solid var(--color-edge); border-radius: var(--radius-input); background: var(--color-paper); font: inherit; font-weight: 500; }
.bloco { padding: var(--space-lg); border-radius: var(--radius-card); background: var(--color-paper-2); text-align: center; }
.prof-topo { margin-bottom: var(--space-xs); font-size: var(--text-sm); color: var(--color-muted); }
.prof-topo b { color: var(--color-ink); }
.tipos--multi { grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); }
.card--off { opacity: .6; }
.novo-prof { margin-bottom: var(--space-lg); max-width: 560px; }
.check-linha { display: flex; gap: var(--space-xs); align-items: center; min-height: 44px; font-size: var(--text-sm); }
.check-linha input { flex: none; width: 22px; height: 22px; accent-color: var(--color-ink); }
.novo-prof h2, .card h2, .card h3 { margin-bottom: var(--space-2xs); }
.sugestao { gap: var(--space-xs); }
.sugestao__topo { display: flex; justify-content: space-between; align-items: center; }
.sugestao__onde { font-weight: 700; }
.sugestao__trecho { margin: 0; padding: var(--space-xs) var(--space-sm); background: var(--color-paper-2); border-radius: var(--radius-input); color: var(--color-muted); font-size: var(--text-sm); }
.sugestao__texto { font-size: var(--text-md); white-space: pre-wrap; }
.sugestao--feita { opacity: .7; }
.feedback__dados { overflow-wrap: anywhere; }
.insight__grupos { display: flex; flex-wrap: wrap; gap: var(--space-3xs); margin: 0; }
.insight__msg { margin: var(--space-xs) 0 0; padding: var(--space-sm); border-radius: var(--radius-input); background: var(--color-paper-2); font: inherit; font-size: var(--text-sm); white-space: pre-wrap; overflow-wrap: anywhere; }
.insight details summary { min-height: 44px; display: flex; align-items: center; font-weight: 600; cursor: pointer; }
.insight__motivo { margin: 0; color: var(--color-muted); font-size: var(--text-sm); font-style: italic; }
.insight--parado { opacity: .8; }
.feedback__nav { display: inline-block; max-width: 60ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
.selo--aberta { background: var(--color-accent); }
.chip[aria-current] { background: var(--color-ink); color: var(--color-paper); border-color: var(--color-ink); }
.legenda { margin: calc(-1 * var(--space-sm)) 0 var(--space-md); }
@media (max-width: 48rem) {
  main { padding: var(--space-md) var(--space-md) var(--space-2xl); }
  .mes__dias { grid-template-columns: repeat(auto-fill, minmax(56px, 1fr)); }
  .numeros { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-sm); }
  .numeros div { padding: var(--space-sm) var(--space-md); } .numeros dd { font-size: var(--text-2xl); }
  .numeros div:last-child:nth-child(odd) { grid-column: 1 / -1; }
  header .btn, .rodape .btn, .rodape form, .rodape form button { width: 100%; }
  .linha { grid-template-columns: minmax(0, 1fr); }
  .marcas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
}`;

export function pagina(titulo, atual, corpo, script = '', nav = null) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(titulo)} | Aulas de música</title><meta name="theme-color" content="#f7f3e8">
<link rel="preconnect" href="https://api.fontshare.com"><link href="https://api.fontshare.com/v2/css?f[]=chillax@500,600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/base.css"><style>${CSS}${TREINO_CSS}</style></head><body><a class="skip" href="#conteudo">Pular para o conteúdo</a><main id="conteudo">
${nav ?? navAdmin(atual)}
${corpo}
</main>${script}</body></html>`;
}
const html = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
const aviso = (url) => {
  const a = (url.searchParams.get('aviso') || '').slice(0, 140);
  return a ? `<p class="aviso" role="status">${esc(a)}</p>` : '';
};
const porModulo = (alunos) => NOMES_MODULOS.map((m) => [m, alunos.filter((a) => a.modulo === m)]).filter(([, l]) => l.length);
const cabModulo = (m, n, extra = '') => `<h2><img src="${esc(MODULOS[m].img)}" alt="" width="40" height="40">${esc(m)} <small>${n === 1 ? '1 aluno' : `${n} alunos`}${extra}</small></h2>`;

// ---------- Histórico de um aluno (coordenação e professor) ----------

export function paginaHistorico(a, h, { base = '/admin/alunos', tudo = false, nav = null, atual = 'alunos' } = {}) {
  const link = `${base}/historico?id=${a.id}`;
  return pagina(`Histórico de ${a.nome}`, atual, `<header><div><p class="meta"><a class="voltar" href="${esc(base)}">${ico('voltar')} Alunos</a></p><h1>${esc(a.nome)}</h1>
<p>Login <b>${esc(a.login)}</b>, módulo de ${esc(a.modulo)}, <span class="num">${esc(a.idade)} anos</span>, ${a.ultimo_acesso ? `entrou ${esc(quando(a.ultimo_acesso))}` : 'ainda não entrou'}</p></div>${base === '/admin/alunos' ? `<a class="btn btn--leve" href="/admin/alunos/certificado?id=${esc(a.id)}">Certificado</a>` : ''}</header>
${historicoHTML(h, { limite: tudo ? 0 : 60, tudo: `${link}&tudo=1#hist-titulo` })}`, '', nav);
}
export async function rotaHistorico(env, url, { base, permitido = () => true, nav = null, atual = 'alunos' }) {
  const id = Number(url.searchParams.get('id'));
  const a = Number.isInteger(id) && id > 0 ? await env.DB.prepare(`${SELECT_ALUNO} WHERE a.id = ?`).bind(id).first() : null;
  if (!a || !permitido(a)) return Response.redirect(`${url.origin}${base}`, 303);
  const { h } = historicoComXP(a, await carregarHistorico(env, a.id));
  return html(paginaHistorico(a, h, { base, tudo: url.searchParams.get('tudo') === '1', nav, atual }));
}

// ---------- /admin/alunos ----------

// acomp: o que carregarAcompanhamento devolve (resumo da semana e quem sumiu).
// professores: os ativos, para escolher o professor de cada aluno.
export function paginaAlunos(alunos, { faltam = 0, progresso = [], provas = [], xp = {}, acomp = {}, licoes = [], professores = [], url = new URL(`https://${PROD_HOST}/admin/alunos`), agora = new Date() } = {}) {
  const feitosDe = (a) => {
    const ids = new Set(exerciciosDo(a.modulo).map((e) => e.id));
    return progresso.filter((p) => p.aluno_id === a.id && ids.has(p.item)).length;
  };
  const provasDe = (a) => {
    const ids = new Set(conteudoDo(a.modulo).provas.map((p) => p.id));
    const melhores = {};
    for (const p of provas) if (p.aluno_id === a.id && ids.has(p.prova)) melhores[p.prova] = Math.max(melhores[p.prova] ?? 0, p.acertos / p.total);
    const v = Object.values(melhores);
    return v.length ? `${v.length}, média ${Math.round((v.reduce((t, x) => t + x, 0) / v.length) * 100)}%` : 'nenhuma';
  };
  const entraram = alunos.filter((a) => a.ultimo_acesso).length;
  const sumiu = Object.fromEntries(alunos.map((a) => [a.id, sumido(a, acomp[a.id], agora)]).filter(([, x]) => x));
  const card = (a) => {
    const menor = Number(a.idade) < 18;
    const s = sumiu[a.id];
    const busca = [a.nome, a.login, a.responsavel, String(a.whatsapp ?? '').replace(/\D/g, '')].join(' ').toLowerCase();
    return `<article class="card" data-busca="${esc(busca)}" data-modulo="${esc(a.modulo)}">
  <div><h3>${esc(a.nome)}</h3><p class="meta"><span class="num">${esc(a.idade)} anos</span>${menor ? ' <span class="tag">menor</span>' : ''}${a.pagamento === PRIVILEGIADO ? ' <span class="tag">acesso privilegiado</span>' : ''}${s && !s.nunca ? ` <span class="tag tag--sumido">sumido há ${s.dias} dias</span>` : ''}, ${a.ultimo_acesso ? `entrou ${esc(quando(a.ultimo_acesso, agora))}` : 'ainda não entrou'}</p></div>
  <div class="login"><code>${esc(a.login)}</code><button type="button" data-copiar="${esc(a.login)}">Copiar</button></div>
  <dl class="info">
    <div><dt>Exercícios</dt><dd class="num">${feitosDe(a)}/${exerciciosDo(a.modulo).length}</dd></div>
    <div><dt>Provas</dt><dd class="num">${provasDe(a)}</dd></div>
    <div><dt>Presença</dt><dd class="num">${a.presentes || 0}/${a.chamadas || 0}</dd></div>
    <div><dt>Jogos</dt><dd class="num">${xp[a.id] ? `${xp[a.id]} XP` : '0 XP'}</dd></div>
  </dl>
  <form method="post" action="/admin/alunos/modulo" class="troca"><input type="hidden" name="id" value="${esc(a.id)}">
    <label for="mod-${esc(a.id)}">Módulo</label>
    <select id="mod-${esc(a.id)}" name="modulo">${NOMES_MODULOS.map((m) => `<option${m === a.modulo ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>
    <noscript><button type="submit" class="link-btn">Salvar</button></noscript>
  </form>
  ${professores.length && a.pagamento !== PRIVILEGIADO ? `<form method="post" action="/admin/alunos/professor" class="troca"><input type="hidden" name="id" value="${esc(a.id)}">
    <label for="prof-${esc(a.id)}">Professor</label>
    <select id="prof-${esc(a.id)}" name="professor"><option value="">Só a coordenação</option>${professores.map((p) => `<option value="${esc(p.id)}"${p.id === a.professor_id ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>
    <noscript><button type="submit" class="link-btn">Salvar</button></noscript>
  </form>` : ''}
  <p class="meta">Senha: ${a.senha_hash ? '<b>trocada pelo aluno</b>' : 'número do WhatsApp'}${a.bloqueado_ate && new Date(a.bloqueado_ate.replace(' ', 'T') + 'Z') > agora ? '. <b>Bloqueado por tentativas</b>' : ''}</p>
  <div class="acoes">
    <a class="btn btn--leve" href="/admin/alunos/historico?id=${esc(a.id)}">Ver histórico</a>
    <a class="btn btn--wa" href="${esc(wa(a.whatsapp, resumoSemana(a, acomp[a.id], agora, { licao: licaoAtual(licoes, a, agora) }).texto))}" target="_blank" rel="noopener" title="Para ${esc(foneBR(a.whatsapp))}">Resumo da semana</a>
    <a class="btn btn--leve" href="${esc(wa(a.whatsapp, mensagemAcesso(a)))}" target="_blank" rel="noopener" title="${esc(foneBR(a.whatsapp))}">Enviar acesso</a>
    ${a.senha_hash || a.bloqueado_ate ? `<form method="post" action="/admin/alunos/senha" data-pergunta="Voltar a senha de ${esc(a.nome)} para o número do WhatsApp?"><input type="hidden" name="id" value="${esc(a.id)}"><button type="submit" class="link-btn">Resetar senha</button></form>` : ''}
  </div>
</article>`;
  };
  const contaMod = porModulo(alunos);
  return pagina('Alunos', 'alunos', `<header><div><h1>Alunos</h1><p>No primeiro acesso, login e senha são o WhatsApp; lá dentro o aluno confirma o login com nome (primeiro e último, como maria.costa; nomes repetidos ganham o nome do meio). A senha continua sendo o WhatsApp até ele trocar.</p></div>
${faltam ? `<form method="post" action="/admin/alunos/gerar"><button class="btn" type="submit">Gerar ${faltam === 1 ? '1 acesso que falta' : `${faltam} acessos que faltam`}</button></form>` : ''}</header>
${aviso(url)}
<dl class="numeros">
  <div><dt>Alunos</dt><dd class="num">${alunos.length}</dd>${alunos.length > alunos.filter(naTurma).length ? `<dd class="numeros__nota">${alunos.filter(naTurma).length} da turma + ${alunos.length - alunos.filter(naTurma).length} com acesso privilegiado</dd>` : ''}</div>
  <div><dt>Já entraram</dt><dd class="num">${entraram}<small>/${alunos.length}</small></dd></div>
  <div><dt>Sumidos</dt><dd class="num">${Object.keys(sumiu).length}</dd></div>
</dl>
${sumidosHTML(alunos.filter((a) => sumiu[a.id]), sumiu, { whatsapp: true })}
<div class="chips">${contaMod.map(([m, l]) => `<button type="button" class="chip" data-filtro="${esc(m)}" aria-pressed="false"><b class="num">${l.length}</b> ${esc(m)}</button>`).join('')}
<input type="search" id="busca" placeholder="Buscar nome, login ou WhatsApp…" aria-label="Buscar aluno" autocomplete="off" style="flex:1;min-width:200px;min-height:44px;padding:0 var(--space-md);border:1px solid var(--color-edge);border-radius:var(--radius-pill);background:var(--color-card)"></div>
${alunos.length ? contaMod.map(([m, l]) => `<section class="modulo" data-secao="${esc(m)}">${cabModulo(m, l.length)}<div class="lista">${l.map(card).join('')}</div></section>`).join('') : '<p class="vazio">Nenhum acesso gerado ainda.</p>'}
<p class="vazio" id="nada" hidden>Nenhum aluno com esse nome, login ou WhatsApp.</p>
<details class="card privilegio"><summary>Dar acesso privilegiado</summary>
  <p class="meta">Para quem não é da turma e não paga, mas usa a área do aluno (família, convidados). Fica fora da chamada e das 40 vagas. Login: primeiro e último nome com ponto (maria.costa); senha, o WhatsApp.</p>
  <form method="post" action="/admin/alunos/privilegiado" class="form-priv">
    <label>Nome completo<input name="nome" required maxlength="120" autocomplete="off"></label>
    <label>Idade<input name="idade" type="number" min="3" max="120" inputmode="numeric" required autocomplete="off" data-idade-priv></label>
    <label data-resp-priv hidden>Responsável (menor de 18)<input name="responsavel" maxlength="120" autocomplete="off"></label>
    <label>WhatsApp<input name="whatsapp" type="tel" inputmode="tel" required autocomplete="off" placeholder="(61) 99999-0000"></label>
    <label>Instrumento<select name="instrumento">${NOMES_MODULOS.map((m) => `<option>${esc(m)}</option>`).join('')}</select></label>
    <button type="submit" class="btn">Criar acesso</button>
  </form>
</details>`,
  `<script>
const cards = [...document.querySelectorAll('.card[data-busca]')];
let mod = '';
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
function filtrar() {
  const q = norm(document.getElementById('busca').value.trim());
  let n = 0;
  for (const c of cards) { const ok = (!mod || c.dataset.modulo === mod) && (!q || norm(c.dataset.busca).includes(q)); c.hidden = !ok; if (ok) n++; }
  document.querySelectorAll('[data-secao]').forEach((s) => { s.hidden = ![...s.querySelectorAll('.card[data-busca]')].some((c) => !c.hidden); });
  document.getElementById('nada').hidden = n > 0 || !cards.length;
}
document.getElementById('busca').addEventListener('input', filtrar);
document.querySelectorAll('[data-filtro]').forEach((b) => b.addEventListener('click', () => {
  mod = mod === b.dataset.filtro ? '' : b.dataset.filtro;
  document.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filtro === mod)));
  filtrar();
}));
document.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copiar); b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar'; }, 1500); } catch { prompt('Copie o login:', b.dataset.copiar); }
}));
document.querySelectorAll('form.troca select').forEach((s) => s.addEventListener('change', () => s.form.submit()));
const idPriv = document.querySelector('[data-idade-priv]');
if (idPriv) idPriv.addEventListener('change', () => { const menor = +idPriv.value > 0 && +idPriv.value < 18, r = document.querySelector('[data-resp-priv]'); r.hidden = !menor; r.querySelector('input').required = menor; });
document.querySelectorAll('form[data-pergunta]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));
</script>`);
}

// Quem não entra há mais de 7 dias. whatsapp: a coordenação tem o botão para chamar; o professor só vê a lista.
export function sumidosHTML(lista, sumiu, { whatsapp = false } = {}) {
  if (!lista.length) return '';
  const ord = [...lista].sort((a, b) => sumiu[b.id].dias - sumiu[a.id].dias);
  return `<section class="sumidos" aria-labelledby="sumidos-titulo">
  <h2 id="sumidos-titulo">Sumidos há mais de ${DIAS_SUMIDO} dias <small class="num">${lista.length}</small></h2>
  <ul>${ord.map((a) => {
    const s = sumiu[a.id];
    return `<li><span><b>${esc(a.nome)}</b><small>${esc(a.modulo)}, ${s.nunca ? 'nunca entrou' : `há ${s.dias} dias sem entrar`}</small></span>${whatsapp ? `<a class="btn btn--wa" href="${esc(wa(a.whatsapp, s.nunca ? mensagemAcesso(a) : mensagemSumido(a, s)))}" target="_blank" rel="noopener">${s.nunca ? 'Mandar o acesso' : 'Chamar'}</a>` : ''}</li>`;
  }).join('')}</ul>
</section>`;
}

// ---------- /admin/presenca ----------

const MARCAS = [['presente', 'P', 'Presente'], ['falta', 'F', 'Falta'], ['justificada', 'J', 'Falta justificada']];

// Seletor de datas: um mês por vez, com setas para o mês anterior e o seguinte. Cada sábado mostra se é online,
// cancelado ou se já tem chamada.
function calendario(data, hoje, dias, chamadas, base = '/admin') {
  const sabados = todosSabados();
  const mes = data.slice(0, 7);
  const meses = [...new Set(sabados.map((d) => d.slice(0, 7)))];
  const i = meses.indexOf(mes);
  const ir = (m) => (m ? `${base}/presenca?data=${sabados.find((d) => d.startsWith(m))}` : '');
  const seta = (m, rot, txt) => (m ? `<a class="mes__seta" href="${ir(m)}" aria-label="${rot}">${txt}</a>` : `<span class="mes__seta" aria-hidden="true"></span>`);
  const chip = (d) => {
    const t = tipoDo(dias, d).tipo;
    const st = t === 'cancelada' ? 'cancelada' : d > hoje ? 'futura' : chamadas[d] ? 'feita' : 'pendente';
    const dica = { cancelada: 'cancelada', futura: 'ainda não aconteceu', feita: 'chamada feita', pendente: 'chamada não feita' }[st];
    return `<a class="dia dia--${st}${t === 'online' ? ' dia--online' : ''}" href="${base}/presenca?data=${d}"${d === data ? ' aria-current="date"' : ''} title="${diaBR(d)}: ${dica}${t === 'online' ? ', online' : ''}"><b>${d.slice(8, 10)}</b><small>${t === 'cancelada' ? 'sem aula' : t === 'online' ? 'online' : d > hoje ? '' : chamadas[d] ? ico('certo') : 'sem chamada'}</small></a>`;
  };
  return `<section class="mes" aria-label="Sábados de ${esc(mesDe(data))}">
  <div class="mes__topo">${seta(meses[i - 1], 'Mês anterior', ico('anterior', 'ico--botao'))}<h2>${esc(MesDe(data))}</h2>${seta(meses[i + 1], 'Próximo mês', ico('proximo', 'ico--botao'))}</div>
  <div class="mes__dias">${sabados.filter((d) => d.startsWith(mes)).map(chip).join('')}</div>
  ${data !== sabadoDe(hoje) && sabadoDe(hoje) >= INICIO_AULAS && sabadoDe(hoje) <= FIM_AULAS ? `<a class="mes__hoje" href="${base}/presenca">Ir para o sábado desta semana</a>` : ''}
</section>`;
}

// Cartão do sábado escolhido: tipo da aula (presencial, online, cancelada), motivo e link, e o aviso para a turma.
function cartaoDia(data, dia, mudar = true) {
  const t = dia.tipo;
  return `<section class="card dia-cartao dia-cartao--${esc(t)}">
  <div class="dia-cartao__topo"><div><p class="meta">Sábado, ${esc(diaBR(data))}<br>${HORARIO}</p><h2>${t === 'cancelada' ? 'Aula cancelada' : t === 'online' ? 'Aula online' : 'Aula presencial'}</h2></div>${selo(t)}</div>
  ${dia.motivo ? `<p>${esc(dia.motivo)}</p>` : ''}
  ${t === 'online' && linkSeguro(dia.link) ? `<p><a href="${esc(linkSeguro(dia.link))}" target="_blank" rel="noopener">${esc(linkSeguro(dia.link))}</a></p>` : ''}
  ${mudar ? `<details class="mudar">
    <summary>Mudar este sábado</summary>
    <form method="post" action="/admin/aulas/dia" class="mudar__form" data-confirma-cancelar="Cancelar a aula de ${esc(diaBR(data))}? Se já tiver chamada nesse dia, ela é apagada.">
      <input type="hidden" name="data" value="${esc(data)}">
      <fieldset class="tipos"><legend>Como vai ser a aula</legend>
        ${Object.entries(TIPOS).map(([v, nome]) => `<label><input type="radio" name="tipo" value="${v}"${v === t ? ' checked' : ''}><span>${nome}</span></label>`).join('')}
      </fieldset>
      <label class="campo" data-so="online">Link da aula online<input name="link" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://meet.google.com/…" value="${esc(dia.link || '')}"></label>
      <label class="campo" data-so="online cancelada">Motivo ou recado para os alunos<input name="motivo" maxlength="200" autocomplete="off" placeholder="${t === 'online' ? 'Ex.: chuva forte, vamos fazer online…' : 'Ex.: evento na igreja…'}" value="${esc(dia.motivo || '')}"></label>
      <button class="btn" type="submit">Salvar</button>
    </form>
  </details>` : '<p class="meta">Para mudar este sábado (online ou cancelado), fale com a coordenação.</p>'}
  ${mudar && t !== 'presencial' ? `<a class="btn btn--wa" href="https://wa.me/?text=${encodeURIComponent(mensagemAviso(data, dia))}" target="_blank" rel="noopener">Avisar a turma no WhatsApp</a>` : ''}
</section>`;
}

export function paginaPresenca(alunos, data, { hoje = data, dias = {}, chamadas = {}, marcas = {}, url = new URL(`https://${PROD_HOST}/admin/presenca`), base = '/admin', mudar = true, nav = null } = {}) {
  const dia = tipoDo(dias, data);
  const conta = (s) => alunos.filter((a) => marcas[a.id] === s).length;
  const sem = alunos.filter((a) => !marcas[a.id]).length;
  const linha = (a) => `<div class="linha" data-aluno="${esc(a.id)}">
  <div><b>${esc(a.nome)}</b><span class="meta">${Number(a.idade) < 18 ? '<span class="tag">menor</span> ' : ''}presença <span class="num">${a.chamadas ? `${a.presentes}/${a.chamadas}` : 'sem chamada'}</span></span></div>
  <form method="post" action="${base}/presenca" class="marcas" aria-label="Presença de ${esc(a.nome)}">
    <input type="hidden" name="aluno" value="${esc(a.id)}"><input type="hidden" name="data" value="${esc(data)}">
    ${MARCAS.map(([v, l, t]) => `<button type="submit" name="status" value="${v}" aria-pressed="${marcas[a.id] === v}" title="${t}" aria-label="${t}">${l}</button>`).join('')}
  </form>
</div>`;
  let chamada;
  if (dia.tipo === 'cancelada') chamada = '<p class="vazio bloco">Sem chamada: a aula deste sábado foi cancelada.</p>';
  else if (data > hoje) chamada = '<p class="vazio bloco">A chamada abre no dia da aula. Antes disso, dá para marcar este sábado como online ou cancelado.</p>';
  else if (!alunos.length) chamada = `<p class="vazio">${base === '/prof' ? 'A coordenação ainda não marcou alunos para você.' : 'Gere os acessos em Alunos para fazer a chamada.'}</p>`;
  else chamada = `<dl class="numeros" data-resumo>
  <div><dt>Presentes</dt><dd class="num" data-n="presente">${conta('presente')}</dd></div>
  <div><dt>Faltas</dt><dd class="num" data-n="falta">${conta('falta')}</dd></div>
  <div><dt>Justificadas</dt><dd class="num" data-n="justificada">${conta('justificada')}</dd></div>
  <div><dt>Sem marcar</dt><dd class="num" data-n="">${sem}<small>/${alunos.length}</small></dd></div>
</dl>
<p class="meta legenda">P é presente, F é falta e J é falta justificada. Toque de novo para desmarcar.</p>
${porModulo(alunos).map(([m, l]) => `<section class="modulo">${cabModulo(m, l.length)}<div class="chamada">${l.map(linha).join('')}</div></section>`).join('')}
<div class="rodape"><p class="meta">Terminou a aula? Quem ficou sem marcação vira falta.</p>
<form method="post" action="${base}/presenca/resto" data-pergunta="Marcar falta para quem está sem marcação em ${esc(diaBR(data))}?"><input type="hidden" name="data" value="${esc(data)}"><button class="btn btn--leve" type="submit">Marcar falta em quem sobrou</button></form></div>`;
  return pagina(`Presença ${diaBR(data)}`, 'presenca', `<header><div><h1>Presença</h1><p>Todo sábado, ${HORARIO}, de ${diaBR(INICIO_AULAS)} até o fim de 2027 (último sábado: ${diaBR(FIM_AULAS)}). A chamada só abre no dia da aula.</p></div></header>
${aviso(url)}
${calendario(data, hoje, dias, chamadas, base)}
${cartaoDia(data, dia, mudar)}
${chamada}`,
  `<script>
document.querySelectorAll('form.marcas').forEach((f) => f.querySelectorAll('button').forEach((b) => b.addEventListener('click', async (e) => {
  e.preventDefault();
  if (b.getAttribute('aria-busy') === 'true') return;
  const desmarca = b.getAttribute('aria-pressed') === 'true';
  const fd = new FormData(f); fd.set('status', desmarca ? '' : b.value);
  b.setAttribute('aria-busy', 'true');
  try {
    const r = await fetch(f.action, { method: 'POST', body: fd, headers: { accept: 'application/json' } });
    const j = await r.json();
    if (!j.ok) throw new Error(j.erro || 'Não deu certo.');
    f.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.value === j.status)));
    const n = { presente: 0, falta: 0, justificada: 0, '': 0 };
    document.querySelectorAll('form.marcas').forEach((g) => { const on = g.querySelector('[aria-pressed="true"]'); n[on ? on.value : '']++; });
    document.querySelectorAll('[data-n]').forEach((d) => { d.firstChild.textContent = n[d.dataset.n]; });
    if (j.aviso) alert(j.aviso);
  } catch (err) { alert('Não consegui salvar: ' + err.message); }
  finally { b.removeAttribute('aria-busy'); }
})));
document.querySelectorAll('form[data-pergunta]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.pergunta)) e.preventDefault(); }));
// Formulário do sábado: mostra o link só para online e o motivo para online e cancelada.
document.querySelectorAll('.mudar__form').forEach((f) => {
  const mostrar = () => { const t = f.querySelector('input[name="tipo"]:checked')?.value; f.querySelectorAll('[data-so]').forEach((c) => { c.hidden = !c.dataset.so.split(' ').includes(t); }); const l = f.querySelector('input[name="link"]'); if (l) l.required = t === 'online'; };
  f.addEventListener('change', mostrar); mostrar();
  f.addEventListener('submit', (e) => { if (f.querySelector('input[name="tipo"]:checked')?.value === 'cancelada' && !confirm(f.dataset.confirmaCancelar)) e.preventDefault(); });
});
</script>`, nav);
}

// ---------- Rotas ----------

// .privilegio: formulário de acesso privilegiado, no fim da página de alunos
export const ALUNOS_SQL = `SELECT a.*, i.nome, i.idade, i.whatsapp, i.responsavel, i.whatsapp_de, i.pagamento,
  (SELECT count(*) FROM presencas x WHERE x.aluno_id = a.id AND x.status = 'presente') AS presentes,
  (SELECT count(*) FROM presencas x WHERE x.aluno_id = a.id) AS chamadas
  FROM alunos a JOIN inscricoes i ON i.id = a.inscricao_id ORDER BY i.nome COLLATE NOCASE`;

export async function rotasAdminAlunos(req, env, url) {
  const p = url.pathname;
  const post = req.method === 'POST';
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const prod = ehProducao(req.url);
  const volta = (caminho, msg) => Response.redirect(`${url.origin}${caminho}${caminho.includes('?') ? '&' : '?'}aviso=${encodeURIComponent(msg)}`, 303);

  // Acompanhamento do treino e lição de casa (src/treino.js).
  const treino = await rotasTreinoEquipe(req, env, url, {
    base: '/admin', autor: 'Prof Júnior', modulos: NOMES_MODULOS,
    alunos: async () => (await env.DB.prepare(ALUNOS_SQL).all()).results.filter(naTurma),
    acompanhamento: () => carregarAcompanhamento(env),
    pagina: (titulo, aba, corpo) => html(pagina(titulo, aba, corpo)),
  });
  if (treino) return treino;

  if (p === '/admin/alunos' && !post) {
    const { results: alunos } = await env.DB.prepare(ALUNOS_SQL).all();
    const faltam = (await env.DB.prepare('SELECT count(*) AS n FROM inscricoes i LEFT JOIN alunos a ON a.inscricao_id = i.id WHERE a.id IS NULL').first()).n;
    const progresso = (await env.DB.prepare('SELECT aluno_id, item FROM progresso').all()).results;
    const provas = (await env.DB.prepare('SELECT aluno_id, prova, acertos, total FROM provas').all()).results;
    const xp = Object.fromEntries((await env.DB.prepare('SELECT aluno_id, sum(xp) AS xp FROM jogos_partidas GROUP BY aluno_id').all()).results.map((r) => [r.aluno_id, r.xp]));
    const [acomp, licoes] = await Promise.all([carregarAcompanhamento(env), carregarLicoes(env)]);
    const professores = await env.DB.prepare('SELECT id, nome FROM professores WHERE ativo = 1 ORDER BY nome').all().then((r) => r.results, () => []);
    return html(paginaAlunos(alunos, { faltam, progresso, provas, xp, acomp, licoes, professores, url }));
  }
  if (p === '/admin/alunos/historico' && !post) return rotaHistorico(env, url, { base: '/admin/alunos' });
  // Certificado de qualquer aluno: a coordenação pode emitir mesmo antes do módulo completo (aparece um aviso, fora da impressão).
  if (p === '/admin/alunos/certificado' && !post) {
    const id = Number(url.searchParams.get('id'));
    const a = Number.isInteger(id) && id > 0 ? await env.DB.prepare(`${SELECT_ALUNO} WHERE a.id = ?`).bind(id).first() : null;
    if (!a) return Response.redirect(`${url.origin}/admin/alunos`, 303);
    const r = requisitosCertificado(a, await carregarHistorico(env, a.id));
    const falta = r.completo ? '' : `Módulo ainda não completo: ${r.exercicios}/${r.totalExercicios} exercícios e ${r.provas}/${r.totalProvas} provas com 70% ou mais. Emita só se a coordenação decidir.`;
    return html(paginaCertificado(a, r, { voltar: `/admin/alunos/historico?id=${a.id}`, aviso: falta }));
  }
  if (p === '/admin/alunos/privilegiado' && post) {
    const f = await req.formData();
    const nome = nomeBonito(String(f.get('nome') ?? '').slice(0, 120));
    const idade = Number(f.get('idade'));
    const responsavel = nomeBonito(String(f.get('responsavel') ?? '').slice(0, 120));
    const fone = String(f.get('whatsapp') ?? '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    const modulo = NOMES_MODULOS.includes(String(f.get('instrumento'))) ? String(f.get('instrumento')) : '';
    if (nome.split(' ').length < 2) return volta('/admin/alunos', 'Escreva o nome completo (nome e sobrenome).');
    if (!Number.isInteger(idade) || idade < 3 || idade > 120) return volta('/admin/alunos', 'Idade inválida.');
    if (!/^\d{10,11}$/.test(fone)) return volta('/admin/alunos', 'WhatsApp inválido: use DDD e número.');
    if (idade < 18 && !responsavel) return volta('/admin/alunos', 'Menor de 18 anos: escreva o nome do responsável.');
    if (!modulo) return volta('/admin/alunos', 'Escolha o instrumento.');
    if (!prod) return volta('/admin/alunos', 'Prévia: nenhum acesso foi criado.');
    const r = await env.DB.prepare(`INSERT INTO inscricoes (nome, idade, responsavel, whatsapp, whatsapp_de, igreja, instrumento1, tem_instrumento, experiencia, pagamento, obs, autorizo)
      VALUES (?, ?, ?, ?, 'aluno', 'Não informada', ?, 'Não', 'Nunca toquei', ?, 'Acesso privilegiado dado pela coordenação.', 'Sim') RETURNING id`).bind(nome, idade, idade < 18 ? responsavel : null, foneBR(fone), modulo, PRIVILEGIADO).first();
    await criarAcessos(env);
    const a = await env.DB.prepare('SELECT login FROM alunos WHERE inscricao_id = ?').bind(r.id).first();
    return volta('/admin/alunos', `Acesso privilegiado criado para ${nome}: login ${a?.login}, senha o WhatsApp (${fone}).`);
  }
  if (p === '/admin/alunos/gerar' && post) {
    if (!prod) return volta('/admin/alunos', 'Prévia: nenhum acesso foi criado.');
    const n = await criarAcessos(env);
    return volta('/admin/alunos', n ? `${n === 1 ? '1 acesso criado' : `${n} acessos criados`}.` : 'Todo mundo já tem acesso.');
  }
  if (p === '/admin/alunos/modulo' && post) {
    const form = await req.formData();
    const id = Number(form.get('id')), modulo = String(form.get('modulo'));
    if (!Number.isInteger(id) || id < 1 || !NOMES_MODULOS.includes(modulo)) return volta('/admin/alunos', 'Pedido inválido.');
    if (!prod) return volta('/admin/alunos', 'Prévia: nada foi salvo.');
    const row = await env.DB.prepare('UPDATE alunos SET modulo = ? WHERE id = ? RETURNING login').bind(modulo, id).first();
    return volta('/admin/alunos', row ? `${row.login} agora está no módulo de ${modulo}.` : 'Esse aluno não existe mais.');
  }
  // O professor só vê, chama e passa lição para os alunos marcados para ele.
  if (p === '/admin/alunos/professor' && post) {
    const form = await req.formData();
    const id = Number(form.get('id')), prof = form.get('professor') ? Number(form.get('professor')) : null;
    if (!Number.isInteger(id) || id < 1 || (prof !== null && !(Number.isInteger(prof) && prof > 0))) return volta('/admin/alunos', 'Pedido inválido.');
    if (!prod) return volta('/admin/alunos', 'Prévia: nada foi salvo.');
    const nomeProf = prof ? (await env.DB.prepare('SELECT nome FROM professores WHERE id = ? AND ativo = 1').bind(prof).first())?.nome : null;
    if (prof && !nomeProf) return volta('/admin/alunos', 'Esse professor não existe mais.');
    const row = await env.DB.prepare('UPDATE alunos SET professor_id = ? WHERE id = ? RETURNING login').bind(prof, id).first();
    return volta('/admin/alunos', !row ? 'Esse aluno não existe mais.' : prof ? `${row.login} agora é aluno de ${PRIMEIRO(nomeProf)}.` : `${row.login} agora fica só com a coordenação.`);
  }
  if (p === '/admin/alunos/senha' && post) {
    const id = Number((await req.formData()).get('id'));
    if (!Number.isInteger(id) || id < 1) return volta('/admin/alunos', 'Pedido inválido.');
    if (!prod) return volta('/admin/alunos', 'Prévia: nada foi salvo.');
    const row = await env.DB.prepare('UPDATE alunos SET senha_hash = NULL, senha_versao = senha_versao + 1, falhas = 0, bloqueado_ate = NULL WHERE id = ? RETURNING login').bind(id).first();
    return volta('/admin/alunos', row ? `A senha de ${row.login} voltou a ser o número do WhatsApp.` : 'Esse aluno não existe mais.');
  }

  if (p === '/admin/conteudo/liberar' && post) {
    const f = await req.formData();
    const modulo = NOMES_MODULOS.includes(String(f.get('modulo'))) ? String(f.get('modulo')) : NOMES_MODULOS[0];
    const prova = conteudoDo(modulo).provas.find((x) => x.id === String(f.get('prova')));
    const liga = String(f.get('liga')) === '1';
    const ir = `/admin/conteudo/provas?modulo=${encodeURIComponent(modulo)}`;
    if (!prova) return volta(ir, 'Prova não encontrada.');
    if (!prod) return volta(ir, 'Prévia: nada foi salvo.');
    await liberarProvas(env, [prova.id], liga);
    if (liga) await avisarTurma(env, req, modulo, null, { title: 'Prova liberada', body: `A ${prova.titulo} já está na aba Provas.`, url: '/aluno/provas' });
    return volta(ir, liga ? `${prova.titulo} liberada: os alunos de ${modulo} já veem na aba Provas.` : `${prova.titulo} recolhida: some da aba Provas dos alunos.`);
  }
  if (p.startsWith('/admin/conteudo') && !post) return rotaConteudo(env, url, { base: '/admin/conteudo', voltar: '/admin/alunos', modulos: NOMES_MODULOS, sugerir: '/admin/sugestoes/nova', podeLiberar: true });

  const hoje = hojeBR();
  if (p === '/admin/presenca' || p === '/admin/presenca/resto') return rotasPresenca(req, env, url, { base: '/admin' });
  // Muda o tipo do sábado: presencial (apaga a linha), online (com link) ou cancelada (apaga a chamada desse dia).
  if (p === '/admin/aulas/dia' && post) {
    const form = await req.formData();
    const data = String(form.get('data')), tipo = String(form.get('tipo'));
    const motivo = String(form.get('motivo') ?? '').trim().slice(0, 200);
    const link = String(form.get('link') ?? '').trim().slice(0, 300);
    const aqui = `/admin/presenca?data=${encodeURIComponent(data)}`;
    if (!ehSabadoDoCurso(data) || !TIPOS[tipo]) return volta('/admin/presenca', 'Pedido inválido.');
    if (tipo === 'online' && !link) return volta(aqui, 'Aula online precisa do link, para os alunos saberem onde entrar.');
    if (tipo === 'online' && link && !linkSeguro(link)) return volta(aqui, 'O link precisa começar com https://');
    if (!prod) return volta(aqui, 'Prévia: nada foi salvo.');
    if (tipo === 'presencial') {
      await env.DB.prepare('DELETE FROM dias_aula WHERE data = ?').bind(data).run();
    } else {
      await env.DB.prepare("INSERT INTO dias_aula (data, tipo, motivo, link) VALUES (?, ?, ?, ?) ON CONFLICT (data) DO UPDATE SET tipo = excluded.tipo, motivo = excluded.motivo, link = excluded.link, atualizado_em = datetime('now')")
        .bind(data, tipo, motivo || null, tipo === 'online' ? linkSeguro(link) || null : null).run();
      if (tipo === 'cancelada') await env.DB.prepare('DELETE FROM presencas WHERE data = ?').bind(data).run();
    }
    return volta(aqui, `${diaBR(data)}: aula ${TIPOS[tipo].toLowerCase()}.`);
  }
  return null; // não é rota daqui
}

// Chamada (/admin/presenca e /prof/presenca). O professor só vê e marca os alunos dos instrumentos dele (permitido).
export async function rotasPresenca(req, env, url, { base = '/admin', permitido = () => true, nav = null } = {}) {
  const p = url.pathname;
  const post = req.method === 'POST';
  if (post && req.headers.get('origin') !== url.origin) return new Response('Origem inválida.', { status: 403 });
  const prod = ehProducao(req.url);
  const volta = (caminho, msg) => Response.redirect(`${url.origin}${caminho}${caminho.includes('?') ? '&' : '?'}aviso=${encodeURIComponent(msg)}`, 303);
  const hoje = hojeBR();
  // Pode marcar presença: sábado do curso, que já aconteceu, e que não foi cancelado.
  const podeChamada = async (data) => {
    if (!ehSabadoDoCurso(data) || data > hoje) return 'Esse sábado ainda não chegou.';
    const d = await env.DB.prepare('SELECT tipo FROM dias_aula WHERE data = ?').bind(data).first();
    return d?.tipo === 'cancelada' ? 'Essa aula foi cancelada.' : '';
  };
  if (p === `${base}/presenca` && !post) {
    const pedida = url.searchParams.get('data') || '';
    const padrao = sabadoDe(hoje) < INICIO_AULAS ? INICIO_AULAS : sabadoDe(hoje) > FIM_AULAS ? FIM_AULAS : sabadoDe(hoje);
    const data = ehSabadoDoCurso(pedida) ? pedida : padrao;
    const alunos = (await env.DB.prepare(ALUNOS_SQL).all()).results.filter(permitido).filter(naTurma); // acesso privilegiado fica fora da chamada
    const { results: marcadas } = await env.DB.prepare('SELECT aluno_id, status FROM presencas WHERE data = ?').bind(data).all();
    const { results: diasRows } = await env.DB.prepare('SELECT data, tipo, motivo, link FROM dias_aula').all();
    const { results: feitas } = await env.DB.prepare('SELECT data, count(*) AS n FROM presencas GROUP BY data').all();
    return html(paginaPresenca(alunos, data, {
      hoje, url, base, mudar: base === '/admin', nav,
      dias: Object.fromEntries(diasRows.map((d) => [d.data, { tipo: d.tipo, motivo: d.motivo, link: d.link }])),
      chamadas: Object.fromEntries(feitas.map((f) => [f.data, f.n])),
      marcas: Object.fromEntries(marcadas.map((m) => [m.aluno_id, m.status])),
    }));
  }
  if (p === `${base}/presenca` && post) {
    const quer = (req.headers.get('accept') || '').includes('application/json');
    const form = await req.formData();
    const aluno = Number(form.get('aluno')), data = String(form.get('data')), status = String(form.get('status') ?? '');
    const responde = (obj, s = 200) => (quer ? json(obj, s) : volta(`${base}/presenca?data=${encodeURIComponent(data)}`, obj.aviso || obj.erro || 'Salvo.'));
    if (!Number.isInteger(aluno) || aluno < 1 || !['', ...MARCAS.map((m) => m[0])].includes(status)) return responde({ ok: false, erro: 'Pedido inválido.' }, 400);
    const bloqueio = await podeChamada(data);
    if (bloqueio) return responde({ ok: false, erro: bloqueio }, 400);
    const dono = await env.DB.prepare('SELECT modulo, professor_id FROM alunos WHERE id = ?').bind(aluno).first();
    if (!dono || !permitido(dono)) return responde({ ok: false, erro: 'Esse aluno não é da sua turma.' }, 403);
    if (!prod) return responde({ ok: true, status, aviso: 'Prévia: nada foi salvo.' });
    if (status) {
      await env.DB.prepare("INSERT INTO presencas (aluno_id, data, status) VALUES (?, ?, ?) ON CONFLICT (aluno_id, data) DO UPDATE SET status = excluded.status, marcado_em = datetime('now')").bind(aluno, data, status).run();
    } else {
      await env.DB.prepare('DELETE FROM presencas WHERE aluno_id = ? AND data = ?').bind(aluno, data).run();
    }
    return responde({ ok: true, status });
  }
  if (p === `${base}/presenca/resto` && post) {
    const data = String((await req.formData()).get('data'));
    const bloqueio = await podeChamada(data);
    if (bloqueio) return volta(`${base}/presenca?data=${encodeURIComponent(data)}`, bloqueio);
    if (!prod) return volta(`${base}/presenca?data=${data}`, 'Prévia: nada foi salvo.');
    const ids = (await env.DB.prepare('SELECT id, modulo, professor_id FROM alunos WHERE id NOT IN (SELECT aluno_id FROM presencas WHERE data = ?)').bind(data).all()).results.filter(permitido).map((x) => x.id);
    const r = ids.length ? await env.DB.prepare(`INSERT INTO presencas (aluno_id, data, status) SELECT id, ?, 'falta' FROM alunos WHERE id IN (${ids.map(() => '?').join(', ')})`).bind(data, ...ids).run() : { meta: { changes: 0 } };
    const n = r.meta?.changes ?? 0;
    return volta(`${base}/presenca?data=${data}`, n ? `${n === 1 ? '1 falta marcada' : `${n} faltas marcadas`}.` : 'Ninguém estava sem marcação.');
  }
  return null;
}

// Conteúdo em modo revisão: as páginas do aluno de cada módulo permitido, sem gravar nada e com as provas no gabarito.
// profId: na revisão do professor, a lista de liberação é a dele; a da coordenação aparece só como estado.
export async function rotaConteudo(env, url, { base, voltar, modulos, sugerir = '', minhas = '', podeLiberar = false, profId = null }) {
  const pedido = url.searchParams.get('modulo');
  const modulo = modulos.includes(pedido) ? pedido : modulos[0];
  const aluno = { id: 0, nome: 'Revisão', login: 'revisao', modulo, revisao: { base, voltar, modulos, sugerir, minhas } };
  const resto = url.pathname.slice(base.length).replace(/\/+$/, '');
  if (resto === '') {
    const { results: dias } = await env.DB.prepare('SELECT data, tipo, motivo, link FROM dias_aula WHERE data >= ?').bind(hojeBR()).all();
    return html(paginaAulas(aluno, new Set(), modoTreinoHTML([], null, new Date(), { ferramentas: link(aluno, '/aluno/ferramentas') }), {}, Object.fromEntries(dias.map((d) => [d.data, d]))));
  }
  if (resto === '/provas') return html(paginaProvas(aluno, [], aviso(url), profId ? { liberadas: await provasLiberadas(env, profId), daCoordenacao: await provasLiberadas(env), podeLiberar } : { liberadas: await provasLiberadas(env), podeLiberar }));
  if (resto === '/ferramentas') return html(paginaFerramentas(aluno));
  if (resto === '/jogos') return html(paginaJogos(aluno));
  const pr = resto.match(/^\/prova\/([a-z0-9-]+)$/);
  const prova = pr && conteudoDo(modulo).provas.find((x) => x.id === pr[1]);
  if (prova) return html(paginaProva(aluno, prova));
  return Response.redirect(`${url.origin}${base}?modulo=${encodeURIComponent(modulo)}`, 303);
}
