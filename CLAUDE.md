# Instruções para quem coda na classmore

Leia tudo antes do primeiro commit. Vale para pessoas e para o Claude (ou outra IA) de quem for codar aqui.

A **classmore** é o produto de aulas online de música da **AdoreMore**: violão, guitarra, baixo, bateria e teclado, com professor. O site é https://aulasonline.adoremore.com.br. A AdoreMore é a empresa; a classmore, o VoiceMore e os outros …More são produtos dela, cada um com marca própria.

## 1. Como trabalhar: branch, PR e avaliação

A `main` está travada no GitHub. Ninguém faz commit nem merge direto nela.

1. Faça só o que o Lucas pediu. Ideia nova ou coisa fora do pedido: anote no PR e pergunte; não faça por conta.
2. Atualize a `main` e crie uma branch nova para cada pedido: `git switch main`, `git pull`, `git switch -c <seu-nome>/<assunto-curto>` (exemplo: `ana/pagina-de-professores`).
3. Commits pequenos, com mensagem em português dizendo o que muda.
4. Rode os testes (`node --test test/*.mjs`) antes de cada push. Lógica nova, como regra, parser, dinheiro ou segurança, leva teste.
5. Abra o PR **como rascunho** (`gh pr create --draft`) para a `main`, preenchendo o modelo: o que muda, por quê e como você conferiu. Mudança visual leva print.
6. Quando terminar, tire o rascunho (`gh pr ready`). O PR é avaliado pelo Lucas com o Jarvis (o Claude da coordenação), que revisa o código.
7. Só o Lucas aprova. Depois do "pode" dele, a coordenação mescla e publica. **Você não mescla e não publica.**

O teste automático (GitHub Actions, check `testes`) roda em todo PR. PR com teste falhando não entra.

## 2. O que você não faz nunca

- **Não publica:** nada de `npx wrangler deploy`, `wrangler secret`, `wrangler d1 ... --remote` ou `wrangler r2 ... --remote`. Banco, gravações e chaves de produção são só da coordenação.
- **Não mexe na `main`:** sem push, sem force push, sem apagar branch dos outros, sem reescrever histórico já enviado.
- **Não põe segredo no código.** O repositório é **público**. Token, chave, senha, `.env`, dado de aluno, telefone ou e-mail real não entram em commit nem em PR. Os segredos ficam no Cloudflare (`MP_ACCESS_TOKEN`, `VAPID_PRIVATE`). Se algum vazar, avise o Lucas na hora.
- **Não usa dado real em teste.** Só nomes e telefones fictícios (exemplo: "Teste Ficticio", `(61) 90000-0001`, `teste@exemplo.com`).
- **Não traz de volta a igreja.** As aulas da igreja são outro projeto (aulas.adoremore.com.br, repositório `aulas-musica-metodista`). Aqui não tem igreja, oferta, chamada, presença nem dia fixo de aula.
- **Não adiciona dependência** sem pedido. O projeto não tem `package.json` nem build: é JavaScript puro, módulos ES, rodando no Cloudflare Workers.

## 3. Valores

A AdoreMore é cristã. Nada de temas místicos (oráculo, magia, adivinhação, horóscopo, "energia") nem de bar, balada ou bebida, em texto, imagem, exemplo ou dado de teste.

## 4. Segurança (o código já faz assim; mantenha)

- **HTML:** todo dado que vem do usuário ou do banco passa por `esc()` (`src/comum.js`) antes de entrar no HTML.
- **SQL:** sempre com `?` e `.bind(...)`. Nunca monte SQL concatenando texto do usuário.
- **POST:** confira a origem (`origin === url.origin`), como em `src/aluno.js` (`origemOk`) e `src/admin-alunos.js`.
- **Senhas:** PBKDF2 com sal (`src/aluno.js`). Nunca guarde nem registre senha em texto.
- **Sessões e links assinados:** HMAC com a chave do banco (`chave(env)` em `src/aluno.js`). Ao alterar uma ficha, teste que uma assinatura adulterada é recusada.
- **Provas:** o gabarito fica no Worker; nunca vai para o navegador.
- **/admin:** protegido pelo Cloudflare Access (`ACCESS_AUD`). Não crie caminho para o painel sem essa checagem.
- **Pagamento:** o aviso do Mercado Pago (`/mp/aviso`) nunca confia no corpo da requisição; busca o pagamento de novo na API. Preços ficam em `PRECO` (`src/pagamento.js`) e nos textos de `public/index.html`, `public/aulas.html` e `public/duvidas.html`: mudou um, mude todos e os testes.
- **Prévias** (fora do domínio de produção, `ehProducao`): não gravam nada no banco.
- **Cabeçalhos de segurança** são postos em `src/index.js`. Não os enfraqueça.
- **LGPD:** colete só o necessário. Dado novo de pessoa exige atualizar `public/privacidade.html`.
- **Gravações (R2):** o bucket é privado; só o Worker lê e grava.

## 5. Visual

### Marca classmore

- Logo: o "c" e o "m" num traço só, mais "classmore" em minúsculas (Sora 600). Os arquivos estão em `public/img/` (`classmore.svg` para fundo claro, `classmore-negativa.svg` para fundo escuro, `classmore-assinatura-negativa.svg` com "da adoremore"). Não redesenhe, não estique, não troque a cor do logo.
- O nome é sempre **classmore**, em minúsculas, inclusive no começo da frase. Quando precisar explicar: "classmore, aulas online da AdoreMore".
- Azul da marca: `#2E9CF0` sobre fundo escuro, com texto noite `#0A0B0E` (6,7:1). Sobre fundo claro, use `#1F7FCC`. Branco sobre o azul só em símbolo ou texto grande.

### Site público (`public/*.html`, `public/site.css`): formato tech

- Fundo noite `#0A0B0E`, linhas de 1 px, cantos retos.
- Títulos em Archivo larga (`font-stretch` 118–125 %) e fina (300–400), em caixa alta.
- O azul é a única cor de destaque: botão cheio, plano em destaque, foco. Cada instrumento usa a cor do curso …More, já definida em `site.css` (`--violao`, `--guitarra`, `--baixo`, `--bateria`, `--teclado`).
- Uma animação por página no máximo, e nada se mexe com `prefers-reduced-motion`.
- O topo e o rodapé são iguais em todas as páginas (há teste para isso). Mudou um, mude em todas.

### Área do aluno e do professor (`src/aluno.js`, `src/professor.js`, `public/aluno/`, `public/tokens.css`, `public/base.css`)

Tem tema próprio, claro, com os tokens de `tokens.css`. Siga esses tokens; não misture o formato tech aqui.

### Para tudo

- Acessível: contraste AA, foco visível, rótulo em todo campo, alvo de toque de 44 px, funciona no celular.
- Texto em português correto, com acentos. Frases curtas, voz ativa, palavras do aluno (não do sistema). Botão diz o que faz ("Entrar", "Quero assinar").

## 6. Código

- Leia o código em volta antes de escrever e siga o jeito dele: os helpers de `src/comum.js`, o padrão das rotas em `src/index.js`, o HTML em template string.
- A menor mudança que resolve o pedido por completo. Sem abstração, opção ou configuração "para depois".
- Comentário só para o porquê que o código não mostra. Atalho com limite conhecido leva `// shortcut: <o limite>, <quando melhorar>`.
- **Banco:** mudou tabela? Crie `migrations/00NN_nome.sql` com o próximo número. Nunca edite uma migração antiga. Os testes aplicam todas as migrações num SQLite local.
- **Final de linha:** mantenha o do arquivo. No Windows o git converte para CRLF; não salve arquivos misturando LF e CRLF.
- O `wrangler dev` desta versão não sobe o Worker localmente. Para ver as páginas estáticas, sirva `public/` (por exemplo `python -m http.server` dentro de `public`). As páginas montadas pelo Worker são conferidas pela coordenação depois de publicar.

## 7. Mapa do repositório

| Onde | O que é |
| --- | --- |
| `public/*.html`, `site.css`, `site.js` | Site público: Início, Aulas, Assinar, Área do aluno, Professores, Dúvidas, Privacidade. |
| `public/aluno/`, `tokens.css`, `base.css` | CSS e scripts da área do aluno. |
| `src/index.js` | O Worker: rotas, cabeçalhos e o `/admin`. |
| `src/aluno.js` | Área do aluno: login, sessão, aulas, provas, gravar, Eu, renovação. |
| `src/pagamento.js` | Assinatura pelo Mercado Pago e o aviso `/mp/aviso`. |
| `src/professor.js` | Área do professor (`/prof`) e cadastro de professores. |
| `src/admin-alunos.js`, `src/interesses.js` | Painel da coordenação. |
| `src/conteudo.js`, `src/encontros.js` | Conteúdo dos módulos: aulas, exercícios, provas. |
| `migrations/` | Tabelas do D1. |
| `test/` | Testes (`node --test test/*.mjs`, Node 22.13 ou mais novo). |

Dúvida sobre regra, escopo ou visual: pergunte no PR antes de codar.
