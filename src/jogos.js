// Aba Jogos da área do aluno: o quiz da aula 1 (resposta na hora) e joguinhos com o material da aula 1.
// Os jogos rodam no navegador (public/aluno/jogos.js); daqui saem só as perguntas e a configuração de cada módulo.
// Nada é gravado no banco: o recorde fica no próprio aparelho do aluno.
import { MODULOS } from './conteudo.js';

const q = (p, opcoes, certa, explica) => ({ p, opcoes, certa, explica });

// Perguntas do que foi dado na aula 1, comuns a todos.
const NOTAS = [
  q('Quantas notas naturais existem?', ['5', '7', '8', '12'], 1, 'São 7: Dó, Ré, Mi, Fá, Sol, Lá, Si.'),
  q('Qual letra é a nota Lá?', ['L', 'C', 'A', 'G'], 2, 'Lá é A. Dica: comece no Lá e siga o alfabeto.'),
  q('Qual nota é o C?', ['Dó', 'Ré', 'Lá', 'Si'], 0, 'C é Dó. O alfabeto começa no Lá (A), e a escala de Dó fica C D E F G A B.'),
  q('Por que não existe a nota H?', ['Porque é muito aguda', 'Porque as notas só usam as letras de A a G', 'Porque o H é mudo', 'Existe, mas ninguém usa'], 1, 'As notas usam só as 7 primeiras letras do alfabeto. Depois do G, volta para o A.'),
  q('Qual é a ordem certa das letras, de Dó a Si?', ['A B C D E F G', 'C D E F G A B', 'C D E F G H I', 'D E F G A B C'], 1, 'Dó, Ré, Mi, Fá, Sol, Lá, Si = C, D, E, F, G, A, B.'),
];
const ACIDENTES = [
  q('O que o sustenido (#) faz?', ['Desce meio tom', 'Sobe meio tom', 'Sobe uma oitava', 'Deixa a nota mais forte'], 1, 'Sustenido sobe meio tom; o bemol (♭) desce.'),
  q('Dó# é a mesma nota que…', ['Ré♭', 'Si#', 'Dó♭', 'Ré#'], 0, 'Dó# fica entre Dó e Ré: subindo do Dó ou descendo do Ré, é a mesma nota.'),
  q('Entre quais notas NÃO existe sustenido?', ['Dó e Ré, Fá e Sol', 'Mi e Fá, Si e Dó', 'Sol e Lá, Lá e Si', 'Ré e Mi, Lá e Si'], 1, 'Mi e Fá, Si e Dó já estão a meio tom uma da outra.'),
];
const RMH = [
  q('O solo, aquilo que dá para cantarolar, é…', ['Ritmo', 'Melodia', 'Harmonia', 'Afinação'], 1, 'Melodia é o solo: a linha que se canta.'),
  q('A base, com os acordes que acompanham, é…', ['Ritmo', 'Melodia', 'Harmonia', 'Compasso'], 2, 'Harmonia é a base: várias notas juntas, os acordes.'),
  q('A batida que faz o pé marcar é…', ['Ritmo', 'Melodia', 'Harmonia', 'Timbre'], 0, 'Ritmo é a batida, o tempo da música.'),
];

const ESPECIFICAS = {
  'Violão': [
    q('Qual é a 1ª corda do violão?', ['A mais grossa', 'A mais fina', 'A do meio', 'A corda Lá'], 1, 'A 1ª é a mais fina (Mi agudo); a 6ª é a mais grossa.'),
    q('As cordas soltas, da 6ª para a 1ª, são…', ['E A D G B E', 'C D E F G A', 'G D A E', 'E B G D A E'], 0, 'Mi, Lá, Ré, Sol, Si, Mi: “Eu Amo Deus, Graças, Bendito Eterno”.'),
    q('Onde ficam as tarraxas?', ['No corpo', 'Na cabeça (mão)', 'Na boca', 'No cavalete'], 1, 'As tarraxas ficam na cabeça e servem para afinar.'),
    q('No braço, os ferrinhos que separam as casas são os…', ['Trastes', 'Rastilhos', 'Tampos', 'Cavaletes'], 0, 'Trastes; o espaço entre dois trastes é a casa.'),
    q('Na mão esquerda, o dedo 3 é o…', ['Indicador', 'Médio', 'Anelar', 'Mínimo'], 2, '1 indicador, 2 médio, 3 anelar, 4 mínimo.'),
    q('Na mão direita, a letra "p" é o…', ['Polegar', 'Primeiro dedo', 'Mínimo', 'Pulso'], 0, 'p polegar, i indicador, m médio, a anelar.'),
  ],
  'Guitarra': [
    q('A afinação da guitarra, da 6ª para a 1ª, é…', ['Igual à do violão: E A D G B E', 'G D A E', 'C D E F G A', 'Cada guitarra tem uma'], 0, 'Mesmas 6 cordas e mesma afinação do violão.'),
    q('O que os captadores fazem?', ['Prendem as cordas', 'Transformam a vibração em sinal elétrico', 'Afinam as cordas', 'Fazem o som oscilar'], 1, 'Os captadores são ímãs; o sinal vai pelo cabo até o amplificador.'),
    q('Para que serve a chave seletora?', ['Ligar o amplificador', 'Escolher quais captadores ficam ligados', 'Trocar de corda', 'Afinar'], 1, 'Ela escolhe os captadores, e o som muda.'),
    q('Como se segura a palheta?', ['Entre o polegar e o indicador', 'Com a mão fechada', 'Entre o médio e o anelar', 'Com o mínimo'], 0, 'A palheta fica entre o polegar (p) e o indicador (i).'),
    q('Antes de ligar o cabo, o volume do amplificador deve estar…', ['No máximo', 'Baixo', 'No meio', 'Tanto faz'], 1, 'Volume baixo protege o alto-falante e os ouvidos.'),
  ],
  'Baixo': [
    q('As cordas do baixo, da 1ª (fina) à 4ª (grossa), são…', ['E A D G', 'G D A E', 'E A D G B E', 'C G D A'], 1, 'Sol, Ré, Lá, Mi.'),
    q('Comparado ao violão, o baixo soa…', ['Uma oitava abaixo', 'Uma oitava acima', 'Igual', 'Meio tom acima'], 0, 'São as 4 cordas graves do violão, uma oitava abaixo.'),
    q('Na corda Mi, a casa 3 é…', ['Fá', 'Fá#', 'Sol', 'Lá'], 2, 'Mi (solta), Fá (1), Fá# (2), Sol (3).'),
    q('Na mão direita, quais dedos se alternam?', ['Polegar e mínimo', 'Indicador e médio', 'Médio e anelar', 'Só o polegar'], 1, 'i e m se alternam; o polegar apoia no captador.'),
    q('O baixo liga…', ['A voz ao teclado', 'A bateria aos acordes', 'O amplificador à guitarra', 'O solo à letra'], 1, 'Ele toca as notas graves que seguram a música, junto com o bumbo.'),
  ],
  'Teclado': [
    q('Onde fica o Dó?', ['À esquerda do grupo de 2 teclas pretas', 'À direita do grupo de 3 pretas', 'É uma tecla preta', 'No meio do grupo de 3'], 0, 'A tecla branca logo antes das 2 pretas é sempre um Dó.'),
    q('As teclas pretas são…', ['Notas mais fortes', 'Os sustenidos e bemóis', 'Só enfeite', 'Notas mais graves'], 1, 'Cada preta é meio tom entre duas brancas.'),
    q('No teclado, o polegar é o dedo…', ['1', '2', '4', '5'], 0, 'Nas duas mãos: 1 polegar, 5 mínimo.'),
    q('O pedal de sustain…', ['Muda o timbre', 'Segura as notas soando', 'Aumenta o volume', 'Liga o teclado'], 1, 'Com o pedal apertado, as notas continuam soando.'),
    q('Entre Mi e Fá existe tecla preta?', ['Sim', 'Não', 'Só em teclado grande', 'Às vezes'], 1, 'Mi e Fá, Si e Dó não têm tecla preta no meio.'),
  ],
  'Bateria': [
    q('O bumbo é tocado com…', ['A mão direita', 'O pé direito', 'O pé esquerdo', 'As duas mãos'], 1, 'Pelo pedal, com o pé direito; marca o pulso.'),
    q('A caixa marca os tempos…', ['1 e 3', '2 e 4', 'Só o 1', 'Todos'], 1, 'Caixa no 2 e no 4.'),
    q('No destro, a mão direita toca…', ['A caixa', 'O chimbal', 'O bumbo', 'O surdo'], 1, 'Mão direita no chimbal (ou condução), cruzando para a esquerda.'),
    q('O pé esquerdo cuida do…', ['Bumbo', 'Pedal do chimbal', 'Surdo', 'Banquinho'], 1, 'Ele fecha ou abre os pratos do chimbal.'),
    q('A baqueta fica entre…', ['O polegar e o indicador', 'O médio e o anelar', 'A mão fechada', 'O indicador e o mínimo'], 0, 'Polegar e indicador são o ponto de apoio; os outros dedos só abraçam.'),
    q('O prato de ataque serve para…', ['Marcar o pulso', 'Acentos e finais de frase', 'Afinar a bateria', 'Viradas graves'], 1, 'O ataque marca os acentos e os finais.'),
  ],
};

// Frases para o jogo "Ritmo, melodia ou harmonia?".
export const FRASES_RMH = [
  ['A voz cantando a música', 'melodia'], ['O solo da guitarra', 'melodia'], ['Você cantarolando uma música', 'melodia'], ['O assobio de uma música', 'melodia'],
  ['Os acordes do violão acompanhando', 'harmonia'], ['O teclado fazendo a base com acordes', 'harmonia'], ['Várias notas tocadas juntas', 'harmonia'],
  ['O bumbo e a caixa da bateria', 'ritmo'], ['As palmas da igreja (ou de um show) no tempo', 'ritmo'], ['O pé marcando a batida', 'ritmo'], ['O clique do metrônomo', 'ritmo'],
];

export const PECAS = [
  ['Bumbo', 'O tambor grande da frente, tocado com o pedal: som grave que marca o pulso.'],
  ['Caixa', 'O tambor de som seco, entre os joelhos, que marca os tempos 2 e 4.'],
  ['Chimbal', 'Dois pratos pequenos que abrem e fecham com o pedal do pé esquerdo.'],
  ['Tons e surdo', 'Tambores médios e graves, usados nas viradas.'],
  ['Prato de ataque', 'O prato dos acentos e dos finais de frase.'],
  ['Prato de condução', 'O prato que marca o ritmo, como o chimbal.'],
];

// Quiz da aula 1 do módulo: o específico do instrumento e o comum (notas, # e ♭, ritmo × melodia × harmonia).
export function quizAula1(modulo) {
  const base = modulo === 'Bateria' ? [NOTAS[0], NOTAS[1], NOTAS[3]] : [...NOTAS, ...ACIDENTES];
  return [...(ESPECIFICAS[modulo] || []), ...base, ...RMH];
}

// Lista de jogos do módulo, com o que cada um precisa no navegador.
export function jogosDo(modulo) {
  const m = MODULOS[modulo];
  const lista = [
    { id: 'quiz', tipo: 'quiz', titulo: 'Quiz da aula 1', desc: 'Perguntas do que vimos no sábado, com a resposta na hora.', perguntas: quizAula1(modulo) },
    { id: 'letras', tipo: 'letras', titulo: 'Nome ou letra?', desc: 'Sol é qual letra? E o C, é qual nota? 10 rodadas.' },
    { id: 'ordem', tipo: 'ordem', titulo: 'Notas em ordem', desc: 'Toque as 7 notas na ordem, de Dó a Si, o mais rápido que puder.' },
    { id: 'rmh', tipo: 'rmh', titulo: 'Ritmo, melodia ou harmonia?', desc: 'Leia a frase e diga o que ela é.', frases: FRASES_RMH },
  ];
  if (modulo !== 'Bateria') lista.splice(2, 0, { id: 'acidentes', tipo: 'acidentes', titulo: 'Mesma nota, outro nome', desc: 'Dó# também se chama…? Treine os sustenidos e bemóis.' });
  if (m.cordas) {
    lista.push({ id: 'cordas', tipo: 'cordas', titulo: 'Qual é a corda?', desc: 'Veja a corda marcada e diga a nota solta dela.', cordas: m.cordas });
    lista.push({ id: 'casas', tipo: 'casas', titulo: 'Nota na casa', desc: 'Corda Mi, casa 3: que nota é? Cada casa sobe meio tom.', cordas: m.cordas });
  }
  if (modulo === 'Teclado') lista.push({ id: 'tecla', tipo: 'tecla', titulo: 'Ache a tecla', desc: 'Aparece uma nota: toque a tecla certa no teclado.' });
  if (modulo === 'Bateria') lista.push({ id: 'pecas', tipo: 'pecas', titulo: 'Qual é a peça?', desc: 'Leia a descrição e diga qual peça da bateria é.', pecas: PECAS });
  return lista;
}

// ---------- Trilha (estilo Duolingo): fases da aula 1, cada uma com uma mistura de perguntas ----------
// fontes: geradores do navegador (letras, acidentes, rmh, cordas, casas, pecas, tecla) e listas fixas (perguntas).
// roteiro: quando a fase tem roteiro, ela tem exatamente essas perguntas geradas (mais as fixas), na ordem
// sorteada no fim. É assim que a fase garante que todas as notas, letras, cordas ou partes aparecem.
export const XP_ACERTO = 10;
export const XP_PERFEITA = 5;
export const PERGUNTAS_POR_FASE = 8;

// Partes do instrumento, como estão no resumo da aula 1 (src/encontros.js):
// [id, nome, para que serve, "toque ...", dá para tocar no desenho?, resumo curto para o "ligue os pares"].
// Os ids batem com os desenhos em public/aluno/jogos.js (desenhoInstrumento).
const parte = (id, nome, funcao, toque, curta, tocavel = true) => [id, nome, funcao, toque, tocavel, curta];
const P_CABECA = parte('cabeca', 'Cabeça (mão)', 'A ponta do braço, onde ficam as tarraxas.', 'na cabeça', 'Onde ficam as tarraxas');
const P_TARRAXAS = parte('tarraxas', 'Tarraxas', 'Esticam as cordas: é com elas que se afina.', 'nas tarraxas', 'Afinam as cordas');
const P_BRACO = parte('braco', 'Braço', 'A parte comprida onde a mão aperta as cordas nas casas.', 'no braço', 'Onde se apertam as cordas');
const P_PESTANA = parte('pestana', 'Pestana', 'A pecinha no começo do braço, onde as cordas passam antes da cabeça.', 'na pestana', 'Começo do braço', false);
const P_TRASTES = parte('trastes', 'Trastes', 'Os ferrinhos do braço. O espaço entre dois trastes é a casa.', 'nos trastes', 'Separam as casas', false);
const P_CAPTADORES = parte('captadores', 'Captadores', 'Transformam a vibração das cordas em sinal elétrico.', 'nos captadores', 'Vibração vira sinal');
const P_BOTOES = parte('botoes', 'Botões de volume e tom', 'Controlam o volume e o tom do som.', 'nos botões de volume e tom', 'Volume e tom');
const P_PONTE = parte('ponte', 'Ponte', 'Prende as cordas no corpo.', 'na ponte', 'Prende as cordas');
export const PARTES = {
  'Violão': { desenho: 'violao', titulo: 'Partes do violão', partes: [P_CABECA, P_TARRAXAS, P_BRACO, P_PESTANA, P_TRASTES,
    parte('corpo', 'Corpo', 'É oco: aumenta o som que vem das cordas.', 'no corpo', 'Oco, aumenta o som'),
    parte('boca', 'Boca', 'O buraco do corpo, por onde o som sai.', 'na boca', 'Por onde o som sai'),
    parte('rastilho', 'Rastilho', 'A tirinha em cima do cavalete onde as cordas se apoiam.', 'no rastilho', 'Apoio das cordas no cavalete', false),
    parte('cavalete', 'Cavalete', 'Prende as cordas no corpo.', 'no cavalete', 'Prende as cordas')] },
  'Guitarra': { desenho: 'guitarra', titulo: 'Partes da guitarra', partes: [P_CABECA, P_TARRAXAS, P_BRACO, P_PESTANA, P_TRASTES,
    parte('corpo', 'Corpo', 'A madeira onde ficam os captadores, os controles e a ponte.', 'no corpo', 'Segura captadores e ponte'),
    P_CAPTADORES,
    parte('escudo', 'Escudo', 'A placa que cobre a eletrônica.', 'no escudo', 'Cobre a eletrônica'),
    parte('chave', 'Chave seletora', 'Escolhe quais captadores ficam ligados.', 'na chave seletora', 'Escolhe os captadores'),
    P_BOTOES, P_PONTE,
    parte('tremolo', 'Trêmolo (vibrato)', 'A alavanca que faz o som oscilar.', 'no trêmolo', 'Faz o som oscilar'),
    parte('saida', 'Entrada do cabo', 'Onde se liga o cabo que leva o sinal ao amplificador.', 'na entrada do cabo', 'Cabo para o amplificador')] },
  'Baixo': { desenho: 'baixo', titulo: 'Partes do baixo', partes: [P_CABECA, P_TARRAXAS, P_BRACO, P_TRASTES,
    parte('corpo', 'Corpo', 'A madeira onde ficam os captadores, os botões e a ponte.', 'no corpo', 'Segura captadores e ponte'),
    P_CAPTADORES, P_BOTOES, P_PONTE,
    parte('saida', 'Saída do cabo', 'Onde se liga o cabo que vai para o amplificador.', 'na saída do cabo', 'Cabo para o amplificador')] },
  'Teclado': { desenho: 'teclado', titulo: 'Partes do teclado', partes: [
    parte('brancas', 'Teclas brancas', 'As notas naturais: Dó, Ré, Mi, Fá, Sol, Lá, Si.', 'nas teclas brancas', 'Notas naturais'),
    parte('pretas', 'Teclas pretas', 'Os sustenidos e bemóis, em grupos de 2 e de 3.', 'nas teclas pretas', 'Os # e ♭'),
    parte('rodas', 'Rodas de pitch e modulação', 'Sobem ou descem a altura do som e põem efeito.', 'nas rodas de pitch e modulação', 'Altura e efeito'),
    parte('display', 'Display e timbre', 'Trocam o som: piano, órgão, cordas…', 'no display', 'Troca o som'),
    parte('volume', 'Volume', 'Controla a força do som.', 'no volume', 'A força do som'),
    parte('pedal', 'Pedal de sustain', 'Segura as notas soando (é vendido à parte).', 'no pedal de sustain', 'Segura as notas')] },
  'Bateria': { desenho: 'bateria', titulo: 'As peças', partes: [
    parte('bumbo', 'Bumbo', 'Tocado com o pedal, pelo pé direito. Grave: marca o pulso.', 'no bumbo', 'Grave, marca o pulso'),
    parte('caixa', 'Caixa', 'Tocada com a baqueta. Som seco: marca os tempos 2 e 4.', 'na caixa', 'Seca, tempos 2 e 4'),
    parte('chimbal', 'Chimbal', 'Dois pratos com pedal, tocados com a baqueta: marcam a divisão dos tempos.', 'no chimbal', 'Divisão dos tempos'),
    parte('tons', 'Tons e surdo', 'Tambores médios e graves, usados nas viradas.', 'nos tons e no surdo', 'Viradas'),
    parte('ataque', 'Prato de ataque', 'Marca os acentos e os finais.', 'no prato de ataque', 'Acentos e finais'),
    parte('conducao', 'Prato de condução', 'Marca o ritmo, como o chimbal.', 'no prato de condução', 'Ritmo, como o chimbal')] },
};

// Perguntas fixas da trilha, tiradas do resumo da aula 1 (src/encontros.js).
const F = {
  oitava: q('Depois do Si, o Dó volta mais agudo. Essa volta se chama…', ['Oitava', 'Escala', 'Compasso', 'Meio tom'], 0, 'É a oitava: a mesma nota, mais aguda.'),
  meioTom: q('A menor distância entre duas notas é…', ['O meio tom', 'O tom', 'A oitava', 'O compasso'], 0, 'O meio tom. O # sobe meio tom e o ♭ desce meio tom.'),
  parabens: q('No “Parabéns pra você”, as palmas são…', ['Ritmo', 'Melodia', 'Harmonia', 'Afinação'], 0, 'As palmas são o ritmo, o que todo mundo canta é a melodia e o violão acompanhando é a harmonia.'),
  parabensCanto: q('No “Parabéns pra você”, o que todo mundo canta é…', ['Melodia', 'Ritmo', 'Harmonia', 'Compasso'], 0, 'O que se canta é a melodia; as palmas são o ritmo e o violão acompanhando é a harmonia.'),
  riff: q('O riff (aquela frase que gruda na cabeça) é…', ['Melodia, porque dá para cantarolar', 'Harmonia, porque é guitarra', 'Ritmo', 'Nenhum dos três'], 0, 'O riff e o solo são melodia: dá para cantarolar.'),
  polegarAtras: q('Na mão esquerda, onde fica o polegar?', ['Atrás do braço', 'Em cima das cordas', 'Na boca', 'Solto no ar'], 0, 'A esquerda aperta as cordas com os dedos 1 a 4, e o polegar fica atrás do braço.'),
  canhoto: q('E quem é canhoto?', ['Inverte as mãos', 'Não pode tocar', 'Usa só a mão direita', 'Toca de cabeça para baixo, sem trocar nada'], 0, 'Canhoto inverte as mãos (e as cordas).'),
  casaMi: q('Na corda Mi, a casa 1 é…', ['Fá', 'Fá#', 'Mi#', 'Sol'], 0, 'Cada casa sobe meio tom: Mi solta, Fá (1), Fá# (2), Sol (3). Entre Mi e Fá não há nota no meio.'),
  guitarraDedos: q('Tocando guitarra com os dedos (sem palheta), a mão direita usa…', ['i, m e a', 'Só o polegar', '1, 2, 3 e 4', 'A palma da mão'], 0, 'Com os dedos: indicador (i), médio (m) e anelar (a).'),
  polegarCaptador: q('No baixo, onde o polegar direito apoia?', ['No captador', 'Na cabeça', 'Nas tarraxas', 'No chão'], 0, 'O polegar apoia no captador, e o indicador e o médio se alternam.'),
  baixoPalheta: q('Também dá para tocar baixo com…', ['Palheta', 'Baqueta', 'Arco de violino', 'Pedal'], 0, 'Dá para usar palheta, mas o comum é i e m alternados.'),
  faGrupo: q('O Fá é a branca logo à esquerda do grupo de…', ['3 pretas', '2 pretas', '1 preta', '4 pretas'], 0, 'O Dó fica antes do grupo de 2 pretas, e o Fá, antes do grupo de 3.'),
  maoEsqTeclado: q('No teclado, a mão esquerda normalmente faz…', ['Os graves (o baixo)', 'O solo', 'Só as teclas pretas', 'O volume'], 0, 'A esquerda faz os graves; a direita, a harmonia (os acordes).'),
  maoDirTeclado: q('No teclado, a mão direita normalmente faz…', ['A harmonia (os acordes)', 'Só os graves', 'O pedal', 'Nada'], 0, 'A direita faz a harmonia; as duas mãos também podem fazer acordes e melodia, depende da música.'),
  vistaEsq: q('Vista de cima, a mão esquerda fica com os dedos…', ['5-4-3-2-1', '1-2-3-4-5', '1-3-5', '2-4-6-8-10'], 0, 'A esquerda: 5-4-3-2-1 (o polegar no meio). A direita: 1-2-3-4-5.'),
  polegaresMeio: q('Com as duas mãos no teclado, os dois polegares ficam…', ['No meio', 'Nas pontas', 'Embaixo do teclado', 'No pedal'], 0, 'Os polegares (dedo 1) ficam no meio, um de frente para o outro.'),
  quique: q('Quem faz o som da baqueta?', ['O quique', 'A força do braço', 'O grito', 'O pedal'], 0, 'Deixe a baqueta quicar: quem faz o som é o quique, não a força.'),
  canhotoBateria: q('E o baterista canhoto?', ['Inverte os lados', 'Não pode tocar', 'Toca só com os pés', 'Toca de olhos fechados'], 0, 'Canhoto inverte os lados da bateria.'),
  semNotas: q('A bateria tem notas como o teclado?', ['Não: ela marca o ritmo', 'Sim, 7 notas', 'Sim, só sustenidos', 'Só o bumbo tem'], 0, 'A bateria não tem notas nem cordas. Mas a banda tem: Dó, Ré, Mi, Fá, Sol, Lá, Si.'),
  vassourinha: q('Para um som mais suave, troque as baquetas por…', ['Vassourinhas', 'Peles', 'Suportes', 'O banquinho'], 0, 'As vassourinhas dão um som mais suave que as baquetas.'),
  peles: q('O que vibra nos tambores?', ['As peles', 'Os suportes', 'O banquinho', 'Os pratos'], 0, 'As peles cobrem os tambores e vibram.'),
  suportes: q('O que segura os tambores e os pratos?', ['Os suportes', 'As peles', 'As vassourinhas', 'As baquetas'], 0, 'Os suportes seguram tambores e pratos.'),
  maosPes: q('O baterista toca com…', ['As duas mãos e os dois pés', 'Só as mãos', 'Só a mão direita', 'Só os pés'], 0, 'Usa as duas mãos e os dois pés ao mesmo tempo.'),
};
// Perguntas fixas da aula 2 (05/12): escala cromática, tom e meio tom, # e b na cifra, tríade, m, 7 e 9.
const F2 = {
  doze: q('Quantos sons tem a escala cromática?', ['12', '7', '8', '10'], 0, 'São 12 sons, de meio em meio tom: C C# D D# E F F# G G# A A# B, e o C volta.'),
  sobeSust: q('Subindo na escala cromática, a gente escreve…', ['Com # (sustenido)', 'Com b (bemol)', 'Só as letras', 'Com números'], 0, 'Subindo usamos o #: C, C#, D… Descendo usamos o b: C, B, Bb, A…'),
  tom: q('1 tom tem quantos meios tons?', ['2', '1', '3', '4'], 0, '1 tom = 2 meios tons. De C para D é 1 tom: passa pelo C#.'),
  eF: q('De E para F é…', ['Meio tom', '1 tom', '2 tons', 'Não existe'], 0, 'Entre E e F não tem nota no meio: é só meio tom. O mesmo entre B e C.'),
  sinalMeio: q('No caderno, o sinal ◡ liga notas a…', ['Meio tom', '1 tom', 'Mais de 1 tom', 'Uma oitava'], 0, '◡ é meio tom (as vizinhas). V é 1 tom. Λ é mais de 1 tom.'),
  sinalV: q('No caderno, o sinal V liga notas a…', ['1 tom', 'Meio tom', 'Mais de 1 tom', 'Uma oitava'], 0, 'V é 1 tom: pula uma nota da cromática. ◡ é meio tom e Λ, mais de 1 tom.'),
  bemolCifra: q('Na cifra, o bemol aparece como…', ['Um b minúsculo: Bb', 'Um B maiúsculo: BB', 'Um # depois da letra', 'Um número: B7'], 0, 'O bemol vira um b minúsculo depois da letra: Bb = Si bemol, Eb = Mi bemol.'),
  bOuB: q('Na cifra Bb, o que é cada letra?', ['B é Si, b é bemol', 'B é bemol, b é Si', 'As duas são Si', 'As duas são bemol'], 0, 'O B maiúsculo é a nota Si; o b minúsculo é o bemol. Bb = Si bemol.'),
  letraMaior: q('G sozinho, sem nada depois, é…', ['Sol maior', 'Sol menor', 'Sol com sétima', 'Sol bemol'], 0, 'A letra sozinha já é maior. O m minúsculo (Gm) é que faz menor.'),
  triade: q('A tríade é formada pelas notas…', ['1, 3 e 5', '1, 2 e 3', '1, 4 e 5', '2, 4 e 6'], 0, 'Conte a partir da letra e pegue uma sim, outra não: 1, 3 e 5. C = Dó, Mi, Sol.'),
  umaNunca: q('Qual nota da tríade nunca muda?', ['A 1 (tônica)', 'A 3', 'A 5', 'Todas mudam'], 0, 'A 1 dá o nome ao acorde e nunca muda. O m mexe na 3.'),
  mMexe: q('O m (menor) mexe em qual nota da tríade?', ['Na 3: desce meio tom', 'Na 1: desce meio tom', 'Na 5: sobe meio tom', 'Em nenhuma'], 0, 'O m desce a 3 meio tom: A = Lá, Dó#, Mi; Am = Lá, Dó, Mi.'),
  seteNove: q('O 7 e o 9 da cifra…', ['Somam uma nota em cima da tríade', 'Trocam a tônica', 'Tiram a 3', 'Mudam a letra do acorde'], 0, 'Eles não mexem na tríade: só põem uma nota a mais em cima.'),
  seteMenor: q('Em Dó, qual nota o 7 da cifra (C7) soma?', ['Lá#', 'Si', 'Lá', 'Ré'], 0, 'Conte até 7: Dó, Ré, Mi, Fá, Sol, Lá, Si. Depois volte meio tom: Lá#. (Lá# e Si♭ são o mesmo som.)'),
  seteConta: q('Para achar a nota do 7, você…', ['Conta até a 7ª nota e volta meio tom', 'Conta até a 7ª nota e para', 'Sobe 7 casas', 'Desce 7 teclas'], 0, 'Conte a partir da letra até a 7ª nota e volte meio tom. Em Lá: a 7ª é Sol#, então o A7 soma o Sol.'),
  nove: q('Em Dó, qual nota o 9 (C9) soma?', ['Ré', 'Mi', 'Si', 'Fá'], 0, 'Conte: Dó 1, Ré 2… Dó 8, Ré 9. O 9 é o Ré, uma oitava acima.'),
  baixoLetra: q('No Am7, o baixo toca…', ['Lá', 'Sol', 'Dó', 'Mi'], 0, 'O baixo toca a letra. O m e o 7 são para quem faz o acorde.'),
  baixoSust: q('E no F#m, o baixo toca…', ['Fá#', 'Fá', 'Lá', 'Dó#'], 0, 'O # e o b mudam a nota do baixo: F#m → Fá#.'),
  guitarra5: q('O 5 do G5 é…', ['A quinta: G5 tem só a 1 e a 5', 'O dedo 5', 'A casa 5', 'O 5º acorde da música'], 0, 'O power chord tem a 1 e a 5, sem a 3: por isso não é nem maior nem menor.'),
  teclado43: q('No teclado, o acorde maior se conta…', ['4 + 3 teclas', '3 + 4 teclas', '2 + 2 teclas', '5 + 2 teclas'], 0, 'Maior = 4 + 3 (Dó → Mi → Sol). Menor = 3 + 4. Conte as pretas também.'),
  casaSust: q('No braço, uma casa para a frente é…', ['#: sobe meio tom', 'b: desce meio tom', '1 tom', 'Uma oitava'], 0, 'Cada casa é meio tom: para a frente é #, para trás é b.'),
};

// Perguntas fixas da aula 3 (12/12): as aulas 1 e 2 juntas, mais difíceis.
const F3 = {
  m: q('Em F#m7, o que o m muda?', ['Só a 3, que vira Lá', 'A 1, que vira Fá', 'O 7, que vira Ré#', 'A 5, que vira Dó'], 0, 'F# = Fá#, Lá#, Dó#. O m desce só a 3: Lá# vira Lá. O 7 soma o Mi.'),
  bb7: q('Bb7 e B7 são…', ['Diferentes: um é Si bemol, o outro é Si', 'O mesmo acorde', 'Um maior e um menor', 'Iguais, em oitavas diferentes'], 0, 'O b minúsculo é bemol: a tônica do Bb7 está meio tom abaixo da do B7.'),
  cinco: q('Da 1 até a 5, quantos meios tons tem no maior e no menor?', ['7 nos dois', '7 no maior, 6 no menor', '5 nos dois', '4 no maior, 3 no menor'], 0, 'Maior é 4 + 3 e menor é 3 + 4: dá 7 nos dois. Por isso o m não mexe na 5.'),
  atalho7: q('Qual é o atalho para achar o 7 da cifra?', ['Descer 1 tom a partir da 1', 'Descer meio tom a partir da 1', 'Subir 1 tom a partir da 1', 'Descer 2 tons a partir da 1'], 0, 'Contar até a 7ª e voltar meio tom dá a mesma nota que descer 1 tom da 1: em Lá, o Sol.'),
  atalho9: q('E o atalho para achar o 9?', ['Subir 1 tom a partir da 1', 'Descer 1 tom a partir da 1', 'Subir meio tom a partir da 1', 'Andar 9 casas a partir da 1'], 0, 'O 9 é o 2 lá em cima: em Mi, o Fá#.'),
  dentro: q('Que acorde está inteiro dentro do Am7?', ['C', 'G', 'F', 'Em'], 0, 'Am7 = Lá, Dó, Mi, Sol. Tirando o Lá, sobra Dó, Mi, Sol: o C.'),
  sobeM: q('Subindo a música 1 tom, o que acontece com o m e o 7?', ['Continuam iguais: só a letra anda', 'O m some', 'O 7 vira 9', 'Sobem 1 número'], 0, 'Em7 sobe 1 tom e vira F#m7: só a letra muda.'),
  eF: q('Por que o Em, subindo 1 tom, vira F#m e não Fm?', ['De Mi para Fá é só meio tom', 'O m vira #', 'Fm não existe', 'O Mi já é sustenido'], 0, 'Mi e Fá são vizinhas: 1 tom acima do Mi passa pelo Fá e chega no Fá#.'),
  dedilha: q('O violão toca as notas do C uma de cada vez, para acompanhar a voz. Isso é…', ['Harmonia', 'Melodia', 'Ritmo', 'Afinação'], 0, 'São as notas do acorde, fazendo a base: é harmonia, mesmo tocadas uma a uma.'),
  soPalmas: q('A banda parou: ficaram só a voz e as palmas. O que sumiu?', ['A harmonia', 'A melodia', 'O ritmo', 'Nada'], 0, 'A voz é a melodia e as palmas são o ritmo. Sem os acordes, falta a harmonia.'),
  vozTres: q('A banda toca Am7 e a voz canta um Dó. A voz está cantando…', ['A 3 do acorde', 'A 1 do acorde', 'A 5 do acorde', 'Uma nota de fora do acorde'], 0, 'Am7 = Lá (1), Dó (3), Mi (5), Sol (7).'),
  choque: q('O acorde é A7 e a voz canta Dó. Por que soa estranho?', ['No A7 a 3 é Dó#, a meio tom do Dó', 'A voz não pode cantar Dó', 'O A7 não tem 3', 'O 7 do A7 é o Dó'], 0, 'A7 = Lá, Dó#, Mi, Sol. O Dó briga com o Dó#: ele é a 3 do Am.'),
  baixoBanda: q('A cifra é C#m7. O baixo, na base, toca…', ['Dó#', 'Dó', 'Mi', 'Si'], 0, 'O baixo toca a letra com o sinal: Dó#. O m e o 7 ficam com quem faz o acorde.'),
};

// O beat que a bateria aprendeu na aula 3: chimbal em 1 e 2 e 3 e 4 e, bumbo no 1 e no 3, caixa no 2 e no 4, em 60 BPM.
const BEAT = [
  q('No beat da aula 3, o chimbal toca…', ['Em todas: 1 e 2 e 3 e 4 e', 'Só no 1, 2, 3 e 4', 'Só no 2 e no 4', 'Só no 1 e no 3'], 0, 'O chimbal, com a mão direita, toca as 8 batidas: 1 e 2 e 3 e 4 e.'),
  q('No beat, o bumbo toca no…', ['1 e no 3', '2 e no 4', 'Em todas', 'Só no 1'], 0, 'Bumbo com o pé direito no 1 e no 3; caixa no 2 e no 4.'),
  q('No beat, a caixa toca no…', ['2 e no 4', '1 e no 3', 'Em todas', 'Só no 4'], 0, 'Caixa com a mão esquerda no 2 e no 4; bumbo no 1 e no 3.'),
  q('Quantas batidas de chimbal tem em 1 compasso do beat?', ['8', '4', '2', '16'], 0, '1 e 2 e 3 e 4 e: são 8.'),
  q('No "e" (entre os tempos), quem toca?', ['Só o chimbal', 'Chimbal e bumbo', 'Chimbal e caixa', 'Ninguém'], 0, 'No "e" só o chimbal toca. Bumbo e caixa ficam nos números.'),
  q('No tempo 3, tocam juntos…', ['Chimbal e bumbo', 'Chimbal e caixa', 'Bumbo e caixa', 'Só a caixa'], 0, 'No 1 e no 3: chimbal + bumbo. No 2 e no 4: chimbal + caixa.'),
  q('No tempo 4, tocam juntos…', ['Chimbal e caixa', 'Chimbal e bumbo', 'Bumbo e caixa', 'Só o chimbal'], 0, 'No 2 e no 4: chimbal + caixa. Bumbo e caixa nunca tocam juntos neste beat.'),
  q('Em 60 BPM, o clique do metrônomo vem…', ['1 vez por segundo', '2 vezes por segundo', '60 vezes por segundo', '1 vez por minuto'], 0, 'BPM é batidas por minuto: 60 por minuto é 1 por segundo. O chimbal toca 2 vezes em cada clique.'),
];

// A frase do resumo sobre o papel de cada instrumento no ritmo, na melodia e na harmonia.
const RMH_DO = {
  'Violão': q('No violão, a mão direita faz…', ['O ritmo', 'A melodia', 'A afinação', 'O volume'], 0, 'No violão, a mão direita faz o ritmo e os acordes fazem a harmonia.'),
  'Guitarra': q('Na guitarra, os solos e os riffs são…', ['Melodia', 'Harmonia', 'Ritmo', 'Afinação'], 0, 'Na guitarra, a palhetada faz o ritmo, os acordes fazem a harmonia e os solos e riffs são melodia.'),
  'Baixo': q('O baixo normalmente toca junto com…', ['O bumbo', 'O prato de ataque', 'O solo da guitarra', 'O pedal de sustain'], 0, 'O baixo vive entre o ritmo e a harmonia: toca junto com o bumbo, normalmente a nota que dá nome ao acorde.'),
  'Teclado': q('O teclado pode fazer…', ['Ritmo, melodia e harmonia', 'Só melodia', 'Só ritmo', 'Só harmonia'], 0, 'O teclado faz as três: a direita faz a harmonia (e às vezes a melodia), e a esquerda faz os graves, marcando o ritmo.'),
  'Bateria': q('A bateria é o coração do…', ['Ritmo', 'Solo', 'Harmonia', 'Afinador'], 0, 'A bateria segura o tempo para a banda toda. Por isso o baixo anda junto com o bumbo.'),
};

// Roteiro que se repete até ter n perguntas.
const ciclo = (tipos, n) => Array.from({ length: n }, (_, i) => tipos[i % tipos.length]);
// Fase de partes: perguntas avulsas (toque, nome, para que serve) + um "ligue os pares", da mesma sacola: todas as partes aparecem.
const roteiroPartes = (P, extra = []) => [...ciclo(['parte-toque', 'parte-nome', 'parte-funcao'], Math.max(6, P.partes.length - 4)), 'pares-partes', ...extra];

// Geradores de pergunta só de texto (sem desenho, som ou toque): também entram no Quiz relâmpago.
export const GERADORES_TEXTO = new Set(['raiox', 'papel', 'detetive', 'sobe-cifra', 'distancia', 'salto', 'cifra-ler', 'triade', 'triade-m', 'numero', 'depois', 'antes', 'falta', 'depois-letra', 'antes-letra', 'falta-letra', 'letras', 'acidentes', 'meio-tom', 'falta-12', 'rmh', 'corda-num', 'parte-funcao', 'dedo-esq', 'dedo-dir', 'dedo-teclado', 'membro', 'grupo-preta', 'casas-texto']);

export function trilhaDo(modulo) {
  const m = MODULOS[modulo];
  const esp = ESPECIFICAS[modulo] || [];
  const fase = (id, titulo, icone, fontes, extra = {}) => ({ id: `a1-${id}`, titulo, icone, fontes, ...extra });
  const fixas = (...l) => [{ perguntas: l.filter(Boolean) }];
  const notas = fase('notas', 'As 7 notas', 'nota', fixas(NOTAS[0], F.oitava), {
    roteiro: ['depois', 'antes', 'falta', 'depois', 'antes', 'falta', 'ordem-notas'],
    dica: 'São 7 notas: Dó, Ré, Mi, Fá, Sol, Lá, Si. Depois do Si, o Dó volta mais agudo: isso é uma oitava.',
  });
  const cifras = fase('cifras', 'Letras de A a G', 'letra', fixas(NOTAS[3]), {
    roteiro: ['letras', 'letras', 'letras', 'letras', 'pares-letras', 'depois-letra', 'antes-letra', 'falta-letra', 'ordem-letras'],
    dica: 'As letras seguem o alfabeto a partir do Lá: A Lá, B Si, C Dó, D Ré, E Mi, F Fá, G Sol. Começando no Dó, fica C D E F G A B.',
  });
  const rmh = fase('rmh', 'Ritmo, melodia e harmonia', 'onda', fixas(F.parabens, F.riff, RMH_DO[modulo]), {
    roteiro: ['rmh', 'rmh-som', 'rmh', 'rmh-som', 'rmh', 'rmh-som'],
    dica: 'Ritmo é a batida. Melodia é o solo, o que dá para cantarolar. Harmonia é a base: os acordes.',
  });
  const P = PARTES[modulo];
  let fases;
  if (modulo === 'Bateria') {
    fases = [
      fase('pecas', 'As peças', 'tambor', [], { partes: P, roteiro: [...roteiroPartes(P), 'peca-som', 'peca-som'], dica: 'Bumbo, caixa, chimbal, tons e surdo, prato de ataque e prato de condução.' }),
      fase('maos', 'Mãos e pés', 'mao', fixas(F.maosPes, esp[4], F.quique, F.canhotoBateria), { roteiro: ['membro', 'membro', 'pares-membros', 'membro'], dica: 'No destro: mão direita no chimbal, mão esquerda na caixa, pé direito no bumbo e pé esquerdo no pedal do chimbal.' }),
      fase('acessorios', 'Acessórios', 'tambor', fixas(F.peles, F.suportes, F.vassourinha, esp[0]), { roteiro: ['pares-acessorios', 'pares-acessorios'] }),
      notas, cifras,
      fase('rmh', rmh.titulo, rmh.icone, fixas(F.parabens, F.semNotas, RMH_DO[modulo]), { roteiro: rmh.roteiro, dica: rmh.dica }),
    ];
  } else if (m.cordas) {
    const n = m.cordas.length;
    fases = [
      notas, cifras,
      fase('partes', P.titulo, 'instrumento', fixas(modulo === 'Guitarra' ? esp[4] : null), { partes: P, roteiro: roteiroPartes(P, modulo === 'Violão' ? ['som-nasce'] : []) }),
      // As cordas: metade "qual é a nota", metade "toque na corda", da mesma sacola: todas aparecem.
      fase('cordas', 'As cordas', 'corda', fixas(...(modulo === 'Baixo' ? esp.slice(0, 2) : modulo === 'Guitarra' ? [esp[0]] : [])), {
        cordas: m.cordas,
        roteiro: [...ciclo(['cordas', 'corda-toque'], n), 'corda-num', ...(n === 6 ? ['corda-num'] : []), 'ordem-cordas', 'corda-som'],
        dica: n === 6
          ? 'Da 6ª (a mais grossa, em cima) para a 1ª (a mais fina, embaixo): E A D G B E. Para lembrar: “Eu Amo Deus, Graças, Bendito Eterno”.'
          : 'Da 4ª (a mais grossa, em cima) para a 1ª (a mais fina, embaixo): E A D G, ou Mi, Lá, Ré, Sol. Uma oitava abaixo do violão.',
      }),
      fase('acidentes', 'Sustenido e bemol', 'sustenido', fixas(F.meioTom, ACIDENTES[0], ACIDENTES[2]), {
        roteiro: ['acidentes', 'meio-tom', 'acidentes', 'meio-tom', 'falta-12', 'acidentes', 'meio-tom'],
        dica: 'O # sobe meio tom e o ♭ desce. Dó# e Ré♭ são a mesma nota. Mi e Fá, Si e Dó não têm nota no meio.',
      }),
      fase('casas', 'Casa e meio tom', 'casa', fixas(F.casaMi, modulo === 'Baixo' ? esp[2] : null), {
        cordas: m.cordas, roteiro: ['casas', 'casa-toque', 'casas', 'casa-toque', 'ordem-casas', 'casas', 'casa-toque'],
        dica: 'Cada casa sobe meio tom. Na corda Mi: solta é Mi, casa 1 é Fá, casa 2 é Fá#, casa 3 é Sol.',
      }),
      modulo === 'Baixo'
        ? fase('dedos', 'Os dedos', 'mao', fixas(esp[3], F.polegarCaptador, F.baixoPalheta, F.polegarAtras), { roteiro: ['dedo-esq', 'pares-dedos-esq', 'dedo-dir', 'dedo-esq', 'dedo-dir'], dica: 'Mão esquerda: 1 indicador, 2 médio, 3 anelar, 4 mínimo. Mão direita: P, I, M, A, com o indicador e o médio se alternando.' })
        : modulo === 'Guitarra'
          ? fase('dedos', 'Os dedos', 'mao', fixas(esp[3], F.guitarraDedos, F.polegarAtras, F.canhoto), { roteiro: ['dedo-esq', 'pares-dedos-esq', 'dedo-dir', 'dedo-esq'], dica: 'Mão esquerda: 1 indicador, 2 médio, 3 anelar, 4 mínimo. Mão direita: a palheta fica entre o polegar (p) e o indicador (i).' })
          : fase('dedos', 'Os dedos', 'mao', fixas(F.polegarAtras, F.canhoto), { roteiro: ['dedo-esq', 'dedo-dir', 'pares-dedos-esq', 'pares-dedos-dir', 'dedo-esq', 'dedo-dir'], dica: 'Mão esquerda: números (1 indicador, 2 médio, 3 anelar, 4 mínimo). Mão direita: letras (p polegar, i indicador, m médio, a anelar).' }),
      rmh,
    ];
  } else {
    // Teclado
    fases = [
      notas, cifras,
      fase('partes', P.titulo, 'instrumento', [], { partes: P, roteiro: roteiroPartes(P) }),
      fase('teclas', 'Achando as notas', 'tecla', fixas(esp[0], F.faGrupo), {
        roteiro: ['tecla-branca', 'tecla-nome', 'tecla-branca', 'tecla-nome', 'todos-dos', 'tecla-branca', 'tecla-nome'],
        dica: 'O Dó é a branca logo à esquerda do grupo de 2 pretas. Depois seguem Ré, Mi, Fá, Sol, Lá, Si, e o Dó volta.',
      }),
      fase('acidentes', 'Sustenido e bemol', 'sustenido', fixas(F.meioTom, esp[1], esp[4]), {
        roteiro: ['tecla-preta', 'meio-tom', 'tecla-preta', 'grupo-preta', 'acidentes', 'tecla-preta', 'falta-12', 'tecla-preta'],
        dica: 'As pretas são os # e ♭. Grupo de 2: Dó#/Ré♭ e Ré#/Mi♭. Grupo de 3: Fá#/Sol♭, Sol#/Lá♭ e Lá#/Si♭.',
      }),
      fase('dedos', 'Dedos e mãos', 'mao', fixas(esp[2], F.vistaEsq, F.polegaresMeio, F.maoEsqTeclado, F.maoDirTeclado), {
        roteiro: ['dedo-teclado', 'pares-dedos-teclado', 'dedo-teclado', 'dedo-teclado'],
        dica: 'Nas duas mãos: 1 polegar, 2 indicador, 3 médio, 4 anelar, 5 mínimo. A esquerda faz os graves e a direita, a harmonia.',
      }),
      rmh,
    ];
  }
  // Desafio: uma pergunta de cada fase (sorteada no navegador) e, para completar, perguntas fixas de todas elas.
  const pool = [...new Map(fases.flatMap((f) => f.fontes.flatMap((x) => x.perguntas || [])).map((x) => [x.p, x])).values()];
  fases.push(fase('desafio', 'Desafio da aula 1', 'trofeu', [{ perguntas: pool }], {
    desafio: true, perguntas: 12, partes: P, cordas: m.cordas,
    mistura: fases.filter((f) => f.roteiro).map((f) => [...new Set(f.roteiro)]),
    dica: 'Uma pergunta de cada fase da aula 1. Vamos ver o que ficou!',
  }));
  for (const f of fases) f.aula = 1;
  const aulas = [{ n: 1, titulo: 'Conhecendo o instrumento e as notas' }];
  // Aula 2 (05/12): a bateria repetiu a aula 1 (as peças) e treinou rudimentos, então não ganha fases da aula 2.
  if (modulo !== 'Bateria') {
    const f2 = (id, titulo, icone, fontes, extra = {}) => ({ id: `a2-${id}`, titulo, icone, fontes, aula: 2, ...extra });
    const daAula2 = [
      f2('cromatica', 'A escala cromática', 'sustenido', fixas(F2.doze, F2.sobeSust, F2.eF), {
        roteiro: ['ordem-cromatica', 'falta-12', 'meio-tom', 'ordem-cromatica', 'falta-12', 'meio-tom'],
        dica: 'São 12 sons, de meio em meio tom: C C# D D# E F F# G G# A A# B, e o C volta. Entre E e F, e entre B e C, não tem nota no meio.',
      }),
      f2('tom', 'Meio tom, 1 tom e 2 tons', 'onda', fixas(F2.tom, F2.sinalMeio, F2.sinalV), {
        roteiro: ['distancia', 'salto', 'distancia', 'salto', 'distancia', 'salto', 'distancia'],
        dica: 'Meio tom é a vizinha (◡). 1 tom pula uma nota da cromática (V). Mais de 1 tom, Λ. Conte nos dedos!',
      }),
      f2('cifra', '# e b na cifra', 'letra', fixas(F2.bemolCifra, F2.bOuB, F2.letraMaior, m.cordas ? F2.casaSust : null), {
        cordas: m.cordas, roteiro: ['cifra-ler', 'acidentes', 'cifra-ler', 'cifra-ler', m.cordas ? 'casa-toque' : 'tecla-preta', 'cifra-ler'],
        dica: 'O sinal vem depois da letra: F# = Fá sustenido, Bb = Si bemol. O b minúsculo é bemol; o B maiúsculo é o Si.',
      }),
      f2('triade', 'A tríade', 'nota', fixas(F2.triade, F2.umaNunca, F2.mMexe, modulo === 'Teclado' ? F2.teclado43 : modulo === 'Guitarra' ? F2.guitarra5 : null), {
        roteiro: ['triade', 'triade-m', 'triade', 'triade-m', 'triade'],
        dica: 'Conte a partir da letra e pegue 1, 3 e 5: C = Dó, Mi, Sol. A 1 nunca muda; o m desce a 3 meio tom: A = Lá, Dó#, Mi; Am = Lá, Dó, Mi.',
      }),
      f2('numeros', 'Os números: 7 e 9', 'raio', fixas(F2.seteNove, F2.seteConta, F2.seteMenor, F2.nove, ...(modulo === 'Baixo' ? [F2.baixoLetra, F2.baixoSust] : [])), {
        roteiro: ['numero', 'numero', 'numero', 'numero'],
        dica: 'O 7 e o 9 só somam uma nota em cima da tríade. Para o 7: conte até a 7ª nota e volte meio tom (em Dó, Si → Lá#). O 9 é a 2ª nota, uma oitava acima (em Dó, o Ré).',
      }),
    ];
    const pool2 = [...new Map(daAula2.flatMap((f) => f.fontes.flatMap((x) => x.perguntas || [])).map((x) => [x.p, x])).values()];
    daAula2.push(f2('desafio', 'Desafio da aula 2', 'trofeu', [{ perguntas: pool2 }], {
      desafio: true, perguntas: 12, cordas: m.cordas,
      mistura: daAula2.filter((f) => f.roteiro).map((f) => [...new Set(f.roteiro)]),
      dica: 'Uma pergunta de cada fase da aula 2. Vamos ver o que ficou!',
    }));
    fases.push(...daAula2);
    aulas.push({ n: 2, titulo: 'Sustenido, bemol e os números das cifras' });
  }
  // Aula 3 (12/12): a turma toda junta, com as aulas 1 e 2 misturadas e mais difíceis.
  const f3 = (id, titulo, icone, fontes, extra = {}) => ({ id: `a3-${id}`, titulo, icone, fontes, aula: 3, ...extra });
  const daAula3 = [
    // a bateria não teve as fases da aula 2: começa pela base
    ...(modulo === 'Bateria' ? [f3('base', 'A base das notas', 'nota', fixas(F2.doze, F2.triade, F2.mMexe, F2.seteNove), {
      roteiro: ['ordem-cromatica', 'distancia', 'cifra-ler', 'triade', 'numero'],
      dica: 'São 12 sons, de meio em meio tom. A tríade é 1, 3 e 5: C = Dó, Mi, Sol. O m desce a 3 meio tom; o 7 e o 9 somam uma nota.',
    }), f3('beat', 'O beat', 'tambor', fixas(...BEAT), {
      roteiro: ['membro', 'peca-som'],
      dica: 'Conte "1 e 2 e 3 e 4 e" em 60 BPM. Chimbal em todas, bumbo no 1 e no 3, caixa no 2 e no 4.',
    })] : []),
    f3('raiox', 'Raio X da cifra', 'letra', fixas(F3.m, F3.bb7), {
      roteiro: ['raiox', 'papel', 'raiox', 'papel', 'raiox', 'papel'],
      dica: 'Leia da esquerda para a direita: letra, sinal, m e número. F#m7 = Fá sustenido menor com sétima.',
    }),
    f3('triades', 'Tríades com sustenido', 'sustenido', fixas(F3.cinco, F3.dentro), {
      roteiro: ['triade-dificil', 'comum', 'triade-dificil', 'triade-dificil', 'comum', 'triade-dificil'],
      dica: 'Conte em meios tons: maior é 4 + 3, menor é 3 + 4. B = Si, Ré#, Fá#. F#m = Fá#, Lá, Dó#.',
    }),
    f3('quatro', 'Quatro notas', 'raio', fixas(F3.atalho7, F3.atalho9), {
      roteiro: ['quatro-notas', 'intruso', 'quatro-notas', 'intruso', 'quatro-notas', 'intruso'],
      dica: 'Atalho: o 7 está 1 tom abaixo da tônica e o 9, 1 tom acima. Em7 = Mi, Sol, Si + Ré.',
    }),
    f3('detetive', 'Detetive de acordes', 'estrela', [], {
      roteiro: ['detetive', 'detetive', 'intruso', 'detetive', 'detetive', 'comum', 'detetive'],
      dica: 'A primeira nota é a tônica. Conte até a segunda: 4 meios tons é maior, 3 é menor. Sobrou uma nota? Veja se é 7 ou 9.',
    }),
    f3('subir', 'Suba e desça a música', 'onda', fixas(F3.sobeM, F3.eF), {
      roteiro: ['sobe-cifra', 'sobe-seq', 'sobe-cifra', 'sobe-seq', 'sobe-cifra', 'sobe-cifra'],
      dica: 'Só a letra anda; o m, o 7 e o 9 ficam. Cuidado com E e F, B e C: são vizinhas de meio tom.',
    }),
    f3('banda', 'Tudo junto na banda', 'instrumento', fixas(F3.dedilha, F3.soPalmas, F3.vozTres, F3.choque, F3.baixoBanda), {
      roteiro: ['rmh-som', 'papel', 'rmh-som'],
      dica: 'Ritmo é a batida, melodia é o que se canta e harmonia são os acordes. A nota que a voz canta também pode estar dentro do acorde.',
    }),
  ];
  daAula3.push(f3('desafio', 'Desafio da aula 3', 'trofeu', fixas(...Object.values(F3)), {
    desafio: true, perguntas: 12,
    mistura: daAula3.map((f) => [...new Set(f.roteiro)]),
    dica: 'Uma pergunta de cada fase da aula 3, a mais difícil até aqui. Vamos ver o que ficou!',
  }));
  fases.push(...daAula3);
  aulas.push({ n: 3, titulo: 'Juntando tudo: o resumão das aulas 1 e 2' });
  const ultima = aulas.at(-1);
  return { aula: ultima.n, titulo: `Aula ${ultima.n}: ${ultima.titulo}`, aulas, fases };
}

// Resumo do progresso do aluno a partir das partidas: XP total, fases concluídas e ofensiva (dias seguidos com fase concluída).
const diaBR = (s) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(String(s).replace(' ', 'T') + 'Z'));
// Estrelas de uma fase da trilha: cada erro de primeira custa uma vida (são 3). Terminar sem errar dá 3 estrelas.
export const estrelasFase = (acertos, total) => Math.max(1, Math.min(3, 3 - (Number(total) - Number(acertos))));

export function resumoJogos(partidas, agora = new Date()) {
  const xp = partidas.reduce((t, p) => t + (p.xp || 0), 0);
  const feitas = [...new Set(partidas.filter((p) => p.concluida).map((p) => p.fase))];
  const dias = new Set(partidas.filter((p) => p.concluida).map((p) => diaBR(p.feita_em)));
  const dia = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  let ofensiva = 0;
  let cursor = new Date(agora);
  if (!dias.has(dia(cursor))) cursor = new Date(cursor - 864e5); // ainda não jogou hoje: a ofensiva de ontem continua valendo
  while (dias.has(dia(cursor))) { ofensiva++; cursor = new Date(cursor - 864e5); }
  // Melhor nota (estrelas) de cada fase concluída.
  const estrelas = {};
  for (const p of partidas) if (p.concluida) estrelas[p.fase] = Math.max(estrelas[p.fase] || 0, estrelasFase(p.acertos, p.total));
  return { xp, feitas, ofensiva, jogouHoje: dias.has(dia(agora)), estrelas };
}

// ---------- Fliperama: Ritmo, Quiz relâmpago (com verdadeiro ou falso) e Memória de som ----------
// Tudo com o material da aula 1. As músicas do jogo de ritmo são de domínio público.

// Cartas de verdadeiro ou falso: entram no Quiz relâmpago, misturadas com as perguntas.
const VF_COMUNS = [
  ['Lá é a letra A.', true, 'Comece no Lá e siga o alfabeto: A Lá, B Si, C Dó…'],
  ['A nota Si é a letra S.', false, 'Si é B. As notas só usam as letras de A a G.'],
  ['Existem 7 notas naturais.', true, 'Dó, Ré, Mi, Fá, Sol, Lá, Si.'],
  ['Existe a nota H.', false, 'As letras das notas vão só de A a G.'],
  ['Dó# e Ré♭ são a mesma nota.', true, 'Subindo do Dó ou descendo do Ré, é a mesma nota.'],
  ['Entre Mi e Fá existe uma nota no meio.', false, 'Mi e Fá, Si e Dó já estão a meio tom.'],
  ['O bemol (♭) sobe meio tom.', false, 'O bemol desce; quem sobe é o sustenido (#).'],
  ['O solo da guitarra é harmonia.', false, 'Solo e riff são melodia: dá para cantarolar.'],
  ['Os acordes que fazem a base são harmonia.', true, 'Harmonia é a base: notas juntas.'],
  ['Ritmo é a batida da música.', true, 'É o tempo que faz o pé marcar.'],
];
const VF = {
  'Violão': [['A 1ª corda é a mais grossa.', false, 'A 1ª é a mais fina; a 6ª é a mais grossa.'], ['Da 6ª para a 1ª, as cordas soltas são E A D G B E.', true, 'Eu Amo Deus, Graças, Bendito Eterno.'], ['As tarraxas ficam no corpo do violão.', false, 'Ficam na cabeça (mão).'], ['Cada casa do braço sobe meio tom.', true, 'Na corda Mi: Fá, Fá#, Sol…'], ['O dedo 3 da mão esquerda é o anelar.', true, '1 indicador, 2 médio, 3 anelar, 4 mínimo.']],
  'Guitarra': [['A guitarra tem afinação diferente do violão.', false, 'É a mesma: E A D G B E.'], ['Os captadores transformam a vibração em sinal elétrico.', true, 'O sinal vai pelo cabo até o amplificador.'], ['A palheta fica entre o polegar e o indicador.', true, 'p e i seguram a palheta.'], ['É bom ligar o cabo com o amplificador no volume máximo.', false, 'Sempre com o volume baixo.'], ['Cada casa do braço sobe meio tom.', true, 'Na corda Mi: Fá, Fá#, Sol…']],
  'Baixo': [['O baixo mais comum tem 4 cordas.', true, 'Sol, Ré, Lá, Mi.'], ['A 1ª corda do baixo é Sol.', true, 'Da 1ª à 4ª: G D A E.'], ['O baixo soa uma oitava acima do violão.', false, 'Uma oitava abaixo.'], ['Na mão direita, o indicador e o médio se alternam.', true, 'E o polegar apoia no captador.'], ['Na corda Mi, a casa 3 é Lá.', false, 'É Sol: Mi, Fá, Fá#, Sol.']],
  'Teclado': [['O Dó fica logo à esquerda do grupo de 2 teclas pretas.', true, 'É a referência para achar todas as notas.'], ['No teclado, o polegar é o dedo 5.', false, 'O polegar é o 1, nas duas mãos.'], ['Entre Si e Dó não há tecla preta.', true, 'Si e Dó já estão a meio tom.'], ['As teclas pretas são sustenidos e bemóis.', true, 'Cada preta tem dois nomes: Dó# = Ré♭.'], ['O pedal de sustain aumenta o volume.', false, 'Ele segura as notas soando.']],
  'Bateria': [['O bumbo é tocado com o pé esquerdo.', false, 'Com o pé direito, pelo pedal.'], ['A caixa marca os tempos 2 e 4.', true, 'E o bumbo, o 1 e o 3.'], ['A bateria tem notas como o teclado.', false, 'Ela marca o ritmo; não tem notas.'], ['O chimbal abre e fecha com o pé esquerdo.', true, 'E a mão direita toca nele.'], ['A baqueta fica entre o polegar e o indicador.', true, 'Os outros dedos só abraçam.']],
};

// Jogo de ritmo: pistas e músicas. notas = [batida, pista]; várias notas na mesma batida tocam juntas.
const seq = (lista) => { let t = 0; const out = []; for (const [pista, dur] of lista) { out.push([t, pista]); t += dur; } return out; };
const L = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6, C5: 7 };
const mel = (s) => seq(s.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); return [L[n], Number(d || 1)]; }));
// Música que começa antes do 1º tempo (anacruse): empurra as notas para a nota forte cair no clique forte.
const comAnacruse = (tempos, notas) => notas.map(([t, p]) => [t + tempos, p]);
const MUSICAS_MELODIA = [
  { id: 'escala', titulo: 'Escala de Dó', nivel: 'Fácil', bpm: 70, notas: mel('C D E F G A G F E D C:2') },
  { id: 'estrelinha', titulo: 'Brilha, brilha, estrelinha', nivel: 'Médio', bpm: 80, notas: mel('C C G G A A G:2 F F E E D D C:2 G G F F E E D:2 G G F F E E D:2 C C G G A A G:2 F F E E D D C:2') },
  { id: 'ode', titulo: 'Ode à Alegria (Beethoven)', nivel: 'Médio', bpm: 90, notas: mel('E E F G G F E D C C D E E:1.5 D:0.5 D:2 E E F G G F E D C C D E D:1.5 C:0.5 C:2') },
  // Mais melodias de domínio público que cabem nas 6 pistas (Dó a Lá). Os números depois de ":" são os tempos de cada nota.
  { id: 'do-re-mi-fa', titulo: 'Dó, ré, mi, fá', nivel: 'Fácil', bpm: 80, notas: mel('C D E F F:2 F:2 C D C D D:2 D:2 C G F E E:2 E:2 C D E F F:2 F:2') },
  { id: 'carneirinho', titulo: 'Maria tinha um carneirinho', nivel: 'Fácil', bpm: 90, notas: mel('E D C D E E E:2 D D D:2 E G G:2 E D C D E E E E D D E D C:4') },
  { id: 'ponte', titulo: 'Ponte de Londres', nivel: 'Médio', bpm: 90, notas: mel('G:1.5 A:0.5 G F E F G:2 D E F:2 E F G:2 G:1.5 A:0.5 G F E F G:2 D:2 G:2 E C:3') },
  { id: 'sino', titulo: 'Bate o sino (Jingle Bells)', nivel: 'Médio', bpm: 100, notas: mel('E E E:2 E E E:2 E G C:1.5 D:0.5 E:4 F F F:1.5 F:0.5 F E E E:0.5 E:0.5 E D D E D:2 G:2 E E E:2 E E E:2 E G C:1.5 D:0.5 E:4 F F F F F E E E:0.5 E:0.5 G G F D C:4') },
  { id: 'santos', titulo: 'Oh When the Saints', nivel: 'Difícil', bpm: 100, notas: comAnacruse(1, mel('C E F G:5 C E F G:2 E:2 C:2 E:2 D:5 E E D C:3 C E G:2 G F:4 E F G:2 E:2 C:2 D:2 C:4')) },
  // Com o Si e o Dó agudo (8 pistas): cabem hinos e cantigas maiores.
  { id: 'escala-completa', titulo: 'Escala de Dó completa', nivel: 'Fácil', bpm: 80, notas: mel('C D E F G A B C5:2 C5 B A G F E D C:2') },
  { id: 'kumbaya', titulo: 'Kumbaya', nivel: 'Fácil', bpm: 90, notas: mel('C E G:2 G G A A G:3 C E G:2 G G F E D:3 C E G:2 G G A A G:3 F E C D D C:3') },
  { id: 'susana', titulo: 'Oh! Susana', nivel: 'Médio', bpm: 100, notas: comAnacruse(1, mel('C:0.5 D:0.5 E G G:1.5 A:0.5 G E C:1.5 D:0.5 E E D C D:3 C:0.5 D:0.5 E G G:1.5 A:0.5 G E C:1.5 D:0.5 E E D D C:4')) },
  { id: 'ninar', titulo: 'Canção de ninar (Brahms)', nivel: 'Médio', bpm: 90, notas: comAnacruse(1, mel('E:0.5 E:0.5 G:2 E:0.5 E:0.5 G:2 E:0.5 G:0.5 C5 B:1.5 A:0.5 A G:2 D:0.5 E:0.5 F D:2 D:0.5 E:0.5 F:2 D:0.5 F:0.5 B A G B C5:3')) },
  { id: 'graca', titulo: 'Amazing Grace (Graça Maravilhosa)', nivel: 'Difícil', bpm: 90, notas: comAnacruse(2, mel('C F:2 A:0.5 F:0.5 A:2 G F:2 D C:2 C F:2 A:0.5 F:0.5 A:2 G C5:5 A C5:1.5 A:0.5 C5:0.5 A:0.5 F:2 C D:1.5 F:0.5 F:0.5 D:0.5 C:2 C F:2 A:0.5 F:0.5 A:2 G F:5')) },
  // Cristãs (Natal e hinos), de domínio público, conferidas em partituras em Dó e dentro das 8 pistas.
  // Noite Feliz não entrou: a melodia passa do Dó agudo (vai até o Mi).
  { id: 'alegria-mundo', titulo: 'Alegria ao mundo (Joy to the World)', nivel: 'Médio', bpm: 120, notas: mel('C5:2 B:1.5 A:0.5 G:3 F E:2 D:2 C:3 G A:3 A B:3 B C5:4 C5 C5 B A G G F E:2 C5 C5 B A G G F E:2 E:0.5 E:0.5 E:0.5 E:0.5 E:0.5 F:0.5 G:3 F:0.5 E:0.5 D:0.5 D:0.5 D:0.5 D:0.5 E:0.5 F:3 E:0.5 D:0.5 C C5:2 A G:1.5 F:0.5 E F E:2 D:2 C:4') },
  { id: 'jesus-me-ama', titulo: 'Jesus me ama (Jesus Loves Me)', nivel: 'Fácil', bpm: 100, notas: mel('G E E D E G G:2 A A C5 A A G G:2 G E E D E G G:2 A A G C E D C:2 G:2 E G A C5:3 G:2 E C E D:3 G:2 E G A C5:3 A G C E D C:4') },
];
const groove = (compassos, chimbalPassos) => {
  const out = [];
  for (let c = 0; c < compassos; c++) {
    for (let p = 0; p < 8; p++) {
      const t = c * 4 + p / 2;
      if (chimbalPassos.includes(p)) out.push([t, 0]);
      if (p === 2 || p === 6) out.push([t, 1]);
      if (p === 0 || p === 4) out.push([t, 2]);
    }
  }
  return out;
};
const MUSICAS_BATERIA = [
  { id: 'bumbo-caixa', titulo: 'Bumbo e caixa', nivel: 'Fácil', bpm: 70, notas: groove(4, []) },
  { id: 'groove-facil', titulo: 'Groove com chimbal no tempo', nivel: 'Médio', bpm: 70, notas: groove(4, [0, 2, 4, 6]) },
  { id: 'groove', titulo: 'Groove básico (da aula)', nivel: 'Difícil', bpm: 70, notas: groove(4, [0, 1, 2, 3, 4, 5, 6, 7]) },
];

// ---------- Jogos de som (Sala de som): o que cada instrumento usa ----------
// Ouvido e Genius valem para todos (o Genius acende 4 posições no braço, no teclado ou no kit, cada uma com
// uma nota diferente, para o microfone saber qual foi); o 3º jogo é do instrumento: Batida (violão e guitarra),
// Linha de baixo, Toque a música (teclado) e Monte o groove (bateria).
const CORDAS_VIOLAO = [['Mi', 40], ['Lá', 45], ['Ré', 50], ['Sol', 55], ['Si', 59], ['Mi', 64]];
const CORDAS_BAIXO = [['Mi', 28], ['Lá', 33], ['Ré', 38], ['Sol', 43]];
// Batida: ↓ e ↑ (pista 0 e 1). Cada compasso troca de acorde (os 4 da aula 1).
const batida = (compassos, passos) => { const out = []; for (let c = 0; c < compassos; c++) for (const [t, p] of passos) out.push([c * 4 + t, p]); return out; };
const BATIDAS = [
  { id: '4-baixo', titulo: '4 para baixo', nivel: 'Fácil', bpm: 70, notas: batida(4, [[0, 0], [1, 0], [2, 0], [3, 0]]) },
  { id: 'baixo-cima', titulo: 'Para baixo e para cima', nivel: 'Médio', bpm: 70, notas: batida(4, [0, 1, 2, 3].flatMap((b) => [[b, 0], [b + 0.5, 1]])) },
  { id: 'pop', titulo: 'Batida pop (↓ ↓↑ ↑↓↑)', nivel: 'Difícil', bpm: 70, notas: batida(4, [[0, 0], [1, 0], [1.5, 1], [2.5, 1], [3, 0], [3.5, 1]]) },
];
// Linha de baixo: pistas = as 4 cordas soltas (Mi, Lá, Ré, Sol). A bateria acompanha.
const LINHAS = [
  { id: 'mi', titulo: 'Mi no tempo', nivel: 'Fácil', bpm: 80, notas: seq(Array(16).fill([0, 1])) },
  { id: 'mi-la', titulo: 'Mi e Lá', nivel: 'Médio', bpm: 80, notas: seq([...Array(8).fill([0, 1]), ...Array(8).fill([1, 1]), ...Array(4).fill([0, 1]), ...Array(4).fill([1, 1])]) },
  { id: 'cordas', titulo: 'As 4 cordas soltas', nivel: 'Difícil', bpm: 90, notas: seq([0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 3, 3, 2, 1, [0, 2]].map((x) => (Array.isArray(x) ? x : [x, 1]))) },
];
// Monte o groove: 8 passos (colcheias) por linha. Cada nível é um groove para montar ouvindo.
const GROOVES = [
  { titulo: 'Bumbo e caixa', chimbal: [], caixa: [2, 6], bumbo: [0, 4] },
  { titulo: 'Chimbal nos tempos', chimbal: [0, 2, 4, 6], caixa: [2, 6], bumbo: [0, 4] },
  { titulo: 'Chimbal em colcheias', chimbal: [0, 1, 2, 3, 4, 5, 6, 7], caixa: [2, 6], bumbo: [0, 4] },
  { titulo: 'Rock', chimbal: [0, 1, 2, 3, 4, 5, 6, 7], caixa: [2, 6], bumbo: [0, 3, 4] },
  { titulo: 'Balada', chimbal: [0, 1, 2, 3, 4, 5, 6, 7], caixa: [2, 6], bumbo: [0, 5, 7] },
  { titulo: 'Dois bumbos seguidos', chimbal: [0, 2, 4, 6], caixa: [2, 6], bumbo: [0, 1, 4, 5] },
];
// Segure o tempo: além das semínimas, rudimentos em colcheias (pedido do Prof Robson). D = mão direita, E = esquerda.
// O celular mede o tempo de cada toque; a mão certa fica por conta do aluno.
export const RUDIMENTOS = [
  { id: 'simples', nome: 'Toque simples', maos: 'DEDEDEDE' },
  { id: 'duplo', nome: 'Toque duplo', maos: 'DDEEDDEE' },
  { id: 'paradiddle', nome: 'Paradiddle', maos: 'DEDDEDEE' },
];
// Jogos no instrumento de verdade (o celular escuta pelo microfone), sempre com a opção de jogar na tela.
// Ritmos do Ouvido ("qual ritmo tocou?"): um compasso de 4 tempos com figuras. q = semínima (1), h = mínima (2), ee = 2 colcheias (1), r = pausa de semínima (1).
export const FIGURAS = { q: { nome: 'Semínima', tempos: 1 }, h: { nome: 'Mínima', tempos: 2 }, ee: { nome: 'Duas colcheias', tempos: 1 }, r: { nome: 'Pausa', tempos: 1 } };
const DITADOS = [
  ['q q q q', 'h h', 'q q h', 'h q q'],
  ['ee q q q', 'q ee q q', 'ee ee q q', 'q q ee ee', 'q ee ee q'],
  ['q r q q', 'ee r ee q', 'h r q', 'r q ee q', 'q q r ee'],
].map((nivel) => nivel.map((x) => x.split(' ')));
const ACORDES_TECLADO = [['C', 'Dó maior', [0, 4, 7]], ['F', 'Fá maior', [5, 9, 0]], ['G', 'Sol maior', [7, 11, 2]], ['Am', 'Lá menor', [9, 0, 4]], ['Dm', 'Ré menor', [2, 5, 9]], ['Em', 'Mi menor', [4, 7, 11]]];
function desafiosDo(modulo) {
  const bateria = modulo === 'Bateria', teclado = modulo === 'Teclado', baixo = modulo === 'Baixo';
  // jogos: os que têm cartão na Sala de som (Tirar de ouvido, Toque o acorde e, na bateria, Segure o tempo).
  // O Ritmo e o Genius (menos na bateria) ganham o modo no instrumento dentro do próprio jogo.
  const jogos = bateria ? ['microfone'] : ['ouvir', ...(baixo ? [] : ['acorde'])];
  // Toque o acorde: no braço, os desenhos da aula que cabem nas casas 0 a 4; no teclado, as 3 notas.
  const acordes = teclado
    ? ACORDES_TECLADO.map(([id, nome, pcs]) => ({ id, nome, pcs }))
    : (MODULOS[modulo]?.acordes || []).filter(([, , d]) => d.length === 6 && [...d].every((c) => c === 'x' || Number(c) <= 4) && [...d].filter((c) => c !== 'x').length >= 3)
      .map(([id, nome, d]) => ({ id, nome, desenho: d }));
  return { jogos, ditados: DITADOS, acordes };
}

function somDo(modulo) {
  if (modulo === 'Bateria') {
    return { tipo: 'bateria', pecas: ['bumbo', 'caixa', 'chimbal', 'prato', 'tom'], genius: ['bumbo', 'caixa', 'chimbal', 'prato'],
      especial: { id: 'groove', nome: 'Monte o groove', grooves: GROOVES }, rudimentos: RUDIMENTOS, desafios: desafiosDo(modulo) };
  }
  if (modulo === 'Teclado') {
    return { tipo: 'teclado', de: 60, ate: 72, genius: [60, 62, 64, 67], especial: { id: 'guiado', nome: 'Toque a música' }, desafios: desafiosDo(modulo) };
  }
  if (modulo === 'Baixo') {
    return { tipo: 'baixo', cordas: CORDAS_BAIXO.map(([nome, midi]) => ({ nome, midi })), casas: 4, genius: [28, 31, 33, 36],
      especial: { id: 'linha', nome: 'Linha de baixo', pistas: CORDAS_BAIXO.map(([nome, midi], i) => ({ nome, midi, tecla: 'JKL;'[i] })), musicas: LINHAS }, desafios: desafiosDo(modulo) };
  }
  return { tipo: 'corda', cordas: CORDAS_VIOLAO.map(([nome, midi]) => ({ nome, midi })), casas: 4, genius: [43, 48, 50, 52],
    especial: { id: 'batida', nome: 'Batida', acordes: ['G', 'D', 'Em', 'C'], pistas: [{ nome: '↓', som: 'abaixo', tecla: 'J' }, { nome: '↑', som: 'acima', tecla: 'K' }], musicas: BATIDAS }, desafios: desafiosDo(modulo) };
}

export function arcadeDo(modulo) {
  const bateria = modulo === 'Bateria';
  return {
    vf: [...(VF[modulo] || []), ...VF_COMUNS],
    ritmo: bateria
      ? { pistas: [{ nome: 'Chimbal', som: 'chimbal', tecla: 'J' }, { nome: 'Caixa', som: 'caixa', tecla: 'K' }, { nome: 'Bumbo', som: 'bumbo', tecla: 'L' }], musicas: MUSICAS_BATERIA }
      : { pistas: ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si', 'Dó↑'].map((nome, i) => ({ nome, midi: [60, 62, 64, 65, 67, 69, 71, 72][i], tecla: 'ASDFGHJK'[i] })), musicas: MUSICAS_MELODIA },
    som: somDo(modulo),
    relampago: quizAula1(modulo),
    // Perguntas sorteadas de todas as fases da trilha do instrumento (só as de texto).
    relampagoGeradores: [...new Set(trilhaDo(modulo).fases.flatMap((f) => f.roteiro || []))].filter((g) => GERADORES_TEXTO.has(g)),
    dados: { frases: FRASES_RMH, pecas: PECAS, cordas: MODULOS[modulo]?.cordas || [], partes: PARTES[modulo] },
  };
}
