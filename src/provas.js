// As 4 provas de cada instrumento: 1 e 2 da aula 1, 3 e 4 da aula 2, cada par do fácil ao difícil.
// A teoria entra junto com o instrumento; na bateria, só na aula 1 (a aula 2 dela foi revisão das peças e rudimentos).
// Fica no Worker (e não em public/) para o gabarito não chegar ao navegador.
// Escrevemos a certa em 1º lugar por comodidade; aqui ela vai para uma posição fixa tirada do texto da pergunta,
// para a resposta não ser sempre a primeira (a tela mostra as opções na ordem daqui).
const posicao = (p, n) => [...p].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 9973, 7) % n;
const q = (p, opcoes, certa, explica) => {
  if (certa !== 0) return { p, opcoes, certa, explica };
  const k = posicao(p, opcoes.length);
  return { p, opcoes: [...opcoes.slice(1, k + 1), opcoes[0], ...opcoes.slice(k + 1)], certa: k, explica };
};

const TEORIA = {
  a1f: [
    q('Qual nota é a cifra A?', ['Dó', 'Lá', 'Ré', 'Si'], 1, 'A = Lá. Comece no Lá e siga o alfabeto: A Lá, B Si, C Dó, D Ré, E Mi, F Fá, G Sol.'),
    q('Quantas notas naturais existem?', ['5', '7', '8', '12'], 1, 'São 7: Dó, Ré, Mi, Fá, Sol, Lá, Si. Depois do Si, o Dó volta mais agudo.'),
    q('O que o sustenido (#) faz?', ['Sobe meio tom', 'Desce meio tom', 'Sobe uma oitava', 'Deixa a nota mais forte'], 0, 'O # sobe meio tom; o bemol (♭) desce meio tom.'),
    q('A batida da música é…', ['O ritmo', 'A melodia', 'A harmonia', 'A afinação'], 0, 'Ritmo é a batida. Melodia é o que se cantarola, e harmonia são os acordes.'),
  ],
  a1d: [
    q('Começando no Dó, a ordem das cifras é…', ['C D E F G A B', 'A B C D E F G', 'D E F G A B C', 'C D E F G H A'], 0, 'Dó, Ré, Mi, Fá, Sol, Lá, Si = C D E F G A B.'),
    q('Por que não existe a cifra H?', ['As notas usam só as letras de A a G', 'O H é o nome do sustenido', 'O H é a oitava', 'O H é só para a bateria'], 0, 'São 7 notas, então só as 7 primeiras letras. Depois do G, volta para o A.'),
    q('Dó# é a mesma nota que…', ['Ré♭', 'Dó♭', 'Ré#', 'Si'], 0, 'Dó# e Ré♭ são a mesma nota, com dois nomes.'),
    q('Entre quais notas não existe nota no meio?', ['Mi e Fá, Si e Dó', 'Dó e Ré, Fá e Sol', 'Sol e Lá, Lá e Si', 'Ré e Mi, Lá e Si'], 0, 'Mi e Fá, Si e Dó já estão a meio tom: não têm sustenido entre elas.'),
    q('Os acordes tocados juntos, a base da música, são…', ['A harmonia', 'A melodia', 'O ritmo', 'O pulso'], 0, 'Harmonia é a base: os acordes. Melodia é o solo, o que dá para cantarolar.'),
  ],
  a2f: [
    q('Quantos sons tem a escala cromática?', ['7', '8', '12', '14'], 2, 'São 12: C C# D D# E F F# G G# A A# B, e o C volta.'),
    q('1 tom é igual a…', ['2 meios tons', '1 meio tom', '3 meios tons', '1 oitava'], 0, 'De C para D é 1 tom: passa pelo C#.'),
    q('Ligando as notas no caderno, o V quer dizer…', ['1 tom', 'Meio tom', 'Mais de 1 tom', 'A mesma nota'], 0, '◡ é meio tom, V é 1 tom e Λ é mais de 1 tom.'),
    q('Na cifra, F# é…', ['Fá sustenido', 'Fá bemol', 'Fá menor', 'Sol'], 0, 'O sinal vem depois da letra: F# = Fá sustenido.'),
    q('Em Bb, o b minúsculo quer dizer…', ['Bemol', 'A nota Si', 'Baixo', 'Bateria'], 0, 'O b minúsculo é bemol; o B maiúsculo é a nota Si. Bb = Si bemol.'),
    q('A tríade é feita com as notas…', ['1, 3 e 5', '1, 2 e 3', '1, 4 e 5', '2, 4 e 6'], 0, 'Todo acorde nasce de 3 notas, pulando uma: C = Dó, Mi, Sol.'),
  ],
  a2d: [
    q('De Mi para Fá é…', ['Meio tom', '1 tom', '2 tons', 'A mesma nota'], 0, 'Mi e Fá não têm nota no meio: é só meio tom.'),
    q('Andando de 1 em 1 tom a partir do C, a sequência é…', ['C, D, E, F#, G#, A#', 'C, D, E, F, G, A', 'C, C#, D, D#, E, F', 'C, E, G#, C'], 0, 'De E para F# é 1 tom (passa pelo F), e assim por diante.'),
    q('Quais notas formam o acorde A?', ['Lá, Dó#, Mi', 'Lá, Dó, Mi', 'Lá, Ré, Mi', 'Lá, Si, Dó#'], 0, '1, 3 e 5 de Lá: Lá, Dó#, Mi.'),
    q('O que o m faz no acorde?', ['Desce a 3 meio tom', 'Desce a 1 meio tom', 'Soma uma nota em cima', 'Sobe a 5 meio tom'], 0, 'A = Lá, Dó#, Mi. Am = Lá, Dó, Mi: só a 3 desceu.'),
    q('Qual nota o 7 acrescenta no C7?', ['Lá#', 'Si', 'Sol', 'Ré'], 0, 'Em Dó, a 7ª nota é o Si; voltando meio tom, fica o Lá#.'),
    q('Em Dó, qual nota é o 9?', ['Ré', 'Mi', 'Si', 'Lá'], 0, 'O 9 é o 2 lá em cima: em Dó, é o Ré. O C9 ganha o Ré.'),
  ],
};

const prova = (slug, n, aula, nivel, perguntas) => ({ id: `${slug}-p${n}`, titulo: `Prova ${n}: aula ${aula}, ${nivel}`, aula, nivel, perguntas });
const quatro = (slug, inst, { teoriaAula2 = true } = {}) => [
  prova(slug, 1, 1, 'fácil', [...TEORIA.a1f, ...inst.a1f]),
  prova(slug, 2, 1, 'desafio', [...TEORIA.a1d, ...inst.a1d]),
  prova(slug, 3, 2, 'fácil', [...(teoriaAula2 ? TEORIA.a2f : []), ...inst.a2f]),
  prova(slug, 4, 2, 'desafio', [...(teoriaAula2 ? TEORIA.a2d : []), ...inst.a2d]),
];

export const PROVAS = {
  'Violão': quatro('violao', {
    a1f: [
      q('Qual é a 1ª corda do violão?', ['A mais grossa', 'A mais fina', 'A do meio', 'A corda Lá'], 1, 'Conta-se da mais fina (1ª) para a mais grossa (6ª).'),
      q('Para que servem as tarraxas?', ['Para afinar, esticando ou soltando as cordas', 'Para segurar a correia', 'Para aumentar o som', 'Para dividir as casas'], 0, 'As tarraxas ficam na cabeça e afinam as cordas.'),
      q('Na mão esquerda, qual dedo é o número 3?', ['Indicador', 'Médio', 'Anelar', 'Mínimo'], 2, 'Indicador 1, médio 2, anelar 3, mínimo 4.'),
      q('Na mão direita, a letra “p” é o…', ['Polegar', 'Indicador', 'Médio', 'Anelar'], 0, 'p polegar, i indicador, m médio, a anelar.'),
    ],
    a1d: [
      q('Quais são as cordas soltas, da 6ª para a 1ª?', ['E A D G B E', 'E B G D A E', 'A D G C E A', 'G D A E B E'], 0, 'Mi, Lá, Ré, Sol, Si, Mi: da mais grossa para a mais fina.'),
      q('Qual é a nota da 5ª corda solta?', ['Lá', 'Ré', 'Mi', 'Sol'], 0, 'Da 6ª à 1ª: Mi, Lá, Ré, Sol, Si, Mi. A 5ª é o Lá.'),
      q('Para que servem os trastes?', ['Dividir o braço em casas', 'Afinar as cordas', 'Aumentar o som', 'Prender as cordas no corpo'], 0, 'Os trastes dividem o braço em casas; cada casa é meio tom.'),
      q('Na corda Mi, a casa 3 é…', ['Fá#', 'Sol', 'Sol#', 'Lá'], 1, 'Casa 1 Fá, casa 2 Fá#, casa 3 Sol.'),
    ],
    a2f: [
      q('No violão, andar 1 casa para a frente é…', ['Meio tom para cima (#)', '1 tom para cima', 'Uma oitava', 'Trocar de corda'], 0, '1 casa = meio tom. Para a frente é #, para trás é b.'),
      q('O E7 é…', ['Mi com sétima', 'Mi menor', 'Mi bemol', 'Mi com nona'], 0, 'O 7 soma uma nota em cima do E: Mi com sétima.'),
      q('O C9 é…', ['Dó com nona', 'Dó menor', 'Dó com sétima', 'Dó sustenido'], 0, 'O 9 soma o Ré em cima do C.'),
    ],
    a2d: [
      q('Na corda Lá (5ª), a casa 1 é…', ['Lá#', 'Si', 'Sol#', 'Dó'], 0, 'Uma casa para a frente sobe meio tom: Lá vira Lá#.'),
      q('Do E para o E7, o que muda na mão?', ['Tira o dedo 3 da 4ª corda', 'Põe o dedo 4 na 1ª corda', 'Muda todos os dedos', 'Tira o dedo 1'], 0, 'O E7 é o E sem o dedo 3 na 4ª corda.'),
      q('Do Am para o Am7, o que muda na mão?', ['Tira o dedo 3 da 3ª corda', 'Tira o dedo 1 da 2ª corda', 'Põe o dedo 4 na 1ª corda', 'Muda de casa'], 0, 'O Am7 é o Am sem o dedo 3 na 3ª corda.'),
      q('Para fazer o D4 a partir do D…', ['Troca o dedo 2 pelo dedo 4 na casa 3 da 1ª corda', 'Tira o dedo 3', 'Põe o dedo 1 na 6ª corda', 'Toca todas as cordas soltas'], 0, 'O D4 usa o mínimo (dedo 4) na casa 3 da 1ª corda.'),
    ],
  }),
  'Guitarra': quatro('guitarra', {
    a1f: [
      q('A afinação padrão da guitarra é:', ['Igual à do violão: E A D G B E', 'Igual à do baixo: E A D G', 'D G C F A D', 'E B G D A E'], 0, 'As cordas soltas são iguais às do violão.'),
      q('O que os captadores fazem?', ['Transformam a vibração das cordas em sinal elétrico', 'Afinam as cordas', 'Seguram a palheta', 'Dividem as casas'], 0, 'O sinal vai pelo cabo até o amplificador.'),
      q('Como se segura a palheta?', ['Entre o polegar e o indicador', 'Entre o médio e o anelar', 'Só com o polegar', 'Com a mão fechada'], 0, 'A palheta fica entre o polegar e o indicador.'),
      q('De onde sai o som da guitarra?', ['Do amplificador', 'Do corpo oco', 'Das tarraxas', 'Da palheta'], 0, 'A guitarra tem corpo maciço: o som sai pelo amplificador.'),
    ],
    a1d: [
      q('A 1ª corda da guitarra é…', ['Mi, a mais fina', 'Mi, a mais grossa', 'Lá', 'Si'], 0, 'Da 6ª à 1ª: E A D G B E. A 1ª é o Mi mais fino.'),
      q('Na mão esquerda, qual dedo é o número 3?', ['Indicador', 'Médio', 'Anelar', 'Mínimo'], 2, 'Dedos 1 a 4, como no violão: o 3 é o anelar.'),
      q('Na corda Mi, a casa 2 é…', ['Fá', 'Fá#', 'Sol', 'Sol#'], 1, 'Casa 1 Fá, casa 2 Fá#: cada casa é meio tom.'),
      q('Na 6ª corda, a casa 3 é qual nota?', ['Fá', 'Fá#', 'Sol', 'Lá'], 2, 'Mi solta, Fá, Fá#, Sol: a casa 3 é o Sol.'),
    ],
    a2f: [
      q('Quais notas tem um power chord, como o G5?', ['Só a 1 e a 5', '1, 3 e 5', 'Só a 3', '1, 3, 5 e 7'], 0, 'O 5 é a quinta: G5 tem só a 1 e a 5.'),
      q('O G5 é maior ou menor?', ['Nem maior nem menor', 'Maior', 'Menor', 'Depende da palheta'], 0, 'Sem a 3, o acorde não é maior nem menor.'),
      q('Na guitarra, 1 casa para a frente é…', ['Meio tom para cima (#)', '1 tom para cima', 'Uma oitava', 'Trocar de corda'], 0, '1 casa = meio tom.'),
    ],
    a2d: [
      q('Do G5 para o F#5, a mão…', ['Volta 1 casa', 'Anda 1 casa para a frente', 'Volta 2 casas', 'Troca de corda'], 0, 'F# está meio tom abaixo do G: 1 casa para trás.'),
      q('Do A5 para o A#5, a mão…', ['Anda 1 casa para a frente', 'Volta 1 casa', 'Anda 2 casas', 'Troca de corda'], 0, 'O # sobe meio tom: 1 casa para a frente.'),
      q('Na 6ª corda, onde fica o F#?', ['Casa 2', 'Casa 1', 'Casa 3', 'Casa 4'], 0, 'Mi solta, casa 1 Fá, casa 2 Fá#.'),
      q('Por que o power chord não tem a 3?', ['Para soar nem maior nem menor', 'Porque a guitarra não alcança', 'Porque a 3 é sempre bemol', 'Para afinar mais rápido'], 0, 'A 3 é o que decide maior ou menor; sem ela, sobra a força da 1 e da 5.'),
    ],
  }),
  'Baixo': quatro('baixo', {
    a1f: [
      q('Quantas cordas tem o baixo mais comum?', ['4', '5', '6', '7'], 0, 'O baixo mais comum tem 4 cordas: E A D G.'),
      q('Qual é o papel do baixo na banda?', ['Ligar a bateria aos acordes', 'Fazer só o solo', 'Marcar só o chimbal', 'Afinar a banda'], 0, 'O baixo toca as notas graves que seguram a música, junto com o bumbo.'),
      q('Tocando com os dedos, a mão direita…', ['Alterna o indicador e o médio', 'Usa só o polegar', 'Usa os 5 dedos juntos', 'Fica parada'], 0, 'i e m se revezam; o polegar apoia no captador.'),
      q('Comparado ao violão, o baixo soa…', ['Uma oitava abaixo', 'Igual', 'Mais agudo', 'Uma oitava acima'], 0, 'As cordas do baixo são as 4 mais graves do violão, uma oitava abaixo.'),
    ],
    a1d: [
      q('A afinação do baixo, da mais grossa para a mais fina, é:', ['E A D G', 'G D A E', 'E A D G B E', 'A D G C'], 0, 'Mi, Lá, Ré, Sol.'),
      q('A 1ª corda do baixo, a mais fina, é…', ['Sol', 'Mi', 'Lá', 'Ré'], 0, 'Da 1ª à 4ª: Sol, Ré, Lá, Mi.'),
      q('Na corda Mi, a casa 3 é:', ['Fá#', 'Sol', 'Sol#', 'Lá'], 1, 'Fá, Fá#, Sol: a casa 3 é o Sol.'),
      q('Na corda Mi, a casa 5 é:', ['Sol#', 'Lá', 'Si', 'Ré'], 1, 'Fá, Fá#, Sol, Sol#, Lá: a casa 5 é o Lá, a nota da corda de cima.'),
      q('O baixo anda junto com qual peça da bateria?', ['O bumbo', 'O prato de ataque', 'O chimbal', 'A caixa'], 0, 'Baixo e bumbo seguram o grave juntos.'),
    ],
    a2f: [
      q('Na cifra Am, qual nota o baixo toca?', ['Lá', 'Dó', 'Mi', 'Ré'], 0, 'O m não muda a sua nota: toque a letra, o Lá.'),
      q('Na cifra G7, qual nota o baixo toca?', ['Sol', 'Fá', 'Si', 'Ré'], 0, 'O 7 não muda a sua nota: toque o Sol.'),
      q('No baixo, o que muda a nota que você toca?', ['O # e o b', 'O m', 'O 7', 'O 9'], 0, 'O m, o 7 e o 9 não mudam a sua nota. O # e o b mudam.'),
    ],
    a2d: [
      q('Na cifra F#m, qual nota o baixo toca?', ['Fá#', 'Fá', 'Lá', 'Sol'], 0, 'O # muda a nota; o m não. Toque o Fá#.'),
      q('Na corda Mi, onde fica o Fá#?', ['Casa 2', 'Casa 1', 'Casa 3', 'Casa 4'], 0, 'Mi solta, casa 1 Fá, casa 2 Fá#.'),
      q('Na corda Lá, a casa 1 é…', ['Lá#', 'Si', 'Sol#', 'Dó'], 0, 'Uma casa para a frente sobe meio tom.'),
      q('Na cifra Bb, qual nota o baixo toca?', ['Si bemol', 'Si', 'Lá', 'Dó'], 0, 'O b muda a nota: Si bemol, a mesma casa do Lá#.'),
    ],
  }),
  'Teclado': quatro('teclado', {
    a1f: [
      q('Onde fica o Dó?', ['À esquerda do grupo de 2 teclas pretas', 'À direita do grupo de 3 teclas pretas', 'Em qualquer tecla preta', 'No meio das 3 pretas'], 0, 'O Dó é a branca logo antes das 2 pretas.'),
      q('Qual dedo é o número 1?', ['Polegar', 'Indicador', 'Mínimo', 'Médio'], 0, 'De 1 a 5 nas duas mãos: o 1 é o polegar.'),
      q('Para que serve o pedal de sustain?', ['Segurar as notas soando', 'Mudar o timbre', 'Ligar o teclado', 'Aumentar o volume'], 0, 'Com o sustain, a nota continua soando depois de soltar a tecla.'),
      q('As teclas pretas são…', ['Os sustenidos e bemóis', 'Só os graves', 'Teclas de enfeite', 'As notas Dó'], 0, 'A preta entre Dó e Ré é Dó# ou Ré♭.'),
    ],
    a1d: [
      q('Entre Mi e Fá tem tecla preta?', ['Não', 'Sim, uma', 'Sim, duas', 'Depende do teclado'], 0, 'Mi e Fá, Si e Dó não têm nota no meio.'),
      q('A preta entre Dó e Ré se chama…', ['Dó# ou Ré♭', 'Só Dó#', 'Ré#', 'Si♭'], 0, 'É a mesma tecla com dois nomes.'),
      q('A mão esquerda normalmente faz…', ['Os graves', 'A melodia', 'Só o pedal', 'O timbre'], 0, 'Direita na harmonia, esquerda nos graves.'),
      q('Depois do Si, o Dó volta mais agudo. Isso é…', ['Uma oitava', 'Um tom', 'Um acorde', 'Um bemol'], 0, 'Do Dó até o próximo Dó é uma oitava.'),
    ],
    a2f: [
      q('No teclado, um acorde maior é…', ['4 + 3 teclas', '3 + 4 teclas', '2 + 2 teclas', '5 + 5 teclas'], 0, 'Da 1 até a 3 são 4 teclas; da 3 até a 5, mais 3.'),
      q('E um acorde menor é…', ['3 + 4 teclas', '4 + 3 teclas', '4 + 4 teclas', '2 + 3 teclas'], 0, 'O m desce a 3: fica 3 + 4.'),
      q('Contando as teclas, você conta…', ['As brancas e as pretas', 'Só as brancas', 'Só as pretas', 'Só os Dós'], 0, 'Cada tecla, branca ou preta, é meio tom.'),
    ],
    a2d: [
      q('Quais notas formam o acorde D?', ['Ré, Fá#, Lá', 'Ré, Fá, Lá', 'Ré, Sol, Lá', 'Ré, Fá#, Si'], 0, 'Do Ré, 4 teclas até o Fá# e mais 3 até o Lá.'),
      q('Quais notas formam o acorde E?', ['Mi, Sol#, Si', 'Mi, Sol, Si', 'Mi, Lá, Si', 'Mi, Sol#, Dó'], 0, 'Do Mi, 4 teclas até o Sol# e mais 3 até o Si.'),
      q('Qual nota o A7 ganha em cima do A?', ['Sol', 'Sol#', 'Si', 'Fá#'], 0, 'Em Lá, a 7ª nota é o Sol#; voltando meio tom, fica o Sol.'),
      q('Qual nota o A9 ganha em cima do A?', ['Si', 'Dó#', 'Ré', 'Sol'], 0, 'O 9 é o 2 lá em cima: em Lá, é o Si.'),
    ],
  }),
  'Bateria': quatro('bateria', {
    a1f: [
      q('Qual peça é tocada com o pedal e marca o pulso?', ['Bumbo', 'Caixa', 'Prato de ataque', 'Tom'], 0, 'O bumbo, no pé direito, é o som grave que marca o pulso.'),
      q('A caixa marca quais tempos?', ['O 2 e o 4', 'O 1 e o 3', 'Só o 1', 'Todos'], 0, 'A caixa tem o som seco, nos tempos 2 e 4.'),
      q('Como se segura a baqueta?', ['Polegar e indicador firmam; os outros dedos só abraçam', 'Com a mão toda apertada', 'Só com o mínimo', 'Pela ponta'], 0, 'A pegada é polegar + indicador.'),
      q('A bateria usa…', ['As duas mãos e os dois pés', 'Só as mãos', 'Só os pés', 'Cordas e teclas'], 0, 'Não tem notas nem cordas: são as duas mãos e os dois pés.'),
    ],
    a1d: [
      q('O chimbal é tocado com…', ['A mão direita e o pé esquerdo, que abre e fecha', 'Só o pé direito', 'Só a mão esquerda', 'A vassourinha no bumbo'], 0, 'Dois pratos com pedal: a mão toca e o pé abre e fecha.'),
      q('No destro, a mão esquerda toca…', ['A caixa', 'O bumbo', 'O chimbal', 'O pedal'], 0, 'Mão direita no chimbal, mão esquerda na caixa.'),
      q('Para que serve o prato de ataque?', ['Marcar acentos e finais', 'Marcar o pulso', 'Afinar a caixa', 'Segurar o tempo no lugar do bumbo'], 0, 'O ataque marca os acentos e os finais.'),
      q('Os tons e o surdo aparecem mais nas…', ['Viradas', 'Afinações', 'Pausas', 'Introduções sem ritmo'], 0, 'Tons e surdo fazem as viradas.'),
    ],
    a2f: [
      q('Como é o toque simples?', ['D E D E', 'D D E E', 'D E D D', 'E E D D E'], 0, 'Simples: uma mão de cada vez, direita e esquerda.'),
      q('Como é o toque duplo?', ['D D E E', 'D E D E', 'D D D E', 'E D E D'], 0, 'Duplo: duas batidas com cada mão.'),
      q('Rudimentos são…', ['Os movimentos básicos das mãos', 'As peças da bateria', 'Os pratos', 'As músicas mais fáceis'], 0, 'Toque simples e toque duplo são a base de tudo.'),
      q('Qual peça marca o pulso?', ['O bumbo', 'O prato de ataque', 'O tom', 'A vassourinha'], 0, 'O bumbo, no pé direito, marca o pulso.'),
      q('No destro, qual pé toca o bumbo?', ['O direito', 'O esquerdo', 'Os dois juntos', 'Nenhum: é com a mão'], 0, 'Pé direito no bumbo; o esquerdo abre e fecha o chimbal.'),
      q('A melodia é…', ['O que dá para cantarolar: o solo', 'A batida', 'Os acordes', 'O pulso do bumbo'], 0, 'Melodia é o solo, o riff. A bateria cuida do ritmo.'),
    ],
    a2d: [
      q('Para estudar os rudimentos com o metrônomo, comece…', ['Devagar, num BPM em que você não erra', 'O mais rápido possível', 'Sem metrônomo', 'Em 200 BPM'], 0, 'Como na aula: 60 BPM, e só depois acelere.'),
      q('O que quer dizer BPM?', ['Batidas por minuto', 'Baixo, piano e música', 'Bumbo por música', 'Base para melodia'], 0, 'BPM é a velocidade do metrônomo.'),
      q('Em 60 BPM, o metrônomo bate…', ['1 vez por segundo', '2 vezes por segundo', '1 vez a cada 2 segundos', '60 vezes por segundo'], 0, 'São 60 batidas em 60 segundos: 1 por segundo.'),
      q('O chimbal marca…', ['A divisão dos tempos', 'Só o final da música', 'O pulso no lugar do bumbo', 'A afinação'], 0, 'O chimbal divide os tempos; o bumbo marca o pulso.'),
      q('No toque duplo, cada mão toca…', ['Duas vezes seguidas', 'Uma vez', 'Três vezes', 'Ao mesmo tempo que a outra'], 0, 'D D E E: duas da direita, duas da esquerda.'),
      q('Na banda, a harmonia é…', ['Os acordes, a base', 'A batida', 'O solo', 'O pulso do bumbo'], 0, 'Harmonia são os acordes. A bateria cuida do ritmo.'),
    ],
  }, { teoriaAula2: false }),
};
