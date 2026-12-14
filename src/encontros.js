// O que foi dado em cada aula de sábado, por instrumento, em blocos curtos:
// - resumo: cartões de "insight" para quem foi (rótulo, o fato em destaque e uma frase);
// - completo: seções separadas para quem faltou, cada uma no seu cartão;
// - treino: o que fazer em casa.
// Base: apostilas "Iniciação ao Violão / Guitarra / Baixo / Teclado / Bateria" (Lucas Junior, 2026), até a parte dada em sala.
// Para acrescentar uma aula: um item novo em ENCONTROS[instrumento], com data no formato "2026-12-05".
import { ico } from './icone.js';
import { braco, casasDe, teclado } from './desenho.js';

// ---------- Blocos comuns a todos os instrumentos ----------

const insight = (rotulo, destaque, texto, cor = '') => ({ rotulo, destaque, texto, cor });
const secao = (titulo, html, cor = '') => ({ titulo, html, cor });

const I_NOTAS = insight('Notas', 'Dó Ré Mi Fá Sol Lá Si', 'São 7 notas. Depois do Si, o Dó volta mais agudo: isso é uma oitava.', 'notas');
const I_CIFRAS = insight('Cifras', 'C D E F G A B', 'Cada nota tem uma letra. O alfabeto começa no Lá (A); como a escala costuma começar no Dó, fica C D E F G A B.', 'notas');
const I_SO_AG = insight('Por que não tem H?', 'Só de A a G', 'As notas usam só as 7 primeiras letras do alfabeto. Depois do G, volta para o A.', 'notas');
const I_DICA = insight('Dica para decorar', 'A = Lá', 'Comece no Lá e siga o alfabeto: A Lá, B Si, C Dó, D Ré, E Mi, F Fá, G Sol.', 'notas');
const I_ACIDENTES = insight('# e ♭', 'Dó# = Ré♭', 'Sustenido (#) sobe meio tom, bemol (♭) desce. É a mesma nota com dois nomes.', 'acidente');
const I_MEIO = insight('Sem nota no meio', 'Mi e Fá, Si e Dó', 'Só esses dois pares não têm sustenido entre eles.', 'acidente');
const I_CUIDADO = insight('Não confunda', 'Melodia ≠ harmonia', 'Melodia é o que se cantarola: o solo, o riff. Harmonia são os acordes tocados juntos: a base.', 'alerta');
const I_RMH = insight('Ritmo × melodia × harmonia', 'Batida, solo e base', 'Ritmo é a batida. Melodia é o solo, o que dá para cantarolar. Harmonia é a base: os acordes.', 'rmh');

const S_NOTAS = secao('As 7 notas e as cifras', `<p>A música usa 7 notas: <b>Dó, Ré, Mi, Fá, Sol, Lá, Si</b>. Depois do Si, o Dó volta, mais agudo. Essa volta é a <b>oitava</b>.</p>
<p>Nos cifrados de louvor (e de qualquer outra música), cada nota vira uma letra:</p>
<table class="cifras"><tr><th>C</th><th>D</th><th>E</th><th>F</th><th>G</th><th>A</th><th>B</th></tr><tr><td>Dó</td><td>Ré</td><td>Mi</td><td>Fá</td><td>Sol</td><td>Lá</td><td>Si</td></tr></table>
<p class="destaque">As letras seguem o alfabeto a partir do <b>Lá (A)</b>. Como a escala costuma começar no Dó, a lista fica <b>C D E F G A B</b>: por isso <b>Lá é A</b> e <b>Si é B</b>.</p>
<p><b>Por que não tem H, X…?</b> Porque as notas usam só as <b>7 primeiras letras do alfabeto, de A a G</b>. Depois do G, volta para o A.</p>
<p class="destaque"><b>Dica para decorar:</b> comece no Lá e siga o alfabeto. <b>A</b> Lá, <b>B</b> Si, <b>C</b> Dó, <b>D</b> Ré, <b>E</b> Mi, <b>F</b> Fá, <b>G</b> Sol.</p>`, 'notas');

// As 12 notas numa faixa: naturais grandes (nome + letra), sustenidos/bemóis pequenos entre elas.
const NAT = [['Dó', 'C'], ['Ré', 'D'], ['Mi', 'E'], ['Fá', 'F'], ['Sol', 'G'], ['Lá', 'A'], ['Si', 'B']];
const ACI = { 'Dó': ['Dó#', 'Ré♭'], 'Ré': ['Ré#', 'Mi♭'], 'Fá': ['Fá#', 'Sol♭'], 'Sol': ['Sol#', 'Lá♭'], 'Lá': ['Lá#', 'Si♭'] };
const POS = { 'Dó': 1, 'Ré': 2, 'Fá': 4, 'Sol': 5, 'Lá': 6 }; // a plaquinha fica na divisa depois dessa natural
export const FAIXA = `<div class="faixa" role="list" aria-label="As 12 notas">${NAT.map(([n, l]) => `<span class="faixa__nat" role="listitem"><b>${l}</b><small>${n}</small></span>${ACI[n] ? `<span class="faixa__aci" role="listitem" style="--k:${POS[n]}"><small>${ACI[n][0]}</small><small>${ACI[n][1]}</small></span>` : ''}`).join('')}</div>`;

const S_ACIDENTES = (extra) => secao('Sustenido (#) e bemol (♭)', `<ul class="pontos">
  <li>A menor distância entre duas notas é o <b>meio tom</b>.</li>
  <li><b>Sustenido (#)</b> sobe meio tom. <b>Bemol (♭)</b> desce meio tom.</li>
  <li><b>Dó# e Ré♭ são a mesma nota</b>, com dois nomes. Também: Ré# = Mi♭, Fá# = Sol♭, Sol# = Lá♭, Lá# = Si♭.</li>
  <li><b>Mi e Fá</b>, <b>Si e Dó</b>: não têm nota no meio.</li>
</ul>
<p>As 12 notas: as <b>naturais</b> são as grandes (C D E F G A B), e as plaquinhas escuras entre elas são os sustenidos e bemóis. Depois do Si, o Dó volta.</p>
${FAIXA}
${extra}`, 'acidente');

const S_RMH = (extra) => secao('Ritmo, melodia e harmonia', `<dl class="trio">
  <div><dt>Ritmo</dt><dd>A <b>batida</b>: o tempo que faz o pé marcar.</dd></div>
  <div><dt>Melodia</dt><dd>O <b>solo</b>: a linha que dá para <b>cantarolar</b>. A voz cantando e o solo da guitarra são melodia.</dd></div>
  <div><dt>Harmonia</dt><dd>A <b>base</b>: os <b>acordes</b>, várias notas tocadas juntas, que acompanham a melodia.</dd></div>
</dl>
<p>No “Parabéns pra você”: as palmas são o ritmo, o que todo mundo canta é a melodia e o violão acompanhando é a harmonia.</p>
<p class="alerta"><b>Não confunda:</b> o riff e o solo são <b>melodia</b>, porque dá para cantarolar. Os acordes fazendo a base são <b>harmonia</b>.</p>
${extra}`, 'rmh');

const CASA = '<p class="destaque">Em instrumento de corda, <b>cada casa sobe meio tom</b>. Na corda Mi: casa 1 = Fá, casa 2 = Fá#, casa 3 = Sol.</p>';

const tabelaCordas = (linhas) => `<table class="tabela-simples"><thead><tr><th>Corda</th><th>Nota</th><th>Cifra</th></tr></thead><tbody>${linhas.map(([c, n, l]) => `<tr><td>${c}</td><td>${n}</td><td>${l}</td></tr>`).join('')}</tbody></table>`;
const CORDAS_6 = tabelaCordas([['1ª (mais fina)', 'Mi', 'E'], ['2ª', 'Si', 'B'], ['3ª', 'Sol', 'G'], ['4ª', 'Ré', 'D'], ['5ª', 'Lá', 'A'], ['6ª (mais grossa)', 'Mi', 'E']]);

const dedosCordas = (direita) => secao('Os dedos', `<dl class="trio">
  <div><dt>Mão esquerda</dt><dd>Aperta as cordas: <b>1</b> indicador, <b>2</b> médio, <b>3</b> anelar, <b>4</b> mínimo. O polegar fica atrás do braço.</dd></div>
  <div><dt>Mão direita</dt><dd>${direita}</dd></div>
</dl>
<p class="dica">Canhoto inverte as mãos.</p>`, 'dedos');

const aula1 = ({ resumo, completo, treino }) => ({ id: 'aula-2026-11-28', data: '2026-11-28', numero: 1, titulo: 'Conhecendo o instrumento e as notas', resumo, completo, treino });

// ---------- Aula 1, 28/11/2026 ----------

export const ENCONTROS = {
  'Violão': [aula1({
    resumo: [
      insight('Partes', 'Cabeça, braço e corpo', 'Tarraxas afinam, trastes dividem as casas, o corpo oco aumenta o som.', 'partes'),
      insight('Cordas soltas', 'E A D G B E', 'Da 6ª (grossa) à 1ª (fina): Mi, Lá, Ré, Sol, Si, Mi.', 'cordas'),
      I_CIFRAS, I_SO_AG, I_DICA, I_ACIDENTES,
      insight('Casa', '1 casa = meio tom', 'Na corda Mi: Fá, Fá#, Sol…', 'acidente'),
      insight('Dedos', '1 2 3 4 e p i m a', 'Números na mão esquerda, letras na direita.', 'dedos'),
      I_RMH, I_CUIDADO,
    ],
    completo: [
      secao('As partes do violão', `<dl class="trio">
  <div><dt>Cabeça</dt><dd>Também chamada de mão. Tem as <b>tarraxas</b>, que esticam e afinam as cordas.</dd></div>
  <div><dt>Braço</dt><dd>Começa na <b>pestana</b>. Os ferrinhos são os <b>trastes</b>, e o espaço entre eles é a <b>casa</b>.</dd></div>
  <div><dt>Corpo</dt><dd>Oco, com <b>tampo</b>, <b>boca</b>, <b>rastilho</b> e <b>cavalete</b>, que prendem as cordas.</dd></div>
</dl>
<p class="destaque">Como o som nasce: a corda vibra ${ico('seta')} passa pelo cavalete ${ico('seta')} o corpo oco aumenta ${ico('seta')} o som sai pela boca.</p>`, 'partes'),
      secao('As 6 cordas', `<p>A <b>1ª é a mais fina</b> (aguda) e a <b>6ª é a mais grossa</b> (grave). Na posição de tocar, a 6ª fica em cima.</p>
${CORDAS_6}
<p class="destaque">Para decorar, da 6ª para a 1ª: "<b>E</b>u <b>A</b>mo <b>D</b>eus, <b>G</b>raças, <b>B</b>endito <b>E</b>terno".</p>`, 'cordas'),
      S_NOTAS, S_ACIDENTES(CASA),
      dedosCordas('Toca as cordas: <b>p</b> polegar, <b>i</b> indicador, <b>m</b> médio, <b>a</b> anelar.'),
      S_RMH('<p class="destaque">No violão, a mão direita faz o ritmo e os acordes fazem a harmonia.</p>'),
    ],
    treino: 'Toque cada corda solta, da 6ª à 1ª, dizendo o nome da nota (Mi, Lá, Ré, Sol, Si, Mi). Depois repita dizendo a cifra (E, A, D, G, B, E).',
  })],

  'Guitarra': [aula1({
    resumo: [
      insight('Partes', 'Cabeça, braço e corpo', 'Captadores viram a vibração em sinal elétrico; o som sai pelo amplificador.', 'partes'),
      insight('Cordas soltas', 'E A D G B E', 'Iguais às do violão: da 6ª (grossa) à 1ª (fina).', 'cordas'),
      I_CIFRAS, I_SO_AG, I_DICA, I_ACIDENTES,
      insight('Casa', '1 casa = meio tom', 'Na corda Mi: Fá, Fá#, Sol…', 'acidente'),
      insight('Palheta', 'Entre polegar e indicador', 'Mão esquerda com dedos 1 a 4, como no violão.', 'dedos'),
      I_RMH, I_CUIDADO,
    ],
    completo: [
      secao('As partes da guitarra', `<dl class="trio">
  <div><dt>Cabeça</dt><dd><b>Tarraxas</b>: esticam e afinam as cordas.</dd></div>
  <div><dt>Braço</dt><dd><b>Pestana</b> no começo e a <b>escala</b> com os <b>trastes</b>, que separam as casas.</dd></div>
  <div><dt>Corpo</dt><dd><b>Ponte</b> prende as cordas. <b>Captadores</b> transformam a vibração em sinal elétrico. O <b>escudo</b> cobre a eletrônica.</dd></div>
</dl>`, 'partes'),
      secao('Controles e amplificador', `<ul class="pontos">
  <li><b>Botões:</b> volume e tom.</li>
  <li><b>Chave seletora:</b> escolhe quais captadores ficam ligados.</li>
  <li><b>Trêmolo</b> (vibrato): a alavanca que faz o som oscilar.</li>
  <li>O <b>cabo</b> leva o sinal ao <b>amplificador</b>, que faz o som.</li>
</ul>
<p class="destaque">Ligue o cabo com o volume do amplificador baixo.</p>`, 'partes'),
      secao('As 6 cordas', `<p>Mesma afinação do violão: a <b>1ª é a mais fina</b> e a <b>6ª, a mais grossa</b>.</p>${CORDAS_6}`, 'cordas'),
      S_NOTAS, S_ACIDENTES(CASA),
      dedosCordas('Segura a <b>palheta</b> entre o <b>polegar (p)</b> e o <b>indicador (i)</b>. Tocando com os dedos, usa i, m e a.'),
      S_RMH('<p class="destaque">Na guitarra, a palhetada faz o ritmo, os acordes fazem a harmonia e os solos e riffs são melodia.</p>'),
    ],
    treino: 'Toque cada corda solta, da 6ª à 1ª, dizendo o nome da nota. Depois repita dizendo a cifra (E, A, D, G, B, E).',
  })],

  'Baixo': [aula1({
    resumo: [
      insight('Papel do baixo', 'Liga bateria e acordes', 'Toca as notas graves que seguram a música, junto com o bumbo.', 'rmh'),
      insight('Cordas soltas', 'G D A E', 'Da 1ª (fina) à 4ª (grossa): Sol, Ré, Lá, Mi. Uma oitava abaixo do violão.', 'cordas'),
      I_CIFRAS, I_SO_AG, I_DICA, I_ACIDENTES,
      insight('Casa', '1 casa = meio tom', 'Na corda Mi: Fá, Fá#, Sol, Sol#, Lá.', 'acidente'),
      insight('Dedos', 'i e m alternados', 'Na mão direita, indicador e médio se revezam; o polegar apoia no captador.', 'dedos'),
      I_RMH, I_CUIDADO,
    ],
    completo: [
      secao('O que o baixo faz', '<p>O baixo faz a ligação entre a <b>bateria</b>, que marca o ritmo, e os instrumentos que tocam os <b>acordes</b>. Ele toca as notas graves que sustentam a música.</p>', 'rmh'),
      secao('As partes do baixo', `<p>Parece a guitarra, mas o <b>braço é mais comprido</b> e as <b>cordas são mais grossas</b>. O mais comum tem 4 cordas.</p>
<dl class="trio">
  <div><dt>Cabeça</dt><dd><b>Tarraxas</b>: esticam e afinam.</dd></div>
  <div><dt>Braço</dt><dd><b>Trastes</b> separam as casas.</dd></div>
  <div><dt>Corpo</dt><dd><b>Captadores</b>, <b>botões</b> de volume e tom, <b>ponte</b> e a <b>saída</b> para o amplificador.</dd></div>
</dl>`, 'partes'),
      secao('As 4 cordas', `${tabelaCordas([['1ª (mais fina)', 'Sol', 'G'], ['2ª', 'Ré', 'D'], ['3ª', 'Lá', 'A'], ['4ª (mais grossa)', 'Mi', 'E']])}
<p class="destaque">São as 4 cordas graves do violão, uma <b>oitava abaixo</b>.</p>`, 'cordas'),
      S_NOTAS,
      S_ACIDENTES(`${CASA}<div class="tabela"><table><thead><tr><th>Corda</th><th>Solta</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>
<tr><th>1ª (G)</th><td>Sol</td><td>Sol#</td><td>Lá</td><td>Lá#</td><td>Si</td><td>Dó</td></tr>
<tr><th>2ª (D)</th><td>Ré</td><td>Ré#</td><td>Mi</td><td>Fá</td><td>Fá#</td><td>Sol</td></tr>
<tr><th>3ª (A)</th><td>Lá</td><td>Lá#</td><td>Si</td><td>Dó</td><td>Dó#</td><td>Ré</td></tr>
<tr><th>4ª (E)</th><td>Mi</td><td>Fá</td><td>Fá#</td><td>Sol</td><td>Sol#</td><td>Lá</td></tr></tbody></table></div>`),
      dedosCordas('Toca as cordas: <b>P</b> polegar, <b>I</b> indicador, <b>M</b> médio, <b>A</b> anelar. O <b>indicador e o médio se alternam</b>, e o polegar apoia no captador. Também dá para usar palheta.'),
      S_RMH('<p class="destaque">O baixo vive entre o ritmo e a harmonia: toca junto com o bumbo, normalmente a nota que dá nome ao acorde.</p>'),
    ],
    treino: 'Toque cada corda solta, da 4ª à 1ª, dizendo o nome da nota (Mi, Lá, Ré, Sol). Depois ache o Fá e o Sol na corda Mi.',
  })],

  'Teclado': [aula1({
    resumo: [
      insight('Partes', 'Teclas, rodas e painel', 'Pitch e modulação à esquerda, timbre e volume no painel, pedal de sustain.', 'partes'),
      insight('Achar o Dó', 'Antes das 2 pretas', 'O Dó é a branca logo à esquerda do grupo de 2 teclas pretas.', 'cordas'),
      I_NOTAS, I_CIFRAS, I_SO_AG, I_DICA,
      insight('Teclas pretas', 'São os # e ♭', 'A preta entre Dó e Ré é Dó# ou Ré♭.', 'acidente'),
      I_MEIO,
      insight('Dedos', '1 = polegar', 'De 1 a 5 nas duas mãos. Direita na harmonia, esquerda nos graves.', 'dedos'),
      I_RMH, I_CUIDADO,
    ],
    completo: [
      secao('As partes do teclado', `<div class="tabela"><table class="tabela-simples"><thead><tr><th>Parte</th><th>Para que serve</th></tr></thead><tbody>
<tr><td>Teclas brancas</td><td>Notas naturais: Dó a Si</td></tr>
<tr><td>Teclas pretas</td><td>Grupos de 2 e 3: os # e ♭</td></tr>
<tr><td>Rodas de pitch e modulação</td><td>Sobem/descem a altura do som e põem efeito</td></tr>
<tr><td>Display e timbre</td><td>Trocam o som: piano, órgão, cordas…</td></tr>
<tr><td>Volume</td><td>A força do som</td></tr>
<tr><td>Pedal de sustain</td><td>Segura as notas soando (vendido à parte)</td></tr></tbody></table></div>`, 'partes'),
      secao('Achando as notas', `<p>As teclas pretas vêm em grupos de <b>2</b> e de <b>3</b>. O <b>Dó</b> é a branca logo à <b>esquerda do grupo de 2 pretas</b>. Depois seguem Ré, Mi, Fá, Sol, Lá, Si, e o Dó volta: uma <b>oitava</b>.</p>
<div class="desenhos">${teclado('Uma oitava: de Dó a Si', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'], { oitavas: [4] })}</div>`, 'cordas'),
      S_NOTAS,
      S_ACIDENTES(`<dl class="trio">
  <div><dt>Grupo de 2</dt><dd><b>Dó#/Ré♭</b> e <b>Ré#/Mi♭</b></dd></div>
  <div><dt>Grupo de 3</dt><dd><b>Fá#/Sol♭</b>, <b>Sol#/Lá♭</b> e <b>Lá#/Si♭</b></dd></div>
</dl>
<p class="destaque">Entre Mi e Fá, e entre Si e Dó, não há tecla preta.</p>`),
      secao('Os dedos', `<p>Nas <b>duas mãos</b>, de 1 a 5: <b>1</b> polegar, <b>2</b> indicador, <b>3</b> médio, <b>4</b> anelar, <b>5</b> mínimo.</p>
<dl class="trio">
  <div><dt>Mão esquerda</dt><dd>Vista de cima: 5-4-3-2-1. Faz os graves (o baixo).</dd></div>
  <div><dt>Mão direita</dt><dd>Vista de cima: 1-2-3-4-5. Faz a harmonia (os acordes).</dd></div>
</dl>
<p class="dica">As duas mãos também podem fazer acordes e melodia: depende da música.</p>
<p class="dica">Os dois polegares ficam no meio.</p>`, 'dedos'),
      S_RMH('<p class="destaque">O teclado faz as três: a direita faz a harmonia (e às vezes a melodia), e a esquerda faz os graves, marcando o ritmo.</p>'),
    ],
    treino: 'Ache todos os Dós do teclado. Depois, com o polegar direito num Dó, toque Dó, Ré, Mi, Fá e Sol com os dedos 1 a 5, dizendo o nome de cada nota.',
  })],

  'Bateria': [aula1({
    resumo: [
      insight('O papel', 'Marca o ritmo', 'Não tem notas nem cordas: usa as duas mãos e os dois pés.', 'rmh'),
      insight('Bumbo', 'Pé direito', 'Som grave, marca o pulso.', 'partes'),
      insight('Caixa', 'Mão esquerda', 'Som seco, marca os tempos 2 e 4.', 'partes'),
      insight('Chimbal', 'Mão direita + pé esquerdo', 'Dois pratos com pedal, marcam a divisão dos tempos.', 'partes'),
      insight('Tons, surdo e pratos', 'Viradas e acentos', 'Ataque para acentos e finais, condução como o chimbal.', 'partes'),
      insight('Pegada', 'Polegar + indicador', 'Os outros dedos só abraçam a baqueta.', 'dedos'),
      I_RMH, I_CUIDADO,
    ],
    completo: [
      secao('O que a bateria faz', '<p>A bateria <b>marca o ritmo</b> da música. Não tem notas nem cordas: o baterista usa as <b>duas mãos e os dois pés</b> ao mesmo tempo.</p>', 'rmh'),
      secao('As peças', `<div class="tabela"><table class="tabela-simples"><thead><tr><th>Peça</th><th>Como</th><th>Para quê</th></tr></thead><tbody>
<tr><td>Bumbo</td><td>Pedal, pé direito</td><td>Grave, marca o pulso</td></tr>
<tr><td>Caixa</td><td>Baqueta</td><td>Seco, tempos 2 e 4</td></tr>
<tr><td>Chimbal</td><td>Baqueta e pedal</td><td>Divisão dos tempos</td></tr>
<tr><td>Tons e surdo</td><td>Baqueta</td><td>Médios e graves, viradas</td></tr>
<tr><td>Prato de ataque</td><td>Baqueta</td><td>Acentos e finais</td></tr>
<tr><td>Prato de condução</td><td>Baqueta</td><td>Ritmo, como o chimbal</td></tr></tbody></table></div>`, 'partes'),
      secao('Acessórios', `<ul class="pontos">
  <li><b>Suportes:</b> seguram tambores e pratos.</li>
  <li><b>Peles:</b> cobrem os tambores e vibram.</li>
  <li><b>Pedal do bumbo</b> e <b>banquinho</b>.</li>
  <li><b>Baquetas</b> e <b>vassourinhas</b>, para um som mais suave.</li>
</ul>`, 'partes'),
      secao('Mãos e pés (destro)', `<dl class="trio">
  <div><dt>Mão direita</dt><dd>Chimbal (ou condução), cruzando para a esquerda</dd></div>
  <div><dt>Mão esquerda</dt><dd>Caixa, no centro da pele</dd></div>
  <div><dt>Pé direito</dt><dd>Pedal do bumbo</dd></div>
  <div><dt>Pé esquerdo</dt><dd>Pedal do chimbal: fecha ou abre os pratos</dd></div>
</dl>
<p class="destaque"><b>Pegada:</b> a baqueta fica entre o polegar e o indicador; os outros dedos envolvem de leve. Canhoto inverte os lados.</p>`, 'dedos'),
      S_RMH('<p class="destaque">A bateria é o coração do ritmo: segura o tempo para a banda toda. Por isso o baixo anda junto com o bumbo.</p>'),
      secao('E as notas?', '<p>A bateria não tem notas, mas a banda tem: <b>Dó, Ré, Mi, Fá, Sol, Lá, Si</b>, que nas cifras são <b>C, D, E, F, G, A, B</b>. O <b>#</b> sobe meio tom e o <b>♭</b> desce.</p>', 'notas'),
    ],
    treino: 'Com uma música tocando, bata o pé direito no pulso e tente reconhecer o bumbo, a caixa e o chimbal.',
  })],
};

// ---------- Aula 2, 05/12/2026: sustenido, bemol e os números das cifras ----------
// Combinado com o professor: bem mastigada, para iniciante. Só m, 7 e 9 na teoria; o 4 fica nos exercícios.
// Aumentado, diminuto e sus ficam para depois. A bateria repetiu a aula 1 (peças) e treinou rudimentos.
const aula2 = ({ resumo, completo, treino, titulo = 'Sustenido, bemol e os números das cifras' }) => ({ id: 'aula-2026-12-05', data: '2026-12-05', numero: 2, titulo, resumo, completo, treino });

const I2_CROM = insight('Escala cromática', '12 sons', 'De meio em meio tom: C C# D D# E F F# G G# A A# B, e o C volta.', 'acidente');
const I2_SINAIS = insight('No caderno', '◡ meio · V 1 tom', 'Ligue as notas: ◡ para meio tom, V para 1 tom e Λ para mais de 1 tom.', 'acidente');
const I2_TOM = insight('Tom', '1 tom = 2 meios tons', 'De C para D é 1 tom: passa pelo C#. De E para F é só meio tom.', 'acidente');
const I2_CIFRA = insight('# e b na cifra', 'F# e Bb', 'O sinal vem depois da letra. F# = Fá sustenido. Bb = Si bemol.', 'notas');
const I2_BB = insight('Não confunda', 'b ≠ B', 'O b minúsculo é bemol. O B maiúsculo é a nota Si.', 'alerta');
const I2_TRIADE = insight('A tríade', '1, 3 e 5', 'Todo acorde nasce de 3 notas, pulando uma: C = Dó, Mi, Sol.', 'notas');
const I2_M = insight('O m', 'Mexe na 3', 'Desce a 3 meio tom: A = Lá, Dó#, Mi. Am = Lá, Dó, Mi.', 'acidente');
const I2_NUM = insight('7 e 9', 'Somam uma nota', 'Não mexem na tríade, só põem uma nota em cima: A7 ganha o Sol; C9 ganha o Ré.', 'notas');
const I2_SETE = insight('O 7', 'Conte até 7 e volte meio tom', 'Em Dó, a 7ª nota é o Si. Voltando meio tom: o 7 do C7 é o Lá#.', 'alerta');
const I2_NOVE = insight('O 9', 'É o 2, lá em cima', 'Conte até 9 (ou pense no 2): em Dó, o 9 é o Ré.', 'notas');
const I2_REGRA = insight('A regra', 'A 1 nunca muda', 'O m mexe na 3. O 7 e o 9 só somam uma nota em cima.', 'alerta');
const RESUMO2 = [I2_CROM, I2_TOM, I2_SINAIS, I2_CIFRA, I2_BB, I2_TRIADE, I2_M, I2_NUM, I2_SETE, I2_NOVE, I2_REGRA];

// Um trecho da escala com o sinal entre cada par: [nota, sinal, nota, sinal, ...].
const ligacao = (rotulo, l) => `<p class="ligar" aria-label="${rotulo}">${l.map((x, k) => (k % 2 ? `<i>${x}</i>` : `<b>${x}</b>`)).join('')}</p>`;
const S2_CROM = secao('A escala cromática', `<p>A música tem <b>12 sons</b>. Escritos em fila, de meio em meio tom, eles formam a <b>escala cromática</b>.</p>
<p><b>Subindo, usamos o # (sustenido):</b></p>
<p class="destaque">C · C# · D · D# · E · F · F# · G · G# · A · A# · B · C</p>
<p><b>Descendo, usamos o b (bemol):</b></p>
<p class="destaque">C · B · Bb · A · Ab · G · Gb · F · E · Eb · D · Db · C</p>
<p>São os mesmos sons, com dois nomes: C# é o mesmo que Db. E repare: entre <b>E e F</b> e entre <b>B e C</b> não tem nota no meio.</p>
${FAIXA}`, 'acidente');
const S2_TOM = secao('Meio tom, 1 tom e os sinais do caderno', `<ul class="pontos">
  <li><b>Meio tom:</b> a nota vizinha, sem pular nada. C → C#, E → F.</li>
  <li><b>1 tom:</b> 2 meios tons. Pula uma nota da cromática. C → D (passou pelo C#), E → F# (passou pelo F).</li>
  <li><b>2 tons:</b> 4 meios tons. C → E.</li>
</ul>
<p>No caderno, ligue uma nota à outra com um sinal:</p>
<div class="tabela"><table class="tabela-simples"><thead><tr><th>Sinal</th><th>Distância</th><th>Exemplo</th></tr></thead><tbody>
<tr><td class="sinal">◡</td><td>Meio tom</td><td>C ◡ C#</td></tr>
<tr><td class="sinal">V</td><td>1 tom</td><td>C V D</td></tr>
<tr><td class="sinal">Λ</td><td>Mais de 1 tom</td><td>C Λ E</td></tr></tbody></table></div>
${ligacao('De meio em meio tom', ['C', '◡', 'C#', '◡', 'D', '◡', 'D#', '◡', 'E', '◡', 'F'])}
${ligacao('De 1 em 1 tom', ['C', 'V', 'D', 'V', 'E', 'V', 'F#', 'V', 'G#', 'V', 'A#', 'V', 'C'])}
${ligacao('De 2 em 2 tons', ['C', 'Λ', 'E', 'Λ', 'G#', 'Λ', 'C'])}
<p class="dica">Conte nos dedos: cada nota da cromática é meio tom. 2 notas para a frente = 1 tom.</p>`, 'acidente');
const S2_CIFRA = secao('Como o # e o b aparecem na cifra', `<ul class="pontos">
  <li>O sinal vem <b>depois da letra</b>: <b>F#</b> = Fá sustenido. <b>Bb</b> = Si bemol. <b>Eb</b> = Mi bemol.</li>
  <li>Com o m de menor, ele fica no fim: <b>F#m</b> = Fá sustenido menor.</li>
  <li>O bemol na cifra é um <b>b minúsculo</b>. Não confunda com o <b>B maiúsculo</b>, que é a nota Si: <b>Bb</b> é "Si bemol".</li>
  <li>A letra sozinha já é <b>maior</b>: G = Sol maior. Quase ninguém escreve "M" para maior; o que aparece muito é o <b>m minúsculo</b>, de menor.</li>
</ul>`, 'notas');
const S2_TRIADE = secao('A tríade: de onde vêm os números', `<p>Escreva as notas a partir da letra do acorde e numere. Depois pegue <b>uma sim, outra não</b>: 1, 3 e 5. Essas 3 notas são a <b>tríade</b>, a base de todo acorde.</p>
<div class="tabela"><table class="tabela-simples contagem"><thead><tr><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th><th>9</th></tr></thead><tbody>
<tr><td><b>Dó</b></td><td>Ré</td><td><b>Mi</b></td><td>Fá</td><td><b>Sol</b></td><td>Lá</td><td>Si</td><td>Dó</td><td>Ré</td></tr></tbody></table></div>
<p>Passo a passo, no <b>C</b>: a 1 é o <b>Dó</b>; pula o Ré; a 3 é o <b>Mi</b>; pula o Fá; a 5 é o <b>Sol</b>. Então <b>C = Dó, Mi, Sol</b>.</p>
<p>Funciona a partir de qualquer letra. No <b>G</b>: Sol (1), Lá (2), <b>Si (3)</b>, Dó (4), <b>Ré (5)</b>. Então <b>G = Sol, Si, Ré</b>.</p>
<p>As tríades maiores que mais aparecem nos louvores, prontas:</p>
<div class="tabela"><table class="tabela-simples"><thead><tr><th>Acorde</th><th>1</th><th>3</th><th>5</th></tr></thead><tbody>
<tr><td><b>C</b></td><td>Dó</td><td>Mi</td><td>Sol</td></tr>
<tr><td><b>D</b></td><td>Ré</td><td><b>Fá#</b></td><td>Lá</td></tr>
<tr><td><b>E</b></td><td>Mi</td><td><b>Sol#</b></td><td>Si</td></tr>
<tr><td><b>F</b></td><td>Fá</td><td>Lá</td><td>Dó</td></tr>
<tr><td><b>G</b></td><td>Sol</td><td>Si</td><td>Ré</td></tr>
<tr><td><b>A</b></td><td>Lá</td><td><b>Dó#</b></td><td>Mi</td></tr></tbody></table></div>
<p class="dica">Repare: no D, no E e no A, a 3 tem sustenido. É ela que faz o acorde soar maior.</p>
<p>O número de uma cifra é a <b>posição de uma nota</b> nessa contagem: o 7 é a 7ª nota e o 9 é a 9ª.</p>
<dl class="trio">
  <div><dt>1 (tônica)</dt><dd>Dá o nome ao acorde. <b>Nunca muda.</b></dd></div>
  <div><dt>3 (terça)</dt><dd>Decide se é maior ou menor. É nela que o <b>m</b> mexe.</dd></div>
  <div><dt>5 (quinta)</dt><dd>Dá firmeza ao acorde. Por enquanto, não mexemos nela.</dd></div>
</dl>`, 'notas');
const S2_NUM = secao('Os números mais usados: m, 7 e 9', `<h5>O m: desce a 3 meio tom</h5>
<p>A 1 e a 5 ficam. Só a 3 desce meio tom (uma casa, ou uma tecla, para trás):</p>
<div class="tabela"><table class="tabela-simples"><thead><tr><th>Maior</th><th>Menor</th><th>O que mudou</th></tr></thead><tbody>
<tr><td><b>A</b> = Lá, Dó#, Mi</td><td><b>Am</b> = Lá, Dó, Mi</td><td>Dó# → Dó</td></tr>
<tr><td><b>D</b> = Ré, Fá#, Lá</td><td><b>Dm</b> = Ré, Fá, Lá</td><td>Fá# → Fá</td></tr>
<tr><td><b>E</b> = Mi, Sol#, Si</td><td><b>Em</b> = Mi, Sol, Si</td><td>Sol# → Sol</td></tr></tbody></table></div>
<h5>O 7: conte até 7 e volte meio tom</h5>
<p>O 7 soma uma nota em cima da tríade. Para achar qual:</p>
<ol class="passos"><li>Conte as notas a partir da letra, até a 7ª.</li><li>Volte <b>meio tom</b>: o 7 sozinho da cifra fica meio tom abaixo.</li></ol>
<p>No <b>C7</b>: Dó (1), Ré (2), Mi (3), Fá (4), Sol (5), Lá (6), <b>Si (7)</b>. Voltando meio tom do Si: <b>Lá#</b>. Então <b>C7 = Dó, Mi, Sol + Lá#</b>.</p>
<div class="tabela"><table class="tabela-simples"><thead><tr><th>Cifra</th><th>Contando até 7</th><th>Volta meio tom</th></tr></thead><tbody>
<tr><td><b>C7</b></td><td>Si</td><td><b>Lá#</b></td></tr>
<tr><td><b>G7</b></td><td>Fá#</td><td><b>Fá</b></td></tr>
<tr><td><b>D7</b></td><td>Dó#</td><td><b>Dó</b></td></tr>
<tr><td><b>E7</b></td><td>Ré#</td><td><b>Ré</b></td></tr>
<tr><td><b>A7</b></td><td>Sol#</td><td><b>Sol</b></td></tr></tbody></table></div>
<p class="dica">Lá# e Si♭ são o mesmo som (a mesma casa e a mesma tecla). Na igreja a gente usa mais o sustenido.</p>
<p>O <b>m7</b> junta os dois: <b>Am7</b> = Lá, Dó, Mi + Sol.</p>
<h5>O 9: é o 2, lá em cima</h5>
<p>Conte até 9 passando pelo 8 (que é a mesma letra do começo). O 9 cai na mesma nota do 2, só que uma oitava acima. O 9 <b>não volta meio tom</b>.</p>
<div class="tabela"><table class="tabela-simples"><thead><tr><th>Cifra</th><th>O 9 é</th></tr></thead><tbody>
<tr><td><b>C9</b></td><td>Ré</td></tr><tr><td><b>D9</b></td><td>Mi</td></tr><tr><td><b>E9</b></td><td>Fá#</td></tr><tr><td><b>G9</b></td><td>Lá</td></tr><tr><td><b>A9</b></td><td>Si</td></tr></tbody></table></div>
<p class="destaque"><b>A regra:</b> a 1 nunca muda. O <b>m</b> mexe na 3. O <b>7</b> e o <b>9</b> só somam uma nota em cima.</p>
<p class="dica">Aumentado, diminuto e outros sinais existem, mas aparecem pouco nos louvores. A gente vê mais para a frente.</p>`, 'notas');
const COMUM2 = [S2_CROM, S2_TOM, S2_CIFRA, S2_TRIADE, S2_NUM];
const CADERNO = 'No caderno: escreva a escala cromática de C a B (subindo com # e descendo com b) e ligue as notas com ◡, V e Λ.';
const desenhos = (l) => `<div class="desenhos">${l.join('')}</div>`;
const acordeV = (nome, casas, leg) => braco(nome, casasDe(casas), { legenda: leg });

ENCONTROS['Violão'].push(aula2({
  resumo: [...RESUMO2, insight('No violão', '1 casa = meio tom', 'Uma casa para a frente é #, uma para trás é b.', 'acidente')],
  completo: [...COMUM2,
    secao('# e b no braço do violão', `<p>Cada casa é meio tom. <b>Uma casa para a frente é #</b>, uma para trás é b.</p>
<ul class="pontos"><li><b>Fá#</b>: casa 2 da 6ª corda (Mi).</li><li><b>Lá#</b>: casa 1 da 5ª corda (Lá).</li><li><b>Dó#</b>: casa 4 da 5ª corda.</li></ul>`, 'acidente'),
    secao('Os números no violão', `<p>Compare cada par: o desenho quase não muda, mas o som muda.</p>
${desenhos([acordeV('E7', '020100', 'E7: o E sem o dedo 3'), acordeV('A7', 'x02020', 'A7: o A sem o dedo 2'), acordeV('Am7', 'x02010', 'Am7: o Am sem o dedo 3'), acordeV('C9', 'x32030', 'C9: o C com o dedo 4 na 2ª corda')])}
<p class="dica">Nos exercícios também aparece o <b>D4</b>: o 4 entra no lugar da 3ª e o acorde "pede" para voltar ao D.</p>`, 'cordas'),
  ],
  treino: `${CADERNO} No violão: E → E7, A → A7 e Am → Am7, dizendo o nome de cada acorde.`,
}));
ENCONTROS['Guitarra'].push(aula2({
  resumo: [...RESUMO2, insight('Power chord', 'O 5 é a quinta', 'G5 é só a 1 e a 5, sem a 3: nem maior nem menor.', 'notas')],
  completo: [...COMUM2,
    secao('# e b no braço da guitarra', `<p>Cada casa é meio tom. <b>Uma casa para a frente é #</b>, uma para trás é b. O power chord anda junto: <b>G5</b> uma casa para trás é <b>F#5</b>, e <b>A5</b> uma casa para a frente é <b>A#5</b>.</p>
${desenhos([acordeV('F#5', '24xxxx', 'F#5: Fá sustenido com quinta'), acordeV('G5', '35xxxx', 'G5: Sol com quinta'), acordeV('A#5', 'x13xxx', 'A#5: Lá sustenido com quinta')])}`, 'acidente'),
    secao('O 5 do G5', '<p>Lembra do <b>G5</b>? Esse <b>5 é a quinta</b>. O power chord tem só a <b>1 e a 5</b>, sem a 3. Como é a 3 que decide maior ou menor, o power chord <b>não é nem maior nem menor</b>.</p>', 'notas'),
  ],
  treino: `${CADERNO} Na guitarra: G5 → F#5 → E5 e A5 → A#5, dizendo o nome.`,
}));
ENCONTROS['Baixo'].push(aula2({
  resumo: [...RESUMO2, insight('No baixo', 'Toque a letra', 'O m, o 7 e o 9 não mudam a sua nota. O # e o b mudam.', 'notas')],
  completo: [...COMUM2,
    secao('O que muda para o baixo', `<p>No baixo você toca a <b>letra</b> da cifra: em <b>Am7</b>, você toca Lá; em <b>C9</b>, Dó. O m, o 7 e o 9 são para quem faz os acordes.</p>
<p>Já o <b>#</b> muda a sua nota: em <b>F#m</b> você toca <b>Fá#</b>; em <b>C#m</b>, <b>Dó#</b>.</p>
<ul class="pontos"><li><b>Fá#</b>: corda Mi, casa 2.</li><li><b>Lá#</b>: corda Lá, casa 1.</li><li><b>Dó#</b>: corda Lá, casa 4.</li><li><b>Ré#</b>: corda Ré, casa 1.</li></ul>`, 'acidente'),
  ],
  treino: `${CADERNO} No baixo: ache Fá#, Lá#, Dó# e Ré# e toque cada uma dizendo o nome.`,
}));
ENCONTROS['Teclado'].push(aula2({
  resumo: [...RESUMO2, insight('No teclado', 'Maior = 4 + 3', 'Conte as teclas, pretas também. Menor = 3 + 4.', 'acidente')],
  completo: [...COMUM2,
    secao('Contando teclas', `<p>No teclado, cada tecla (branca ou preta) é <b>meio tom</b>. Para montar a tríade, conte:</p>
<ul class="pontos"><li><b>Maior:</b> da 1, ande <b>4</b> teclas até a 3; dela, ande <b>3</b> até a 5.</li><li><b>Menor:</b> <b>3</b> e depois <b>4</b>.</li><li><b>7:</b> 3 teclas acima da 5 (em Dó, o Lá#; em Lá, o Sol).</li><li><b>9:</b> a 2ª nota, na oitava de cima (em Dó, o Ré).</li></ul>
${desenhos([teclado('A: 4 + 3 (Lá, Dó#, Mi)', ['A4', 'C#5', 'E5'], { oitavas: [4, 5] }), teclado('Am: 3 + 4 (Lá, Dó, Mi)', ['A4', 'C5', 'E5'], { oitavas: [4, 5] }), teclado('D: a 3 é preta (Fá#)', ['D4', 'F#4', 'A4'], { oitavas: [4] }), teclado('C7: soma o Lá#', ['C4', 'E4', 'G4', 'A#4'], { oitavas: [4] })])}`, 'acidente'),
  ],
  treino: `${CADERNO} No teclado: monte A, Am, A7 e A9 contando as teclas. Depois D e E.`,
}));
// A bateria repetiu a aula 1 (as peças) e treinou rudimentos.
ENCONTROS['Bateria'].push(aula2({
  titulo: 'As peças de novo e os rudimentos',
  resumo: [...ENCONTROS['Bateria'][0].resumo, insight('Rudimentos', 'D E D E · D D E E', 'Toque simples e toque duplo: a base de tudo na bateria.', 'dedos')],
  completo: [...ENCONTROS['Bateria'][0].completo,
    secao('Rudimentos', `<p>Rudimentos são os movimentos básicos das mãos. Treine na caixa (ou num travesseiro), sempre com o metrônomo.</p>
<dl class="trio">
  <div><dt>Toque simples</dt><dd><b>D E D E</b>: uma mão de cada vez.</dd></div>
  <div><dt>Toque duplo</dt><dd><b>D D E E</b>: duas batidas com cada mão.</dd></div>
</dl>
<p class="destaque">Deixe a baqueta quicar: quem faz o som é o quique, não a força. Comece em 60 BPM.</p>`, 'dedos'),
  ],
  treino: 'Com o metrônomo em 60 BPM: 1 minuto de toque simples (D E D E) e 1 minuto de toque duplo (D D E E). Depois, reconheça bumbo, caixa e chimbal numa música.',
}));

// ---------- Aula 3, 12/12/2026: o resumão das aulas 1 e 2, com todos os instrumentos juntos ----------
// Pedido do professor: o mesmo conteúdo, sem repetir as explicações e mais difícil. Por isso aqui são desafios que
// juntam as duas aulas, com a resposta escondida. Nada de assunto novo (nem aumentado, diminuto ou sus).
const aula3 = ({ resumo, completo, treino }) => ({ id: 'aula-2026-12-12', data: '2026-12-12', numero: 3, titulo: 'Juntando tudo: o resumão das aulas 1 e 2', resumo, completo, treino });
const resposta = (html) => `<details class="resposta"><summary>Ver a resposta</summary><div>${html}</div></details>`;

const RESUMO3 = [
  insight('Raio X da cifra', 'F#m7 = F · # · m · 7', 'Leia da esquerda para a direita: a letra, o sinal, o m e o número. Fá sustenido menor com sétima.', 'notas'),
  insight('Maior e menor', '4 + 3 ou 3 + 4', 'Conte em meios tons: maior é 4 e depois 3. Menor é 3 e depois 4. Vale para qualquer letra.', 'acidente'),
  insight('Atalho do 7', '1 tom abaixo da 1', 'Dá a mesma nota de contar até 7 e voltar meio tom. No A7: Lá desce 1 tom, Sol.', 'notas'),
  insight('Atalho do 9', '1 tom acima da 1', 'No A9: Lá sobe 1 tom, Si (o Si da oitava de cima).', 'notas'),
  insight('Acordes parentes', 'C e Am', 'Têm o Dó e o Mi em comum. O Am7 tem o C inteiro dentro: Lá + Dó, Mi, Sol.', 'cordas'),
  insight('Subir 1 tom', 'Só a letra anda', 'O m, o 7 e o 9 vão junto, sem mudar: Em7 sobe 1 tom e vira F#m7.', 'acidente'),
  insight('Cuidado', 'E e F, B e C', 'São vizinhas de meio tom. Subindo 1 tom, o E vira F# e o B vira C#.', 'alerta'),
  insight('Na banda', 'A voz também está no acorde', 'No Am7, a voz canta um Dó: é melodia, e é também a 3 do acorde.', 'rmh'),
];
const S3 = [
  secao('Raio X de uma cifra comprida', `<p>Cifra comprida assusta, mas é só uma fila de pedaços que você já conhece. Olhe o <b>F#m7</b>:</p>
<div class="tabela"><table class="tabela-simples"><thead><tr><th>Pedaço</th><th>O que diz</th><th>Notas até aqui</th></tr></thead><tbody>
<tr><td><b>F</b></td><td>A letra: Fá</td><td>Fá</td></tr>
<tr><td><b>#</b></td><td>Sobe meio tom: a 1 é Fá#</td><td>Fá#, Lá#, Dó#</td></tr>
<tr><td><b>m</b></td><td>Desce a 3 meio tom</td><td>Fá#, <b>Lá</b>, Dó#</td></tr>
<tr><td><b>7</b></td><td>Soma uma nota em cima</td><td>Fá#, Lá, Dó# + <b>Mi</b></td></tr></tbody></table></div>
<p class="destaque"><b>Sua vez:</b> como se lê, e o que diz cada pedaço de <b>Bb7</b>, <b>C#m</b> e <b>Em7</b>?</p>
${resposta('<p><b>Bb7:</b> Si bemol com sétima (o b minúsculo é bemol). <b>C#m:</b> Dó sustenido menor. <b>Em7:</b> Mi menor com sétima.</p>')}`, 'notas'),
  secao('Tríade de qualquer letra: 4 + 3 ou 3 + 4', `<p>Em vez de decorar cada acorde, conte em <b>meios tons</b> na escala cromática:</p>
<ul class="pontos"><li><b>Maior:</b> da 1 até a 3 são <b>4</b> meios tons; da 3 até a 5, <b>3</b>.</li><li><b>Menor:</b> <b>3</b> e depois <b>4</b>. É por isso que o m desce a 3 e a 5 não sai do lugar.</li></ul>
<p>Agora com letras mais difíceis. No <b>B</b>: do Si, 4 meios tons (Dó, Dó#, Ré, <b>Ré#</b>); do Ré#, mais 3 (Mi, Fá, <b>Fá#</b>). Então <b>B = Si, Ré#, Fá#</b>.</p>
<p class="destaque"><b>Sua vez, no caderno:</b> monte <b>F#m</b>, <b>C#m</b> e <b>G#m</b>.</p>
${resposta('<p><b>F#m</b> = Fá#, Lá, Dó#. <b>C#m</b> = Dó#, Mi, Sol#. <b>G#m</b> = Sol#, Si, Ré#.</p>')}`, 'acidente'),
  secao('O 7 e o 9 sem contar até lá', `<p>Na aula 2 você contou até a 7ª nota e voltou meio tom. O <b>atalho</b> dá a mesma nota:</p>
<dl class="trio">
  <div><dt>7</dt><dd>Desça <b>1 tom</b> a partir da 1. No D7: Ré desce 1 tom, <b>Dó</b>.</dd></div>
  <div><dt>9</dt><dd>Suba <b>1 tom</b> a partir da 1 (e toque na oitava de cima). No D9: Ré sobe 1 tom, <b>Mi</b>.</dd></div>
</dl>
<p class="destaque"><b>Sua vez:</b> que nota o <b>B7</b>, o <b>F#m7</b> e o <b>E9</b> somam? Cuidado com as vizinhas de meio tom.</p>
${resposta('<p><b>B7</b> soma o Lá. <b>F#m7</b> soma o Mi (Fá# desce 1 tom: passa pelo Fá). <b>E9</b> soma o Fá# (Mi sobe 1 tom: passa pelo Fá).</p>')}`, 'notas'),
  secao('Acordes parentes', `<p>Escreva dois acordes um embaixo do outro e procure as notas iguais:</p>
<div class="tabela"><table class="tabela-simples"><thead><tr><th>Acorde</th><th>Notas</th></tr></thead><tbody>
<tr><td><b>C</b></td><td><b>Dó</b>, <b>Mi</b>, Sol</td></tr><tr><td><b>Am</b></td><td>Lá, <b>Dó</b>, <b>Mi</b></td></tr><tr><td><b>Am7</b></td><td>Lá, <b>Dó</b>, <b>Mi</b>, <b>Sol</b></td></tr></tbody></table></div>
<p>O C e o Am têm 2 notas em comum. E o <b>Am7</b> é o C inteiro com um Lá embaixo.</p>
<p class="destaque"><b>Sua vez:</b> quais notas o <b>G</b> e o <b>Em</b> têm em comum? E que acorde está inteiro dentro do <b>Em7</b>?</p>
${resposta('<p>G = Sol, Si, Ré. Em = Mi, Sol, Si. Em comum: <b>Sol e Si</b>. O Em7 = Mi, Sol, Si, Ré tem o <b>G</b> inteiro dentro.</p>')}`, 'cordas'),
  secao('Detetive: que acorde é este?', `<p>Agora ao contrário: você recebe as notas e descobre a cifra. A primeira nota é a 1. Três perguntas resolvem:</p>
<ol class="passos"><li>Qual é a 1? Ela dá a letra.</li><li>Da 1 até a 3 são 4 meios tons (maior) ou 3 (menor, põe o m)?</li><li>Sobrou uma nota? Se está 1 tom abaixo da 1, é 7. Se está 1 tom acima, é 9.</li></ol>
<p class="destaque"><b>Sua vez:</b> (1) Sol, Si, Ré, Fá. (2) Si, Ré, Fá#. (3) Lá, Dó#, Mi, Si. (4) Dó#, Mi, Sol#, Si.</p>
${resposta('<p>(1) <b>G7</b>. (2) <b>Bm</b>. (3) <b>A9</b>. (4) <b>C#m7</b>.</p>')}`, 'alerta'),
  secao('Suba a música 1 tom', `<p>Ficou grave para a igreja cantar? Suba <b>todas</b> as letras a mesma distância. O m, o 7 e o 9 vão junto, sem mudar:</p>
${ligacao('Antes', ['G', '·', 'D', '·', 'Em', '·', 'C'])}
${ligacao('1 tom acima', ['A', '·', 'E', '·', 'F#m', '·', 'D'])}
<p>O Em virou <b>F#m</b>, e não Fm: de Mi para Fá é só meio tom.</p>
<p class="destaque"><b>Sua vez:</b> suba <b>1 tom</b> em <b>C, G, Am7, F</b>. Depois, suba <b>meio tom</b> em <b>E, A, B7</b>.</p>
${resposta('<p>1 tom acima: <b>D, A, Bm7, G</b>. Meio tom acima: <b>F, A#, C7</b>.</p>')}`, 'acidente'),
  secao('Ritmo, melodia e harmonia na mesma hora', `<p>A banda está no <b>Am7</b>. A bateria segura a batida, o baixo toca Lá, o violão toca o acorde e a voz canta um <b>Dó</b>.</p>
<p class="destaque"><b>Sua vez:</b> (1) Quem é ritmo, melodia e harmonia? (2) O Dó da voz é qual número do acorde? (3) Se o acorde virar <b>A7</b>, o Dó ainda combina?</p>
${resposta('<p>(1) Bateria: ritmo. Voz: melodia. Violão: harmonia. O baixo fica entre o ritmo e a harmonia, tocando a 1. (2) É a <b>3</b>. (3) Não: no A7 a 3 é <b>Dó#</b>, e o Dó fica a meio tom dela, por isso soa estranho.</p>')}`, 'rmh'),
];
const CADERNO3 = 'No caderno, sem olhar a aula: monte B, F#m e C#m7, e suba G, D, Em e C 1 tom.';

ENCONTROS['Violão'].push(aula3({
  resumo: [...RESUMO3, insight('No violão', 'Solta, 4 e 7', 'A tríade do E numa corda só: Mi solta, casa 4 (Sol#) e casa 7 (Si). Na casa 3, vira Em.', 'cordas')],
  completo: [...S3, secao('No violão: a tríade numa corda só', `<p>Cada casa é meio tom, então o <b>4 + 3</b> vira casas. Na 6ª corda (Mi): solta é a 1, <b>casa 4</b> é a 3 (Sol#) e <b>casa 7</b> é a 5 (Si).</p>
<p class="destaque"><b>Sua vez:</b> faça o mesmo na 5ª corda (Lá). Em quais casas ficam a 3 e a 5 do <b>A</b>? E a 3 do <b>Am</b>?</p>
${resposta('<p>A 3 do A é a casa 4 (Dó#) e a 5 é a casa 7 (Mi). No Am, a 3 desce para a casa 3 (Dó). As casas são as mesmas em qualquer corda solta.</p>')}`, 'cordas')],
  treino: `${CADERNO3} No violão: toque G, C, D e depois A, D, E, sem parar entre as duas.`,
}));
ENCONTROS['Guitarra'].push(aula3({
  resumo: [...RESUMO3, insight('Na guitarra', '1 tom = 2 casas', 'O desenho do power chord não muda: G5 anda 2 casas e vira A5.', 'cordas')],
  completo: [...S3, secao('Na guitarra: o power chord e a 3 que falta', `<p>O power chord tem só a 1 e a 5. Da 1 até a 5 são <b>7</b> meios tons (4 + 3, ou 3 + 4): por isso o mesmo desenho serve para o maior e para o menor.</p>
<p class="destaque"><b>Sua vez:</b> a cifra pede <b>F#m</b> e você quer tocar power chord. Qual é, e quais são as 2 notas? E para subir esse power chord 1 tom, quantas casas você anda?</p>
${resposta('<p><b>F#5</b>: Fá# (casa 2 da 6ª corda) e Dó# (casa 4 da 5ª). Subir 1 tom são <b>2 casas</b>: vira G#5.</p>')}`, 'cordas')],
  treino: `${CADERNO3} Na guitarra: E5, G5 e depois F#5, A5 (1 tom acima), com palhetada para baixo.`,
}));
ENCONTROS['Baixo'].push(aula3({
  resumo: [...RESUMO3, insight('No baixo', '1 tom = 2 casas', 'Para subir a música 1 tom, o mesmo desenho anda 2 casas para a frente.', 'cordas')],
  completo: [...S3, secao('No baixo: a letra primeiro, depois a 3 e a 5', `<p>Na base você toca a letra. Mas saber a 3 e a 5 ajuda a ir de um acorde ao outro. No <b>A</b>: Lá (corda Lá solta), Dó# (corda Lá, casa 4) e Mi (corda Ré, casa 2).</p>
<p class="destaque"><b>Sua vez:</b> a cifra é <b>F#m7, Bm, E7, A9</b>. Quais notas o baixo toca? E onde fica a 3 se o A virar <b>Am</b>?</p>
${resposta('<p>O baixo toca <b>Fá#, Si, Mi, Lá</b>. No Am, a 3 desce para o Dó: corda Lá, casa 3.</p>')}`, 'cordas')],
  treino: `${CADERNO3} No baixo: toque as letras de G, C e D e depois de A, D e E, com o mesmo desenho 2 casas à frente.`,
}));
ENCONTROS['Teclado'].push(aula3({
  resumo: [...RESUMO3, insight('No teclado', 'C + Lá = Am7', 'Direita no C (Dó, Mi, Sol), esquerda no Lá: as duas mãos juntas tocam Am7.', 'dedos')],
  completo: [...S3, secao('No teclado: dois acordes com a mesma mão', `<p>Deixe a direita parada no <b>C</b> (Dó, Mi, Sol). Com a esquerda no Dó, o acorde é C. Com a esquerda no <b>Lá</b>, vira <b>Am7</b>.</p>
${desenhos([teclado('Am7: Lá + Dó, Mi, Sol', ['A3', 'C4', 'E4', 'G4'], { oitavas: [3, 4] })])}
<p class="destaque"><b>Sua vez:</b> com a direita no <b>G</b> (Sol, Si, Ré), que nota a esquerda toca para virar <b>Em7</b>? E com a direita no <b>D</b>, para virar <b>Bm7</b>?</p>
${resposta('<p>G com <b>Mi</b> na esquerda é Em7 (Mi, Sol, Si, Ré). D com <b>Si</b> na esquerda é Bm7 (Si, Ré, Fá#, Lá).</p>')}`, 'dedos')],
  treino: `${CADERNO3} No teclado: monte B, F#m e C#m contando as teclas, e troque C por Am7 mudando só a mão esquerda.`,
}));
// Na aula 2 a bateria ficou nas peças; na 3 a turma foi uma só. Por isso aqui entra a base da aula 2 antes dos desafios.
ENCONTROS['Bateria'].push(aula3({
  resumo: [I2_CROM, I2_TOM, I2_TRIADE, I2_M, I2_NUM, ...RESUMO3, insight('O beat', 'Chimbal, bumbo e caixa', 'Chimbal em 1 e 2 e 3 e 4 e. Bumbo no 1 e no 3. Caixa no 2 e no 4. Em 60 BPM.', 'rmh')],
  completo: [...COMUM2, ...S3, secao('Na bateria: o beat', `<p>Na aula 3 a bateria montou o <b>beat</b>, o ritmo que segura a maior parte dos louvores. Conte em voz alta "1 e 2 e 3 e 4 e", com o metrônomo em <b>60 BPM</b> (1 clique por segundo):</p>
<div class="tabela"><table class="tabela-simples contagem"><thead><tr><th></th><th>1</th><th>e</th><th>2</th><th>e</th><th>3</th><th>e</th><th>4</th><th>e</th></tr></thead><tbody>
<tr><th>Chimbal</th><td>●</td><td>●</td><td>●</td><td>●</td><td>●</td><td>●</td><td>●</td><td>●</td></tr>
<tr><th>Caixa</th><td></td><td></td><td>●</td><td></td><td></td><td></td><td>●</td><td></td></tr>
<tr><th>Bumbo</th><td>●</td><td></td><td></td><td></td><td>●</td><td></td><td></td><td></td></tr></tbody></table></div>
<dl class="trio">
  <div><dt>Chimbal</dt><dd>Mão direita, em todas: <b>1 e 2 e 3 e 4 e</b>. São 2 batidas por clique.</dd></div>
  <div><dt>Bumbo</dt><dd>Pé direito, no <b>1</b> e no <b>3</b>.</dd></div>
  <div><dt>Caixa</dt><dd>Mão esquerda, no <b>2</b> e no <b>4</b>.</dd></div>
</dl>
<p class="destaque"><b>Sua vez:</b> (1) Quantas batidas de chimbal tem em 1 compasso? (2) No "e", quem toca? (3) No 3, quais peças tocam juntas? (4) E no 4?</p>
${resposta('<p>(1) <b>8</b>. (2) Só o <b>chimbal</b>. (3) <b>Chimbal e bumbo</b>. (4) <b>Chimbal e caixa</b>. Repare: bumbo e caixa nunca tocam juntos neste beat.</p>')}
<p class="dica">Nas Ferramentas, o Groove já vem com esse beat: ligue e toque junto.</p>`, 'rmh')],
  treino: `${CADERNO3} Na bateria: o beat em 60 BPM, contando em voz alta, 4 compassos sem parar.`,
}));

export const encontrosDo = (modulo) => ENCONTROS[modulo] ?? [];
