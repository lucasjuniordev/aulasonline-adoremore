// Conteúdo da área do aluno: um módulo por instrumento, mais a teoria, que é comum a todos.
// Fica no Worker (e não em public/) para o gabarito das provas não chegar ao navegador.
// Para acrescentar uma aula ou exercício, edite este arquivo (as provas ficam em src/provas.js). Os ids ficam gravados no banco: não troque um id que já está no ar.
//
// Desenhos: { violao: 'x32010' } é um acorde no braço (6ª corda → 1ª; x = não toca, 0 = solta, número = casa),
// { baixo: [[corda, casa], …] } marca notas no baixo, { teclado: ['C4', 'E4', 'G4'] } marca teclas.
import { ico } from './icone.js';
import { PROVAS } from './provas.js';

export const TEORIA = {
  titulo: 'Teoria musical',
  resumo: 'A base de todos os instrumentos: notas, cifras e ritmo.',
  aulas: [
    {
      id: 'teoria-1',
      titulo: 'As 7 notas e as cifras',
      texto: `<p>A música usa 7 notas naturais, que se repetem do grave para o agudo: <b>Dó, Ré, Mi, Fá, Sol, Lá, Si</b>. Depois do Si, volta para o Dó.</p>
<p>Nas músicas da igreja (ou em qualquer outra), os acordes aparecem em <b>cifra</b>: cada nota vira uma letra.</p>
<table class="cifras"><tr><th>C</th><th>D</th><th>E</th><th>F</th><th>G</th><th>A</th><th>B</th></tr><tr><td>Dó</td><td>Ré</td><td>Mi</td><td>Fá</td><td>Sol</td><td>Lá</td><td>Si</td></tr></table>
<p>A letra sozinha é um acorde <b>maior</b> (G = Sol maior). Com <b>m</b> depois, é <b>menor</b> (Am = Lá menor). Um <b>7</b> acrescenta uma nota que dá tensão (G7 = Sol com sétima).</p>`,
      exercicios: [
        { id: 'teoria-1-cifras', titulo: 'Decore as cifras', como: 'Fale em voz alta, sem olhar: C, D, E, F, G, A, B, dizendo a nota de cada letra. Depois faça de trás para frente.' },
        { id: 'teoria-1-musica', titulo: 'Leia uma cifra de verdade', como: 'Abra a cifra de um louvor (ou de qualquer outra música) que você conhece e diga o nome de cada acorde em português. Exemplo: "Em" é Mi menor.' },
      ],
    },
    {
      id: 'teoria-2',
      titulo: 'Tempo, compasso e metrônomo',
      texto: `<p>A música tem um pulso, como o coração: o <b>tempo</b>. Os tempos se juntam em grupos, os <b>compassos</b>. Quase todo louvor (e quase toda música popular) é em <b>4/4</b>: cada compasso tem 4 tempos, e contamos "1, 2, 3, 4".</p>
<p>As figuras dizem quanto cada som dura em 4/4:</p>
<ul><li><b>Semibreve:</b> 4 tempos</li><li><b>Mínima:</b> 2 tempos</li><li><b>Semínima:</b> 1 tempo</li><li><b>Colcheia:</b> meio tempo. Contamos "1 e 2 e 3 e 4 e".</li></ul>
<p>O <b>metrônomo</b> marca o tempo num número de <b>BPM</b> (batidas por minuto). Estude devagar, num BPM em que você não erra, e só depois acelere.</p>`,
      exercicios: [
        { id: 'teoria-2-palmas', titulo: 'Palmas com o metrônomo', como: 'Ligue o metrônomo em 60 BPM (está em Ferramentas). Bata 1 palma por clique durante 1 minuto, contando "1, 2, 3, 4".' },
        { id: 'teoria-2-colcheias', titulo: 'Colcheias', como: 'Ainda em 60 BPM, bata 2 palmas por clique, contando "1 e 2 e 3 e 4 e". As palmas precisam ficar iguais.' },
      ],
    },
    {
      id: 'teoria-3',
      titulo: 'Escala cromática e os números das cifras',
      texto: `<p>A <b>escala cromática</b> tem os <b>12 sons</b> da música, de meio em meio tom: <b>C, C#, D, D#, E, F, F#, G, G#, A, A#, B</b>, e o C volta.</p>
<p>No caderno, ligue as notas com um sinal: <b>◡ meio tom</b> (vizinhas), <b>V 1 tom</b> (pula uma) e <b>Λ mais de 1 tom</b>.</p>
<p>Todo acorde nasce da <b>tríade</b>: as notas 1, 3 e 5 contando a partir da letra (C = Dó, Mi, Sol). O <b>m</b> desce a 3 meio tom. O <b>7</b> e o <b>9</b> só somam uma nota em cima.</p>`,
      exercicios: [
        { id: 'teoria-3-cromatica', titulo: 'Escreva a escala cromática', como: 'No caderno, escreva as 12 notas subindo com #: C, C#, D, D#, E, F, F#, G, G#, A, A#, B, e o C de novo. Depois, descendo com b: C, B, Bb, A, Ab, G, Gb, F, E, Eb, D, Db, C.' },
        { id: 'teoria-3-ligar', titulo: 'Ligue com ◡, V e Λ', como: 'Na escala que você escreveu, ligue cada nota à vizinha com ◡ (meio tom). Numa linha nova, ande de 1 em 1 tom e ligue com V: C, D, E, F#, G#, A#, C. Por último, de 2 em 2 tons, com Λ: C, E, G#, C.' },
        { id: 'teoria-3-cifra', titulo: 'Os números numa cifra de verdade', como: 'Abra a cifra de um louvor e circule cada #, b, m, 7 e 9. Diga em voz alta o que cada um quer dizer: Bb é Si bemol, F#m é Fá sustenido menor, Am7 é Lá menor com sétima.' },
      ],
    },
    {
      id: 'teoria-4',
      titulo: 'Desafios: juntando as aulas 1 e 2',
      texto: `<p>Nada de assunto novo: aqui você usa tudo junto. Faça no caderno <b>antes</b> de abrir o Ver e ouvir, que mostra a resposta.</p>
<p><b>Para lembrar:</b> maior = 4 + 3 meios tons, menor = 3 + 4. O 7 está 1 tom abaixo da tônica e o 9, 1 tom acima.</p>`,
      exercicios: [
        { id: 'teoria-4-raiox', titulo: 'Monte o F#m7 em 4 passos', como: 'No caderno, escreva as notas de cada passo: a tônica, a tríade maior (F#), a menor (F#m) e a com sétima (F#m7). Depois faça sozinho o C#m7.' },
        { id: 'teoria-4-detetive', titulo: 'Detetive de acordes', como: 'Descubra a cifra pelas notas (a primeira é a tônica): (1) Ré, Fá#, Lá, Dó; (2) Mi, Sol, Si, Ré; (3) Dó, Mi, Sol, Ré; (4) Fá#, Lá, Dó#. Escreva as 4 respostas e só então confira.' },
        { id: 'teoria-4-subir', titulo: 'Suba a música 1 tom', como: 'Escreva D, A, Bm e G. Embaixo, suba cada letra 1 tom, sem mexer no m. Confira no Ver e ouvir. Depois faça o mesmo com a cifra de um louvor que você conhece.' },
      ],
    },
  ],
};

// Afinação padrão das cordas soltas, da mais grossa para a mais fina (o afinador usa).
const CORDAS_6 = [['E2', 'Mi', '6ª'], ['A2', 'Lá', '5ª'], ['D3', 'Ré', '4ª'], ['G3', 'Sol', '3ª'], ['B3', 'Si', '2ª'], ['E4', 'Mi', '1ª']];
const CORDAS_BAIXO = [['E1', 'Mi', '4ª'], ['A1', 'Lá', '3ª'], ['D2', 'Ré', '2ª'], ['G2', 'Sol', '1ª']];

const ACORDES_VIOLAO = [
  ['Em', 'Mi menor', '022000'], ['Am', 'Lá menor', 'x02210'], ['C', 'Dó maior', 'x32010'], ['G', 'Sol maior', '320003'],
  ['D', 'Ré maior', 'xx0232'], ['E', 'Mi maior', '022100'], ['A', 'Lá maior', 'x02220'], ['Dm', 'Ré menor', 'xx0231'],
  // aula 2 (05/12): os números das cifras
  ['E7', 'Mi com sétima', '020100'], ['A7', 'Lá com sétima', 'x02020'], ['Am7', 'Lá menor com sétima', 'x02010'], ['C9', 'Dó com nona', 'x32030'], ['D4', 'Ré com quarta', 'xx0233'],
];

// Tônica de cada acorde no baixo: [corda, casa], corda 4 = Mi grave.
export const TONICA_BAIXO = { C: [3, 3], D: [3, 5], E: [4, 0], Em: [4, 0], F: [4, 1], G: [4, 3], A: [3, 0], Am: [3, 0], Dm: [3, 5] };

export const MODULOS = {
  'Violão': {
    slug: 'violao', img: '/img/violao.webp',
    resumo: 'Do jeito de segurar à primeira música com 4 acordes.',
    cordas: CORDAS_6, acordes: ACORDES_VIOLAO, ferramentas: ['afinador', 'metronomo', 'acordes', 'notas'],
    aulas: [
      {
        id: 'violao-1',
        titulo: 'Conhecendo o violão',
        texto: `<p>O violão tem <b>6 cordas</b>. Contamos da mais fina para a mais grossa: a <b>1ª corda</b> é a mais fina, embaixo, e a <b>6ª</b> é a mais grossa, em cima.</p>
<p>Soltas, da 6ª para a 1ª, elas são <b>Mi, Lá, Ré, Sol, Si, Mi</b> (E A D G B E). Uma frase ajuda a lembrar: “<i>Eu Amo Deus, Graças, Bendito Eterno</i>”.</p>
<p>Os ferros no braço são os <b>trastes</b>. O espaço entre eles é a <b>casa</b>. Aperte a corda logo atrás do traste, com a ponta do dedo, para o som sair limpo.</p>
<p>Os dedos da mão do braço têm número: <b>1</b> indicador, <b>2</b> médio, <b>3</b> anelar, <b>4</b> mínimo.</p>`,
        exercicios: [
          { id: 'violao-1-postura', titulo: 'Postura', como: 'Sente na ponta da cadeira, costas retas, o violão apoiado na perna. O braço do violão fica um pouco para cima. Fique assim 5 minutos sem tocar, só se acostumando.' },
          { id: 'violao-1-afinar', titulo: 'Afine o violão', como: 'Abra o Afinador em Ferramentas e afine as 6 cordas, da 6ª para a 1ª. A mão direita toca a corda solta e a esquerda gira a tarraxa, devagar, até o ponteiro ficar no centro.' },
          { id: 'violao-1-aranha', titulo: 'Exercício 1-2-3-4', como: 'Mão esquerda: na 6ª corda, toque a casa 1 com o dedo 1 (indicador), a 2 com o 2 (médio), a 3 com o 3 (anelar) e a 4 com o 4 (mínimo). Mão direita: alterne i e m (indicador e médio). Repita em cada corda até a 1ª, com o metrônomo em 60 BPM, uma nota por clique.' },
        ],
      },
      {
        id: 'violao-2',
        titulo: 'Primeiros acordes: Em e Am',
        texto: `<p>Um acorde é um grupo de notas tocadas juntas. Os dois mais fáceis para começar são o <b>Em</b> e o <b>Am</b>.</p>
<p>No desenho, cada linha vertical é uma corda (a 6ª à esquerda), as bolinhas pretas são os dedos (a casa onde apertar), o círculo vazio <b>○</b> em cima é corda solta e <b>×</b> é corda que não toca.</p>`,
        desenhos: [{ violao: '022000', nome: 'Em' }, { violao: 'x02210', nome: 'Am' }],
        exercicios: [
          { id: 'violao-2-em', acordes: ['Em'], titulo: 'Monte o Em', como: 'Mão esquerda: dedos 2 (médio) e 3 (anelar) na casa 2 das cordas 5 e 4. Mão direita: toque corda por corda; todas precisam soar limpas. Se uma abafar, ajeite o dedo.' },
          { id: 'violao-2-am', acordes: ['Am'], titulo: 'Monte o Am', como: 'Mão esquerda: dedo 1 (indicador) na casa 1 da 2ª corda, dedos 2 (médio) e 3 (anelar) na casa 2 das cordas 4 e 3. Mão direita: não toque a 6ª corda.' },
          { id: 'violao-2-troca', acordes: ['Em', 'Am'], titulo: 'Troca Em ↔ Am', como: 'Metrônomo em 60 BPM. A mão esquerda troca entre Em e Am, e a mão direita faz 4 batidas para baixo em cada um, sem parar. Quando ficar fácil, suba para 70.' },
        ],
      },
      {
        id: 'violao-3',
        titulo: 'G, D e C: a primeira música',
        texto: `<p>Com <b>G, D, Em e C</b> dá para tocar muitos louvores (e muitas outras músicas). Essa sequência aparece em centenas de músicas.</p>`,
        desenhos: [{ violao: '320003', nome: 'G' }, { violao: 'xx0232', nome: 'D' }, { violao: 'x32010', nome: 'C' }],
        exercicios: [
          { id: 'violao-3-acordes', acordes: ['G', 'D', 'C'], titulo: 'Monte G, D e C', como: 'Mão esquerda: monte cada acorde com os dedos do desenho. Mão direita: toque corda por corda, como no Em. No D, toque só as 4 cordas mais finas.' },
          { id: 'violao-3-sequencia', acordes: ['G', 'D', 'Em', 'C'], titulo: 'Sequência G, D, Em e C', como: 'A mão esquerda troca os acordes e a mão direita faz 4 batidas para baixo em cada um, metrônomo em 60 BPM, 5 vezes seguidas. O segredo é já ir pensando no próximo acorde.' },
        ],
      },
      {
        id: 'violao-4',
        titulo: 'Os números no violão: 7, 9 e 4',
        texto: `<p>O número da cifra põe uma nota a mais no acorde. Compare cada par: o desenho quase não muda, mas o som muda.</p>
<p><b>E → E7</b> e <b>A → A7</b>: o 7 soma uma nota. <b>Am → Am7</b>: o mesmo, no menor. <b>C9</b>: o C com a nona (o Ré). <b>D4 → D</b>: o 4 entra no lugar da 3ª e "pede" para voltar ao D.</p>`,
        desenhos: [{ violao: '020100', nome: 'E7' }, { violao: 'x02020', nome: 'A7' }, { violao: 'x02010', nome: 'Am7' }, { violao: 'x32030', nome: 'C9' }, { violao: 'xx0233', nome: 'D4' }],
        exercicios: [
          { id: 'violao-4-sete', acordes: ['E', 'E7', 'A', 'A7'], titulo: 'E → E7 e A → A7', como: 'Mão esquerda: monte o E e depois o E7 (tire o dedo 3 da 4ª corda). Do A para o A7, tire o dedo 2 da 3ª corda. Mão direita: 4 batidas para baixo em cada um, dizendo o nome: "Mi", "Mi com sétima".' },
          { id: 'violao-4-menor', acordes: ['Am', 'Am7', 'C', 'C9'], titulo: 'Am → Am7 e C → C9', como: 'Mão esquerda: do Am para o Am7, tire o dedo 3 da 3ª corda. Do C para o C9, tire o dedo 1 e ponha o dedo 4 (mínimo) na casa 3 da 2ª corda. Mão direita: 4 batidas para baixo em cada um, dizendo o nome.' },
          { id: 'violao-4-quatro', acordes: ['D4', 'D'], titulo: 'D4 → D', como: 'Mão esquerda: monte o D e troque o dedo 2 pelo dedo 4 (mínimo) na casa 3 da 1ª corda: isso é o D4. Volte o dedo 2 para a casa 2 e o D está de novo. Mão direita: 2 batidas em cada um e escute o "suspense" voltando para casa.' },
        ],
      },
      {
        id: 'violao-5',
        titulo: 'Desafios no violão',
        texto: `<p>Os mesmos acordes que você já conhece, agora em sequência e mudando de altura. <b>Subir 1 tom</b> é trocar cada letra pela que está 1 tom acima (2 casas no braço).</p>`,
        exercicios: [
          { id: 'violao-5-corda', titulo: 'A tríade numa corda só', como: 'Mão esquerda: na 6ª corda (Mi), toque a 1 (solta, Mi), a 3 (casa 4, Sol#) e a 5 (casa 7, Si): é o E desmontado. Repita com a 3 na casa 3 (Sol): virou Em. Mão direita: alterne i e m (indicador e médio). Diga o número e a nota.' },
          { id: 'violao-5-subir', acordes: ['G', 'C', 'D', 'A', 'E'], titulo: 'G, C, D e 1 tom acima', como: 'Metrônomo em 60 BPM. Mão esquerda: toque G, C e D e, sem parar, os mesmos 3 acordes 1 tom acima (descubra quais são antes de ouvir). Mão direita: 4 batidas para baixo em cada um.' },
          { id: 'violao-5-numeros', acordes: ['Am7', 'D4', 'D', 'G'], titulo: 'Am7 → D4 → D → G sem parar', como: 'Metrônomo em 70 BPM. Mão esquerda: Am7 por 4 tempos, D4 por 2, D por 2 e G por 4. Mão direita: 1 batida por tempo, para baixo. Repita 4 vezes sem parar na troca.' },
        ],
      },
    ],
    provas: PROVAS['Violão'],
  },

  'Guitarra': {
    slug: 'guitarra', img: '/img/guitarra.webp',
    resumo: 'Palheta, palhetada alternada e power chords.',
    cordas: CORDAS_6, acordes: [['E5', 'Mi com quinta', '02xxxx'], ['F#5', 'Fá sustenido com quinta', '24xxxx'], ['G5', 'Sol com quinta', '35xxxx'], ['A5', 'Lá com quinta', '57xxxx'], ['A#5', 'Lá sustenido com quinta', 'x13xxx'], ...ACORDES_VIOLAO], ferramentas: ['afinador', 'metronomo', 'acordes', 'notas'],
    aulas: [
      {
        id: 'guitarra-1',
        titulo: 'Guitarra, palheta e amplificador',
        texto: `<p>A guitarra tem a mesma afinação do violão: da 6ª (mais grossa) para a 1ª (mais fina), <b>Mi, Lá, Ré, Sol, Si, Mi</b>.</p>
<p>O som dela vem do <b>amplificador</b>. Comece sempre com o volume do amplificador baixo e só depois ligue o cabo e aumente.</p>
<p>Segure a <b>palheta</b> entre o polegar e a lateral do indicador, deixando só a pontinha para fora. A <b>palhetada alternada</b> é tocar para baixo e para cima, sem parar: ${[0, 1, 0, 1].map((k) => ico(k ? 'para-cima' : 'para-baixo')).join(' ')}.</p>`,
        exercicios: [
          { id: 'guitarra-1-afinar', titulo: 'Afine a guitarra', como: 'Use o Afinador em Ferramentas, corda por corda, da 6ª para a 1ª. A mão direita toca a corda solta e a esquerda gira a tarraxa.' },
          { id: 'guitarra-1-alternada', titulo: 'Palhetada alternada', como: 'Mão direita, com a palheta: na 6ª corda solta, toque ↓ ↑ ↓ ↑ com o metrônomo em 60 BPM, 2 notas por clique. Depois em cada corda.' },
          { id: 'guitarra-1-aranha', titulo: '1-2-3-4 com palhetada alternada', como: 'Mão esquerda: casas 1, 2, 3 e 4 com os dedos 1 a 4 (indicador, médio, anelar e mínimo), em todas as cordas. Mão direita: palheta alternada, para baixo e para cima. Comece em 60 BPM.' },
        ],
      },
      {
        id: 'guitarra-2',
        titulo: 'Power chords',
        texto: `<p>O <b>power chord</b> (o "5" da cifra, como G5) tem só duas notas: a <b>tônica</b> e a <b>quinta</b>. É o acorde mais usado na guitarra com distorção.</p>
<p>Na 6ª corda, o dedo 1 marca a nota (casa 3 = Sol, casa 5 = Lá) e o dedo 3 vai duas casas à frente, na 5ª corda. O mesmo desenho anda pelo braço.</p>`,
        desenhos: [{ violao: '02xxxx', nome: 'E5' }, { violao: '35xxxx', nome: 'G5' }, { violao: '57xxxx', nome: 'A5' }],
        exercicios: [
          { id: 'guitarra-2-desenho', acordes: ['G5', 'A5'], titulo: 'Monte o G5 e o A5', como: 'Mão esquerda: dedo 1 (indicador) na 6ª corda e dedo 3 (anelar) na 5ª, duas casas à frente. Mão direita: toque só essas 2 cordas. Abafe as outras encostando de leve os dedos que sobram.' },
          { id: 'guitarra-2-riff', acordes: ['G5', 'A5', 'E5'], titulo: 'Riff G5, A5 e E5', como: 'Mão direita: 4 palhetadas para baixo em cada um, metrônomo em 70 BPM. Mão esquerda: mantenha o formato (dedos 1 e 3) ao deslizar.' },
        ],
      },
      {
        id: 'guitarra-3',
        titulo: 'Sustenido, bemol e o 7 na guitarra',
        texto: `<p>Uma casa para a frente é <b>#</b>, uma para trás é <b>♭</b>. O power chord anda junto: <b>G5</b> uma casa para trás vira <b>F#5</b>, e <b>A5</b> uma casa para a frente vira <b>A#5</b> (Lá sustenido).</p>
<p>O <b>5 do G5 é a quinta</b>: o power chord é só a 1 e a 5, sem a 3. Por isso ele não é nem maior nem menor.</p>`,
        desenhos: [{ violao: '24xxxx', nome: 'F#5' }, { violao: 'x13xxx', nome: 'A#5' }, { violao: '020100', nome: 'E7' }],
        exercicios: [
          { id: 'guitarra-3-sustenido', acordes: ['G5', 'F#5', 'E5'], titulo: 'G5 → F#5 → E5', como: 'Mão esquerda: o mesmo desenho (dedos 1 e 3) descendo pelo braço: casa 3, casa 2 e a corda solta. Mão direita: 4 palhetadas para baixo em cada um, metrônomo em 70 BPM, dizendo o nome.' },
          { id: 'guitarra-3-bemol', acordes: ['A5', 'A#5'], titulo: 'A5 → A#5', como: 'Mão esquerda: A5 na 6ª corda (casa 5) e A#5 na 5ª corda (casa 1, dedo 1, e casa 3 da 4ª, dedo 3). Mão direita: 4 palhetadas em cada um. A#5 se lê "Lá sustenido com quinta" (em algumas cifras aparece como Bb5).' },
          { id: 'guitarra-3-sete', acordes: ['E', 'E7', 'A', 'A7'], titulo: 'E → E7 e A → A7', como: 'Mão esquerda: monte o E e depois o E7 (tire o dedo 3 da 4ª corda). Do A para o A7, tire o dedo 2 da 3ª corda. Mão direita: 4 palhetadas para baixo em cada um, dizendo o nome.' },
        ],
      },
      {
        id: 'guitarra-4',
        titulo: 'Desafios na guitarra',
        texto: `<p>O que você já sabe, agora mudando de altura. <b>1 tom = 2 casas</b>: o desenho do power chord anda inteiro, sem mudar.</p>`,
        exercicios: [
          { id: 'guitarra-4-corda', titulo: 'A tríade numa corda só', como: 'Mão esquerda: na 6ª corda (Mi), toque a 1 (solta, Mi), a 3 (casa 4, Sol#) e a 5 (casa 7, Si): é o E desmontado. Repita com a 3 na casa 3 (Sol): virou Em. Mão direita: palheta alternada, para baixo e para cima. Diga o número e a nota.' },
          { id: 'guitarra-4-subir', acordes: ['E5', 'G5', 'F#5', 'A5'], titulo: 'E5, G5 e 1 tom acima', como: 'Metrônomo em 80 BPM. Mão esquerda: E5 e G5 e, sem parar, os mesmos 2 power chords 1 tom acima (descubra quais são antes de ouvir). Mão direita: 4 palhetadas para baixo em cada um.' },
          { id: 'guitarra-4-numeros', acordes: ['Am7', 'D4', 'D', 'G'], titulo: 'Am7 → D4 → D → G sem parar', como: 'Metrônomo em 70 BPM. Mão esquerda: Am7 por 4 tempos, D4 por 2, D por 2 e G por 4. Mão direita: 1 palhetada por tempo, para baixo. Repita 4 vezes sem parar na troca.' },
        ],
      },
    ],
    provas: PROVAS['Guitarra'],
  },

  'Baixo': {
    slug: 'baixo', img: '/img/baixo.webp',
    resumo: 'Dedilhado, notas no braço e a tônica dos acordes.',
    cordas: CORDAS_BAIXO, ferramentas: ['afinador', 'metronomo', 'notas'],
    aulas: [
      {
        id: 'baixo-1',
        titulo: 'Conhecendo o baixo',
        texto: `<p>O baixo tem <b>4 cordas</b>: da mais grossa para a mais fina, <b>Mi, Lá, Ré, Sol</b> (E A D G). São as mesmas notas das 4 cordas graves do violão, uma oitava abaixo.</p>
<p>O baixo liga o <b>ritmo</b> (bateria) à <b>harmonia</b> (acordes). Na maior parte do tempo, ele toca a <b>tônica</b>: a nota que dá nome ao acorde.</p>
<p>Toque com os dedos <b>indicador e médio</b>, alternando, com o polegar apoiado no captador.</p>`,
        exercicios: [
          { id: 'baixo-1-afinar', titulo: 'Afine o baixo', como: 'Use o Afinador em Ferramentas, corda por corda: Mi, Lá, Ré, Sol. A mão direita toca a corda solta e a esquerda gira a tarraxa.' },
          { id: 'baixo-1-dedilhado', titulo: 'Dedilhado alternado', como: 'Mão direita: na corda Mi solta, alterne indicador (i) e médio (m), uma nota por clique, metrônomo em 60 BPM. Depois nas outras cordas.' },
          { id: 'baixo-1-aranha', titulo: '1-2-3-4 no baixo', como: 'Mão esquerda: casas 1 a 4 com os dedos 1 a 4 (indicador, médio, anelar e mínimo), em cada corda. Se a mão abrir demais, use 1-2-4 nas casas 1, 2 e 3. Mão direita: alterne indicador e médio.' },
        ],
      },
      {
        id: 'baixo-2',
        titulo: 'Tônicas de G, D, Em e C',
        texto: `<p>Para acompanhar a sequência <b>G, D, Em e C</b>, toque a tônica de cada acorde:</p>
<ul><li><b>G (Sol):</b> corda Mi, casa 3</li><li><b>D (Ré):</b> corda Lá, casa 5 (ou corda Ré solta)</li><li><b>Em (Mi):</b> corda Mi solta</li><li><b>C (Dó):</b> corda Lá, casa 3</li></ul>`,
        desenhos: [{ baixo: [[4, 3]], nome: 'G' }, { baixo: [[3, 5]], nome: 'D' }, { baixo: [[4, 0]], nome: 'Em' }, { baixo: [[3, 3]], nome: 'C' }],
        exercicios: [
          { id: 'baixo-2-notas', acordes: ['G', 'D', 'Em', 'C'], titulo: 'Ache as 4 notas', como: 'A mão esquerda vai aos lugares da lista: Sol, Ré, Mi e Dó. A mão direita toca cada nota, e você diz o nome dela.' },
          { id: 'baixo-2-sequencia', acordes: ['G', 'D', 'Em', 'C'], titulo: 'Acompanhe G, D, Em e C', como: 'Mão direita: 4 notas por acorde, uma por clique, alternando indicador e médio, metrônomo em 70 BPM. A mão esquerda pula para a nota do próximo acorde. Repita a sequência 5 vezes sem parar.' },
        ],
      },
      {
        id: 'baixo-3',
        titulo: 'Sustenido e bemol no braço',
        texto: `<p>No baixo você toca a <b>letra</b> da cifra. O m, o 7 e o 9 não mudam a sua nota: em Am7, você toca Lá. Já o <b>#</b> muda: em F#m, você toca Fá#.</p>
<p>Uma casa para a frente é <b>#</b>, uma para trás é <b>♭</b>.</p>`,
        exercicios: [
          { id: 'baixo-3-cromatica', titulo: 'Meio em meio tom na corda Mi', como: 'Mão esquerda: na corda Mi, suba casa por casa, da solta até a casa 5: Mi, Fá, Fá#, Sol, Sol#, Lá. Cada casa é meio tom. Mão direita: alterne indicador e médio, dizendo o nome de cada nota.' },
          { id: 'baixo-3-acidentes', titulo: 'Ache Fá#, Lá#, Dó# e Ré#', como: 'Mão esquerda: Fá# na corda Mi (casa 2), Lá# na corda Lá (casa 1), Dó# na corda Lá (casa 4) e Ré# na corda Ré (casa 1). Mão direita: toque cada uma dizendo o nome.' },
        ],
      },
      {
        id: 'baixo-4',
        titulo: 'Desafios no baixo',
        texto: `<p>Ler a letra rápido, achar a 3 e a 5 e mudar a música de altura. <b>1 tom = 2 casas</b>: o desenho anda inteiro.</p>`,
        exercicios: [
          { id: 'baixo-4-letras', titulo: 'Leia F#m7, Bm, E7 e A9', como: 'Metrônomo em 70 BPM. Mão esquerda: toque só a letra de cada cifra, sem cair na pegadinha do m, do 7 e do 9. Mão direita: 4 notas por acorde, alternando indicador e médio.' },
          { id: 'baixo-4-triade', titulo: 'A 1, a 3 e a 5 do A e do Am', como: 'Mão esquerda: no A, toque Lá (corda Lá solta), Dó# (corda Lá, casa 4) e Mi (corda Ré, casa 2). No Am, a 3 desce para o Dó (corda Lá, casa 3). Mão direita: alterne indicador e médio, dizendo o número e a nota.' },
          { id: 'baixo-4-subir', titulo: 'G, C, D e 1 tom acima', como: 'Metrônomo em 70 BPM. Mão esquerda: Sol (corda Mi, casa 3), Dó (corda Lá, casa 3) e Ré (corda Lá, casa 5). Depois, o mesmo desenho 2 casas à frente: diga o nome das 3 notas novas. Mão direita: 4 notas em cada uma.' },
        ],
      },
    ],
    provas: PROVAS['Baixo'],
  },

  'Teclado': {
    slug: 'teclado', img: '/img/teclado.webp',
    resumo: 'Notas no teclado, escala de Dó e os primeiros acordes.',
    ferramentas: ['teclado', 'metronomo', 'acordes-teclado'],
    acordesTeclado: [['C', 'Dó maior', ['C4', 'E4', 'G4']], ['F', 'Fá maior', ['F4', 'A4', 'C5']], ['G', 'Sol maior', ['G4', 'B4', 'D5']], ['Am', 'Lá menor', ['A4', 'C5', 'E5']], ['Dm', 'Ré menor', ['D4', 'F4', 'A4']], ['Em', 'Mi menor', ['E4', 'G4', 'B4']],
      ['D', 'Ré maior', ['D4', 'F#4', 'A4']], ['E', 'Mi maior', ['E4', 'G#4', 'B4']], ['A', 'Lá maior', ['A4', 'C#5', 'E5']],
      ['A7', 'Lá com sétima', ['A4', 'C#5', 'E5', 'G5']], ['A9', 'Lá com nona', ['A4', 'C#5', 'E5', 'B5']], ['C7', 'Dó com sétima', ['C4', 'E4', 'G4', 'A#4']],
      // aula 3 (12/12): os dos desafios
      ['B', 'Si maior', ['B4', 'D#5', 'F#5']], ['Bm', 'Si menor', ['B4', 'D5', 'F#5']], ['F#m', 'Fá sustenido menor', ['F#4', 'A4', 'C#5']], ['C#m', 'Dó sustenido menor', ['C#4', 'E4', 'G#4']],
      ['D7', 'Ré com sétima', ['D4', 'F#4', 'A4', 'C5']], ['C9', 'Dó com nona', ['C4', 'E4', 'G4', 'D5']], ['Am7', 'Lá menor com sétima', ['A4', 'C5', 'E5', 'G5']], ['Em7', 'Mi menor com sétima', ['E4', 'G4', 'B4', 'D5']]],
    aulas: [
      {
        id: 'teclado-1',
        titulo: 'Achando as notas',
        texto: `<p>As teclas pretas vêm em grupos de <b>2</b> e de <b>3</b>. O <b>Dó</b> é a tecla branca logo à esquerda de cada grupo de 2 pretas. A partir dele, as brancas seguem <b>Dó, Ré, Mi, Fá, Sol, Lá, Si</b>.</p>
<p>O Dó mais perto do meio do teclado é o <b>Dó central</b>: sua referência.</p>
<p>Os dedos têm número nas duas mãos: <b>1</b> é o polegar, <b>5</b> é o mínimo.</p>`,
        desenhos: [{ teclado: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'], nome: 'Dó a Si' }],
        exercicios: [
          { id: 'teclado-1-dos', titulo: 'Ache todos os Dós', como: 'Mão direita: toque todos os Dós do teclado, do mais grave ao mais agudo (o Dó fica à esquerda do grupo de 2 pretas). Depois faça o mesmo com os Fás (à esquerda do grupo de 3 pretas).' },
          { id: 'teclado-1-cinco', titulo: '5 dedos', como: 'Mão direita no Dó central: dedo 1 (polegar) no Dó, 2 (indicador) no Ré, 3 (médio) no Mi, 4 (anelar) no Fá e 5 (mínimo) no Sol. Suba e desça devagar com o metrônomo em 60 BPM.' },
        ],
      },
      {
        id: 'teclado-2',
        titulo: 'Escala de Dó maior',
        texto: `<p>A escala de Dó maior usa só as teclas brancas, de um Dó ao próximo.</p>
<p><b>Mão direita, subindo:</b> 1-2-3 (Dó, Ré, Mi), o polegar passa por baixo, e 1-2-3-4-5 (Fá, Sol, Lá, Si, Dó).</p>
<p><b>Mão esquerda, subindo:</b> 5-4-3-2-1 (Dó a Sol), o dedo 3 passa por cima, e 3-2-1 (Lá, Si, Dó).</p>`,
        exercicios: [
          { id: 'teclado-2-md', titulo: 'Escala com a mão direita', como: 'Mão direita, do Dó central ao Dó de cima, com os dedos 1 2 3, 1 2 3 4 5: no Fá, o polegar passa por baixo sem levantar a mão. Suba e desça 5 vezes, metrônomo em 60 BPM, uma nota por clique.' },
          { id: 'teclado-2-me', titulo: 'Escala com a mão esquerda', como: 'Mão esquerda, uma oitava abaixo, com os dedos 5 4 3 2 1, 3 2 1: no Lá, o dedo 3 (médio) passa por cima do polegar. Suba e desça 5 vezes. Ela costuma ser mais lenta: tudo bem.' },
        ],
      },
      {
        id: 'teclado-3',
        titulo: 'Acordes C, F, G e Am',
        texto: `<p>Um acorde básico tem 3 notas, pulando uma tecla branca entre elas. Use os dedos <b>1, 3 e 5</b> da mão direita.</p>`,
        desenhos: [{ teclado: ['C4', 'E4', 'G4'], nome: 'C' }, { teclado: ['F4', 'A4', 'C5'], nome: 'F' }, { teclado: ['G4', 'B4', 'D5'], nome: 'G' }, { teclado: ['A4', 'C5', 'E5'], nome: 'Am' }],
        exercicios: [
          { id: 'teclado-3-acordes', acordes: ['C', 'F', 'G', 'Am'], titulo: 'Monte os 4 acordes', como: 'Mão direita: toque C, F, G e Am com os dedos 1, 3 e 5 (polegar, médio e mínimo). As 3 notas precisam soar juntas.' },
          { id: 'teclado-3-sequencia', acordes: ['C', 'G', 'Am', 'F'], titulo: 'Sequência C, G, Am e F', como: '4 tempos em cada acorde, metrônomo em 60 BPM. A mão direita toca o acorde com os dedos 1, 3 e 5. A mão esquerda toca só a tônica (a nota do nome) uma oitava abaixo, com o dedo 5 (mínimo).' },
        ],
      },
      {
        id: 'teclado-4',
        titulo: 'Contando teclas: tríades e números',
        texto: `<p>Conte as teclas <b>uma por uma, pretas também</b>: cada passo é meio tom. Do Dó, ande 4 e chegue no Mi; do Mi, ande 3 e chegue no Sol. <b>Maior = 4 + 3.</b> <b>Menor = 3 + 4.</b></p>
<p>O <b>7</b>: conte até a 7ª nota e volte meio tom (em Lá, o Sol; em Dó, o Lá#). O <b>9</b> é a 2ª nota, uma oitava acima (em Lá, o Si de cima).</p>`,
        exercicios: [
          { id: 'teclado-4-pretas', acordes: ['D', 'E', 'A'], titulo: 'D, E e A: com tecla preta', como: 'Mão direita, dedos 1, 3 e 5 (polegar, médio e mínimo): conte 4 + 3 a partir de Ré, de Mi e de Lá. A nota do meio cai numa tecla preta: Fá#, Sol# e Dó#.' },
          { id: 'teclado-4-numeros', acordes: ['A', 'Am', 'A7', 'A9'], titulo: 'A, Am, A7 e A9', como: 'Mão direita: monte o A (Lá, Dó#, Mi) com os dedos 1, 3 e 5. Para o Am, desça o Dó# meio tom: vira Dó. Volte ao A e some o Sol (A7, dedos 1, 2, 3 e 5). Depois troque o Sol pelo Si de cima (A9). Diga o nome de cada um.' },
        ],
      },
      {
        id: 'teclado-5',
        titulo: 'Desafios no teclado',
        texto: `<p>Acordes com mais teclas pretas, e as duas mãos trabalhando juntas. Conte sempre <b>4 + 3</b> (maior) ou <b>3 + 4</b> (menor).</p>`,
        exercicios: [
          { id: 'teclado-5-pretas', acordes: ['B', 'F#m', 'C#m'], titulo: 'B, F#m e C#m', como: 'Mão direita, dedos 1, 3 e 5 (polegar, médio e mínimo). Conte as teclas antes de tocar: 4 + 3 no B, 3 + 4 no F#m e no C#m. Diga o nome das 3 notas de cada um.' },
          { id: 'teclado-5-parentes', acordes: ['C', 'Am7', 'G', 'Em7'], titulo: 'Mude só a mão esquerda', como: 'Mão direita parada no C (Dó, Mi, Sol). Mão esquerda, dedo 5 (mínimo): toque Dó (é o C) e depois Lá (virou Am7). Faça o mesmo com a direita no G: Sol na esquerda é G, Mi é Em7.' },
          { id: 'teclado-5-subir', acordes: ['G', 'C', 'D', 'A', 'E'], titulo: 'G, C, D e 1 tom acima', como: 'Metrônomo em 60 BPM. Mão direita: toque G, C e D, 4 tempos em cada um e, sem parar, os mesmos 3 acordes 1 tom acima (descubra quais são antes de ouvir).' },
        ],
      },
    ],
    provas: PROVAS['Teclado'],
  },

  'Bateria': {
    slug: 'bateria', img: '/img/bateria.webp',
    resumo: 'Pegada, rudimentos e o primeiro groove.',
    ferramentas: ['groove'],
    aulas: [
      {
        id: 'bateria-1',
        titulo: 'Conhecendo a bateria',
        texto: `<p>As peças: <b>bumbo</b> (tocado com o pé direito), <b>caixa</b> (o tambor do meio), <b>chimbal</b> (os dois pratos que abrem e fecham com o pé esquerdo), <b>tons</b> e <b>surdo</b>, e os pratos de <b>ataque</b> e de <b>condução</b>.</p>
<p><b>Pegada:</b> segure a baqueta a 1/3 do fim, entre o polegar e o indicador. Os outros dedos só abraçam. Deixe a baqueta quicar: quem faz o som é o quique, não a força.</p>
<p>Na bateria escrevemos <b>D</b> para a mão direita e <b>E</b> para a esquerda.</p>`,
        exercicios: [
          { id: 'bateria-1-pegada', titulo: 'Pegada e quique', como: 'Num travesseiro, almofada ou pad, deixe a baqueta cair e quicar sozinha. Depois 10 toques seguidos com cada mão, relaxado.' },
          { id: 'bateria-1-simples', titulo: 'Toque simples', como: 'D E D E, metrônomo em 60 BPM, uma batida por clique, 2 minutos. Depois 2 por clique (colcheias).' },
          { id: 'bateria-1-duplo', titulo: 'Toque duplo', como: 'D D E E, em 60 BPM. Os dois toques de cada mão precisam ter o mesmo volume.' },
        ],
      },
      {
        id: 'bateria-2',
        titulo: 'Paradiddle e o primeiro groove',
        texto: `<p>O <b>paradiddle</b> mistura simples e duplo: <b>D E D D, E D E E</b>.</p>
<p>O <b>groove básico</b> do rock e de muito louvor, contando "1 e 2 e 3 e 4 e":</p>
<ul><li><b>Chimbal:</b> em todas as colcheias (1 e 2 e 3 e 4 e)</li><li><b>Bumbo:</b> nos tempos 1 e 3</li><li><b>Caixa:</b> nos tempos 2 e 4</li></ul>`,
        exercicios: [
          { id: 'bateria-2-paradiddle', titulo: 'Paradiddle', como: 'D E D D E D E E em 60 BPM, uma nota por clique. Acentue (toque mais forte) a primeira nota de cada grupo.' },
          { id: 'bateria-2-groove', titulo: 'Groove básico', como: 'Chimbal com a mão direita, caixa com a mão esquerda e bumbo com o pé direito. Primeiro só chimbal e bumbo. Depois acrescente a caixa no 2 e no 4. Comece em 60 BPM e conte em voz alta.' },
        ],
      },
      {
        id: 'bateria-3',
        titulo: 'Desafios na bateria',
        texto: `<p>O beat da aula 3: chimbal em <b>1 e 2 e 3 e 4 e</b>, bumbo no <b>1 e no 3</b>, caixa no <b>2 e no 4</b>, em <b>60 BPM</b>. O desafio é o tempo não balançar.</p>`,
        exercicios: [
          { id: 'bateria-3-camadas', titulo: 'O beat em camadas', como: 'Metrônomo em 60 BPM, contando em voz alta "1 e 2 e 3 e 4 e". 1 compasso só com o chimbal (mão direita, nas 8 batidas). Sem parar, acrescente o bumbo (pé direito, no 1 e no 3). Sem parar de novo, acrescente a caixa (mão esquerda, no 2 e no 4).' },
          { id: 'bateria-3-beat', titulo: 'O beat sem parar', como: 'Metrônomo em 60 BPM: o beat completo por 2 minutos, contando em voz alta. Se perder o tempo, não pare: volte no próximo 1. Quando der 2 minutos sem errar, grave e mande para o professor.' },
        ],
      },
    ],
    provas: PROVAS['Bateria'],
  },
};

export const NOMES_MODULOS = Object.keys(MODULOS);

// Todos os itens de um módulo, já com a teoria (a bateria também estuda teoria).
export function conteudoDo(modulo) {
  const m = MODULOS[modulo];
  if (!m) return null;
  return { ...m, nome: modulo, aulas: [...m.aulas, ...TEORIA.aulas.map((a) => ({ ...a, teoria: true }))], provas: m.provas };
}

export const exerciciosDo = (modulo) => conteudoDo(modulo)?.aulas.flatMap((a) => a.exercicios) ?? [];
export const provaDo = (modulo, id) => conteudoDo(modulo)?.provas.find((p) => p.id === id) ?? null;
