# Aulas Online — AdoreMore

Cópia das [Aulas de Música da Igreja Metodista em Ceilândia Norte](https://aulas.adoremore.com.br), feita em 2026-12-14 para virar um produto da AdoreMore. Tem banco (D1 `aulasonline-alunos`) e gravações (R2 `aulasonline-gravacoes`) próprios, logo e ícones da AdoreMore; o resto ainda é igual ao das Aulas da igreja.

**Falta para o /admin abrir:** criar no Cloudflare Access um app para `aulasonline.adoremore.com.br/admin*` e pôr o AUD dele em `ACCESS_AUD` no `wrangler.jsonc`. Enquanto estiver vazio, o /admin dá 404 para todos.

## Como era nas Aulas da igreja

- **Site de inscrição:** https://aulasonline.adoremore.com.br
- **Painel da coordenação:** https://aulasonline.adoremore.com.br/admin, com login pelo Cloudflare Access. Tem quatro abas: Inscrições, Alunos, Presença e Conteúdo.
- **Área do aluno:** https://aulasonline.adoremore.com.br/aluno
- **Área do professor:** https://aulasonline.adoremore.com.br/prof

As aulas são de violão, guitarra, baixo, bateria e teclado, aos sábados das 16h às 17h, na EQNN 3/5, Ceilândia Norte. As inscrições vão até 27/11/2026 às 23h59.

## Testes

```
node --test test/
```

`test/aluno.test.mjs` usa o SQLite do Node como D1 de mentira, com as migrations de verdade.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `public/index.html` | A página de inscrição (formulário, estilo e script). |
| `public/img/` | Artes 3D dos instrumentos, geradas no Google Flow. |
| `public/tokens.css`, `public/base.css` | Tokens do tema Hum, gerados pelo Hallmark. Não edite à mão. |
| `src/aluno.js` | A área do aluno: login, sessão, aulas, exercícios, provas, ferramentas e presença do aluno. |
| `src/admin-alunos.js` | Painel `/admin/alunos` (acessos, módulo, mensagem com o login) e `/admin/presenca` (chamada). |
| `src/conteudo.js` | O conteúdo dos módulos: aulas, exercícios e provas com gabarito. |
| `src/desenho.js` | Desenhos de acordes (braço) e do teclado, em SVG. |
| `src/push.js` | Avisos no celular (Web Push): cifra, VAPID e envio para a turma ou o aluno. |
| `src/lembretes.js` | Lembretes por push de quarta e aviso da lição agendada (crons). |
| `public/aluno/avisos.js` | Botão Ativar avisos da aba Eu. |
| `src/comum.js` | Funções usadas por todo o Worker (datas, WhatsApp, domínios). |
| `public/aluno/` | CSS da área do aluno e as ferramentas no navegador (afinador, metrônomo, teclado). |
| `src/index.js` | O Worker: grava as inscrições (`POST /api/inscricao`) e mostra o painel (`/admin`, `/admin/inscricoes.csv`). |
| `migrations/` | Tabela `inscricoes` do banco D1 `aulas-musica-inscricoes`. |
| `test/worker.test.mjs` | Testes da validação e do CSV. |
| `wrangler.jsonc` | Configuração do Worker, do D1 e do domínio. |

## Para onde vão as inscrições

Cada inscrição vai para o banco **D1** no Cloudflare. A coordenação vê tudo em **/admin**:

- um cartão por inscrição, do mais novo para o mais antigo, com a data no horário de Brasília ("há 5 min", "hoje, 14:30", "ontem, 19:17");
- os números: total, inscrições de hoje e menores de idade;
- filtros por instrumento (1ª opção) e por pagamento, e uma busca por nome, WhatsApp ou igreja;
- o botão de **WhatsApp** de cada aluno, que abre a conversa com uma mensagem pronta (para menores, a mensagem é para o responsável);
- o controle de pagamento: em cada inscrição, botões **Entrada**, **2º mês** e **3º mês**. Um toque marca a parcela como paga, com a data, e outro desmarca. No topo aparecem as entradas pagas e o total recebido, e o filtro **Entrada** separa quem já pagou, quem está pendente e quem pediu bolsa;
- as **ofertas de bolsa**: quem ofertou, o valor, se foi para o fundo de bolsas ou para um aluno específico, e o botão para marcar como recebida. No topo aparecem o total ofertado, o total recebido e quantos alunos pediram bolsa;
- nas inscrições de menores, a escolha **WhatsApp é do: aluno / responsável**. As mensagens prontas falam com o dono do número. Se não estiver marcado, a saudação fica neutra ("Olá!") e cita o aluno pelo nome;
- o botão **Excluir**, que pede confirmação e apaga a inscrição de vez (nas prévias de PR ele não apaga nada);
- o botão **Baixar planilha (CSV)**, que abre no Excel ou no Google Planilhas.

A página **/ofertar** (Oferte uma bolsa) grava a oferta e, no fim, mostra o Pix (se houver cobrança para aquele valor em `PIX_COBRANCA`, no `public/ofertar.html`) e o WhatsApp da coordenação com a oferta já escrita. Na inicial, a faixa verde depois do plano leva até ela.

O `/admin` só abre para quem está liberado no app do Cloudflare Access, que precisa cobrir `aulasonline.adoremore.com.br/admin` (o painel fica lá; o `musica.lucasjrdev.com/admin` pode continuar no app, mas só redireciona). O Worker ainda confere a assinatura do Access (`ACCESS_TEAM` e `ACCESS_AUD` no `wrangler.jsonc`): sem ela, responde "Acesso restrito". Para liberar mais alguém da coordenação, adicione o e-mail na política do app, em Cloudflare > Zero Trust > Access > Aplicativos.

As prévias de PR usam o mesmo banco, mas **não gravam nada**: o formulário mostra sucesso e a inscrição é descartada.

## Área do aluno

Cada inscrição vira um aluno, com:

- **Login:** `nome.sobrenome`, sem acento e sem "da/de/dos". Exemplo: "Maria fernanda nunes da Costa" vira `maria.costa`. Se o login já existir, vira `nome.meio.sobrenome` e, por último, ganha um número.
- **Senha:** o WhatsApp da inscrição, só os números com DDD (`61999990000`). O aluno pode trocar em **Eu**. Se esquecer, a coordenação clica em **Resetar senha** em `/admin/alunos`, e a senha volta a ser o WhatsApp. São 5 tentativas erradas seguidas, e o login fica bloqueado por 15 minutos.
- **Módulo:** começa no 1º instrumento da inscrição. A coordenação troca em `/admin/alunos`.

No `/admin/alunos`, o botão **Gerar acessos** cria o acesso de quem ainda não tem, e o botão **Enviar acesso no WhatsApp** abre a conversa com o endereço, o login e a explicação da senha.

O aluno tem cinco abas:

- **Aulas:** as aulas do módulo e as de teoria, com exercícios para marcar como feitos.
- **Jogos:** no topo, a **trilha** no estilo Duolingo, com as fases da aula 1. Cada fase tem 8 perguntas (o desafio final tem 10) e 3 vidas; quem erra vê a pergunta de novo no fim. As fases dão XP (+5 numa fase perfeita), e a **ofensiva** conta os dias seguidos com fase concluída. Uma fase só abre quando a anterior termina. O progresso fica salvo na tabela `jogos_partidas`, e a coordenação e o professor veem o XP. Logo abaixo vem o **Fliperama**, com jogos de cara de jogo: **Ritmo** (estilo Guitar Hero: as notas Dó a Lá, ou chimbal, caixa e bumbo na bateria, descem pelas pistas e o aluno toca na hora certa; dá para jogar no toque ou nas teclas A S D F G H / J K L, com opção mais devagar), **Memória** (vire as cartas e ache os pares), **Forca musical** (cada letra errada arrebenta uma corda do violão), **Quiz relâmpago** (60 segundos, blocos coloridos e combo) e **Verdadeiro ou falso** (arraste a carta para um lado). O código fica em `public/aluno/arcade.js`, os dados em `arcadeDo()` de `src/jogos.js`, e o recorde fica no aparelho. Embaixo fica o treino livre: o quiz da aula 1, com a resposta na hora, e joguinhos com o material da aula: nome ou letra, mesma nota com outro nome, notas em ordem, ritmo, melodia ou harmonia, qual é a corda, nota na casa, ache a tecla (teclado) e qual é a peça (bateria). Os jogos rodam no navegador (`public/aluno/jogos.js`), e as perguntas ficam em `src/jogos.js`. O recorde fica no aparelho, e nada vai para o banco.
- **Provas:** corrigidas no Worker. O gabarito nunca vai para o navegador, e a coordenação vê a melhor nota.
- **Ferramentas,** que mudam por instrumento: afinador pelo microfone, metrônomo, **troca de acordes** (o acorde muda no tempo do clique), acordes, **notas no braço**, **notas e cifras** (toque para ouvir), **cronômetro de estudo**, teclado virtual e, na bateria, o **groove** (chimbal, caixa e bumbo editáveis, que tocam juntos).
- **Eu:** presença, troca de senha e sair.

**Aulas de sábado:** o que foi dado em sala fica em `src/encontros.js`, uma entrada por aula e por instrumento, em **blocos**. O **resumo** (para quem foi) é feito de cartões de insight: rótulo, o fato em destaque e uma frase. O **completo** (para quem faltou) é feito de seções numeradas, cada uma no seu cartão. Os dois terminam com o **treino em casa**. Na página, abre primeiro o resumo para quem tem presença e o completo para quem tem falta. A aula 1 (28/11) segue as apostilas de iniciação, até a parte dada em sala: partes do instrumento, cordas e notas, cifras, sustenido e bemol, dedos, e ritmo, melodia e harmonia.

Para mudar os exercícios e as provas, edite `src/conteudo.js`.

**Sugestões de correção:** no modo revisão (Conteúdo), cada bloco da aula, exercício, pergunta de prova, pergunta da trilha (depois de verificar), ferramenta e jogo tem o botão **Sugerir**. Ele abre uma caixa que já vem com o lugar e o texto atual. As sugestões, da coordenação e dos professores, ficam em **`/admin/sugestoes`**, onde dá para marcar como feita, reabrir ou excluir. O professor vê as dele em `/prof/sugestoes`.

**Revisar o conteúdo:** em `/admin/conteudo` a coordenação vê a área do aluno de qualquer módulo, exatamente como o aluno vê. Dá para trocar de instrumento no topo, as provas aparecem com o gabarito e nenhum botão grava nada. Os ids ficam gravados no banco, então não troque o id de um exercício ou de uma prova que já está no ar.

A **presença** fica em `/admin/presenca`, com o calendário de **todos os sábados de 28/11/2026 a 25/12/2027**, um mês por vez:

- A chamada usa P (presente), F (falta) e J (falta justificada), e tocar de novo desmarca. Ela só abre no dia da aula ou depois dele.
- **Mudar este sábado:** cada sábado pode virar **online** (com o link da aula) ou **cancelado** (com o motivo). Isso vale também para sábados futuros. Cancelar apaga a chamada daquele dia. Os dias fora do normal ficam na tabela `dias_aula`; um sábado sem linha nela é presencial.
- **Avisar a turma no WhatsApp:** abre o WhatsApp com o aviso pronto, para mandar no grupo.
- O aluno vê a **Próxima aula** no topo da aba Aulas (presencial, online com o botão do link, ou "não vai ter aula") e a própria presença na aba **Eu**.

A sessão do aluno é um cookie assinado com o segredo da tabela `config`. Ela não grava nada, então dá para entrar nas prévias de PR. Mesmo assim, as prévias **não gravam** exercício, prova, senha nem presença.

## Avisos no celular (Web Push)

Na aba **Eu** da área do aluno, o botão **Ativar avisos** inscreve o aparelho (tabela `push_inscricoes`, migração 0020). O Worker avisa na hora quando:

- a coordenação ou o professor **libera uma prova** (só a turma, ou só os alunos do professor);
- o Prof Júnior **comenta uma gravação** pela primeira vez;
- uma **lição de casa** é criada ou publicada já valendo; a agendada avisa no dia em que começa, às 9h17 (cron diário, coluna `licoes.avisada_em`, migração 0021).

**Fila do WhatsApp** (`/admin/insights`, a página abre nela): traz só quem precisa do WhatsApp. Com push ligado, prova, gravação, lição e treino ficam fora (o push avisa); sem acesso, falta e destaque continuam; quem sumiu entra se continuar sumido 3 dias depois do último lembrete por push. **Enviar e próximo** abre o WhatsApp com o texto pronto, registra o envio e passa para o próximo aluno. No domingo, o cron das 9h17 manda também o parabéns por push para o destaque da semana.

**Lembretes automáticos** (`src/lembretes.js`): toda **quarta às 18h** de Brasília, cada aluno com push ativo recebe no máximo um lembrete por semana, se estiver com lição pendente, sumido ou entrando sem treinar. O envio fica em `disparos` com `canal = 'push'` e não conta para a regra de 1 WhatsApp a cada 7 dias das Insights.

Quem pediu "não mandar mais" (`sem_mensagens`) não recebe. Só a produção manda e grava; a prévia não. No iPhone, só funciona com o app na tela de início (iOS 16.4 ou mais novo).

A cifra (RFC 8291) e o VAPID (RFC 8292) são feitos com WebCrypto em `src/push.js`, sem biblioteca. O teste confere a cifra com o exemplo do RFC.

**Chave VAPID:** fica só no secret `VAPID_PRIVATE` (JWK com `x`, `y` e `d`). Sem ele, o botão não aparece e nada é enviado. Para criar (uma vez; trocar a chave desliga os avisos de todo mundo, e cada aluno precisa ativar de novo):

```
node -e "crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']).then(k=>crypto.subtle.exportKey('jwk',k.privateKey)).then(j=>process.stdout.write(JSON.stringify({kty:j.kty,crv:j.crv,x:j.x,y:j.y,d:j.d})))" | npx wrangler secret put VAPID_PRIVATE
```

## Professores

Na aba **Professores** do painel (`/admin/professores`), a coordenação cadastra o professor com nome, e-mail, telefone e instrumentos, e manda o acesso pelo WhatsApp.

- **Acesso:** o professor entra em **/prof** com o **e-mail** e a senha. Até ele trocar, a senha é o **telefone**, só os números com DDD.
- **O que ele vê:** só os alunos dos instrumentos marcados. Com a opção **"Também revisa o conteúdo de todos os instrumentos"**, ele vê e sugere correções no conteúdo de todos, mas a turma e a chamada continuam só as dele.
  - **Chamada:** a mesma tela da presença, mas sem o "Mudar este sábado".
  - **Alunos:** nome, idade, login, presença, exercícios e XP. Sem telefone.
  - **Conteúdo:** o modo revisão, só dos instrumentos dele.
  - **Conta:** trocar a senha.
- **O que ele não vê:** inscrições, pagamentos, ofertas e o painel `/admin`.
- **Segurança:** a sessão é um cookie assinado, separado do aluno, e um cookie de aluno não funciona como professor. Desativar o professor derruba a sessão dele na hora.

## Como o site é atualizado

O Cloudflare Workers Builds está ligado a este repositório:

- **Push ou merge na `main`:** o site e o painel são atualizados sozinhos em cerca de 1 minuto.
- **Pull Request:** o Cloudflare gera uma **URL de prévia**, que aparece no check do PR.

Mudou a tabela? Crie um arquivo novo em `migrations/` e rode, uma vez, antes do merge:

```powershell
npx wrangler d1 migrations apply aulas-musica-inscricoes --remote
```

## Pix da entrada

Depois de enviar a inscrição, quem marcou "Sim, me comprometo" vê o botão **Pagar R$ 50 pelo Pix**. Ele abre a cobrança do Nubank, que tem o QR code e o código "copia e cola" e aceita qualquer banco. Para trocar a cobrança, mude o `href` desse botão no `public/index.html`.

O código "copia e cola" da entrada fica em `PIX_COPIA_COLA`, no `public/index.html`, e aparece no botão "Copiar código Pix de R$ 50". As cobranças da página de oferta (R$ 50, R$ 100 e R$ 150) ficam em `PIX_COBRANCA`, no `public/ofertar.html`. Se trocar uma cobrança no Nubank, troque o link e o código juntos.

O Pix só aparece para quem marcou "Sim, me comprometo". Quem pediu bolsa vê um aviso de que não precisa pagar agora.

## Rodar e testar localmente

```powershell
npx wrangler d1 migrations apply aulas-musica-inscricoes --local
```

```powershell
npx wrangler dev
```

Depois abra http://localhost:8787. O `/admin` local responde "Acesso restrito", porque não há Access.

```powershell
node --test test/worker.test.mjs
```

Depois de 27/11/2026 às 23h59, o formulário some sozinho e a API recusa novas inscrições.
