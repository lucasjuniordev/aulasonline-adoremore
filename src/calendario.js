// Calendário das aulas: todo sábado, das 16h às 17h, de 28/11/2026 até o fim de 2027.
// Cada sábado é presencial, a não ser que a coordenação marque "online" ou "cancelada" (tabela dias_aula).
import { esc } from './comum.js';

export const INICIO_AULAS = '2026-11-28';
export const FIM_AULAS = '2027-12-25'; // último sábado de 2027
export const HORARIO = '16h às 17h';
export const TIPOS = { presencial: 'Presencial', online: 'Online', cancelada: 'Cancelada' };

const addDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const diaSemana = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
// O sábado da semana (o próprio dia, se já for sábado; senão o último sábado antes dele).
export const sabadoDe = (iso) => addDias(iso, -((diaSemana(iso) + 1) % 7));
// O próximo sábado a partir de hoje (hoje, se for sábado).
export const proximoSabado = (iso) => addDias(iso, (6 - diaSemana(iso) + 7) % 7);

// Todos os sábados do curso, do primeiro ao último.
export function todosSabados() {
  const lista = [];
  for (let d = INICIO_AULAS; d <= FIM_AULAS; d = addDias(d, 7)) lista.push(d);
  return lista;
}
export const ehSabadoDoCurso = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= INICIO_AULAS && iso <= FIM_AULAS && diaSemana(iso) === 6;
// Aulas que já aconteceram (ou acontecem hoje), da mais recente para a mais antiga.
export function aulasAte(hoje) {
  const ate = sabadoDe(hoje);
  const lista = todosSabados().filter((d) => d <= ate).reverse();
  return lista.length ? lista : [INICIO_AULAS];
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const diaBR = (iso) => iso.split('-').reverse().join('/');
export const diaCurto = (iso) => diaBR(iso).slice(0, 5);
export const mesDe = (iso) => `${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
export const MesDe = (iso) => mesDe(iso).replace(/^./, (c) => c.toUpperCase());

// Dia → { tipo, motivo, link }. Sem linha no banco = presencial.
export const tipoDo = (dias, data) => dias[data] ?? { tipo: 'presencial' };

// A próxima aula que vai acontecer (pula as canceladas) e os avisos das próximas semanas.
export function proximaAula(hoje, dias = {}) {
  const futuras = todosSabados().filter((d) => d >= hoje);
  const proxima = futuras.find((d) => tipoDo(dias, d).tipo !== 'cancelada') ?? null;
  const avisos = futuras.slice(0, 8).filter((d) => dias[d]).map((d) => ({ data: d, ...dias[d] }));
  return { proxima, avisos };
}

// Mensagem para a coordenação avisar a turma (sem emoji: o WhatsApp estraga em alguns aparelhos).
export function mensagemAviso(data, dia) {
  const quando = `sábado, ${diaCurto(data)}`;
  if (dia.tipo === 'cancelada') return `Aviso das aulas de música: *não vai ter aula ${quando}*.${dia.motivo ? ` Motivo: ${dia.motivo}.` : ''} O conteúdo fica na área do aluno: https://aulasonline.adoremore.com.br/aluno`;
  if (dia.tipo === 'online') return `Aviso das aulas de música: a aula de ${quando}, das ${HORARIO}, vai ser *online*.${dia.link ? ` Link: ${dia.link}` : ' O link vai na área do aluno.'}${dia.motivo ? `\n${dia.motivo}` : ''}\nÁrea do aluno: https://aulasonline.adoremore.com.br/aluno`;
  return `Aviso das aulas de música: a aula de ${quando} é presencial, das ${HORARIO}, na Igreja Metodista em Ceilândia Norte.`;
}

// Link seguro para mostrar: só http(s).
export const linkSeguro = (s) => (/^https:\/\/[^\s"'<>]+$/i.test(String(s ?? '').trim()) ? String(s).trim() : '');
export const selo = (tipo) => `<span class="selo selo--${esc(tipo)}">${esc(TIPOS[tipo] || tipo)}</span>`;
