// Coisas usadas pelo site, pela área do aluno e pelo painel.
export const PROD_HOST = 'aulasonline.adoremore.com.br';
// Endereços antigos: as páginas redirecionam para o novo. /admin e /api continuam funcionando neles.
export const HOSTS_ANTIGOS = ['aulasdemusica.lucasjrdev.com', 'musica.lucasjrdev.com'];
export const PRODUCAO = [PROD_HOST, ...HOSTS_ANTIGOS];
// Prévias de PR usam o mesmo banco da produção: só a produção grava.
export const ehProducao = (url) => PRODUCAO.includes(new URL(url).hostname);

// Datas: o D1 grava em UTC ("2026-11-20 23:41:05"); o painel e o CSV mostram no horário de Brasília.
export const TZ = 'America/Sao_Paulo';
export const utc = (s) => new Date(String(s ?? '').replace(' ', 'T') + 'Z');
export const fmt = (opts) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, ...opts });
export const fmtDia = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' });
export const fmtHora = fmt({ hour: '2-digit', minute: '2-digit' });
export function dataBR(s) {
  const d = utc(s);
  return isNaN(d) ? '' : `${fmtDia.format(d)} ${fmtHora.format(d)}`;
}
export function quando(s, agora = new Date()) {
  const d = utc(s);
  if (isNaN(d)) return '';
  const min = Math.floor((agora - d) / 60000);
  const dia = (x) => fmtDia.format(x);
  const ontem = new Date(agora - 864e5);
  const hora = fmtHora.format(d);
  let rel;
  if (min < 1) rel = 'agora';
  else if (min < 60) rel = `há ${min} min`;
  else if (dia(d) === dia(agora)) rel = `hoje, ${hora}`;
  else if (dia(d) === dia(ontem)) rel = `ontem, ${hora}`;
  else rel = `${fmtDia.format(d).slice(0, 5)}, ${hora}`;
  return rel;
}

// Link do WhatsApp: tira tudo que não é número e põe o 55 do Brasil quando falta.
export function wa(numero, texto = '') {
  let d = String(numero ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length <= 11) d = '55' + d;
  return `https://wa.me/${d}${texto ? '?text=' + encodeURIComponent(texto) : ''}`;
}

// Mostra o número sempre como (61) 99999-0000; se não reconhecer, devolve como veio.
export function foneBR(numero) {
  const d = String(numero ?? '').replace(/\D/g, '').replace(/^0+/, '').replace(/^55(?=\d{10,11}$)/, '');
  if (d.length < 10 || d.length > 11) return String(numero ?? '');
  const m = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, m)}-${d.slice(m)}`;
}


export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const json = (obj, status = 200) => Response.json(obj, { status, headers: { 'cache-control': 'no-store' } });
export const PRIMEIRO = (n) => String(n ?? '').trim().split(/\s+/)[0] || '';

// Só os números do telefone, sem o 55 do Brasil: "(61) 99999-0000" vira "61999990000".
export const digitos = (numero) => String(numero ?? '').replace(/\D/g, '').replace(/^0+/, '').replace(/^55(?=\d{10,11}$)/, '');

// Dia de hoje em Brasília, como "2026-11-28".
export const hojeBR = (agora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);

// Com quem a mensagem fala. Adulto, ou menor com WhatsApp próprio: o aluno. Menor com o número do responsável: o responsável.
// Menor sem a informação (inscrição antiga): saudação neutra e o aluno citado pelo nome, que serve para os dois.
export function destinatario(l) {
  if (!l.responsavel || l.whatsapp_de === 'aluno') return { nome: PRIMEIRO(l.nome), aluno: true };
  if (l.whatsapp_de === 'responsavel') return { nome: PRIMEIRO(l.responsavel), aluno: false };
  return { nome: '', aluno: false };
}

// Situações especiais de pagamento (só a coordenação marca; o formulário público não aceita):
// - Isento: vem às aulas e ocupa vaga, mas não paga as parcelas.
// - Acesso privilegiado: não é da turma (fora da chamada e das vagas), só usa a área do aluno, sem pagar.
export const ISENTO = 'Isento';
export const PRIVILEGIADO = 'Acesso privilegiado';
export const naTurma = (a) => a.pagamento !== PRIVILEGIADO;
// Quem se cadastrou pelo site só entra com a assinatura em dia; os outros (acesso privilegiado, dados pela coordenação) entram sempre.
export const ASSINATURA = 'Assinatura';
export const liberado = (a) => a.pagamento !== ASSINATURA || (!!a.valido_ate && utc(a.valido_ate) > new Date());
// Nome com maiúsculas padronizadas: "DAVI DE JESUS" e "davi de jesus" viram "Davi de Jesus".
// Só mexe quando o nome está todo em maiúsculas ou tem alguma palavra toda em minúsculas (fora de, da, do…):
// quem escreveu com cuidado (ex.: "McCartney") fica como está.
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'di', 'du', 'del', 'van', 'von']);
export function nomeBonito(nome) {
  const s = String(nome ?? '').trim().replace(/\s+/g, ' ');
  const palavras = s.split(' ').filter((p) => !MINUSCULAS.has(p.toLowerCase()));
  if (s !== s.toUpperCase() && !palavras.some((p) => p === p.toLowerCase())) return s;
  return s.toLowerCase().split(' ').map((p, i) => (i && MINUSCULAS.has(p) ? p : p.replace(/(^|[-'])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()))).join(' ');
}
