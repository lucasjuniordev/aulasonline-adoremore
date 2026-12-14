# classmore — aulas online da AdoreMore

Aulas online de violão, guitarra, baixo, bateria e teclado, com professor. A classmore é um produto da AdoreMore. Tem as aulas e o material; os jogos e as ferramentas ficam nos apps …More.

**Vai codar aqui? Leia primeiro o [`CLAUDE.md`](CLAUDE.md):** o fluxo de branch e PR, a segurança e o visual.

- **Site:** https://aulasonline.adoremore.com.br, com Início, Aulas (planos e Avise-me), Área do aluno, Professores, Dúvidas e Privacidade.
- **Área do aluno:** https://aulasonline.adoremore.com.br/aluno
- **Área do professor:** https://aulasonline.adoremore.com.br/prof
- **Painel da coordenação:** https://aulasonline.adoremore.com.br/admin, com login pelo Cloudflare Access.

Banco D1 `aulasonline-alunos` e gravações no R2 `aulasonline-gravacoes`.

**Falta para o /admin abrir:** criar no Cloudflare Access um app para `aulasonline.adoremore.com.br/admin*` e pôr o AUD dele em `ACCESS_AUD` no `wrangler.jsonc`. Enquanto estiver vazio, o /admin dá 404 para todos.

**Assinatura:** cadastro em `/assinar` e pagamento pelo Mercado Pago (R$ 29,99 por mês ou R$ 251,88 por ano), em `src/pagamento.js`, ainda com credencial de teste. O formulário Avise-me grava o contato em `/api/interesse`, e a coordenação também cria o acesso de alunos convidados em `/admin/alunos`.

## Testes

```
node --test test/*.mjs
```

`test/aluno.test.mjs` usa o SQLite do Node como D1 de mentira, com as migrações de verdade.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `public/*.html`, `public/site.css`, `public/site.js` | O site público, no formato tech da AdoreMore. |
| `public/aluno/` | CSS e scripts da área do aluno (gravador, tocador, avisos, Ver e ouvir). |
| `public/tokens.css`, `public/base.css` | Tokens da área do aluno (tema claro, gerado pelo Hallmark). |
| `src/index.js` | O Worker: roteia o site, a área do aluno, a do professor e o painel. |
| `src/aluno.js` | A área do aluno: login, sessão, aulas, exercícios, provas, gravar e Eu. |
| `src/admin-alunos.js` | Painel `/admin/alunos`: acessos, módulo, professor, senha, excluir e o modo revisão do conteúdo. |
| `src/professor.js` | Professores: cadastro em `/admin/professores` e a área `/prof`. |
| `src/conteudo.js`, `src/encontros.js` | O conteúdo dos módulos: aulas, exercícios e provas com gabarito. |
| `src/gravacoes.js` | Gravações que o aluno manda e o comentário do professor. |
| `src/treino.js` | Lição de casa e acompanhamento. |
| `src/push.js`, `src/lembretes.js` | Avisos no celular (Web Push) e lembretes automáticos (crons). |
| `src/interesses.js` | Avise-me: grava o interesse e mostra em `/admin/interesses`. |
| `migrations/` | As tabelas do D1. |

## Alunos

O cadastro do aluno fica na tabela `inscricoes` (nome, idade, responsável e WhatsApp), e o acesso fica em `alunos`.

- **Login:** `nome.sobrenome`, sem acento e sem "da/de/dos". Se já existir, vira `nome.meio.sobrenome` e, por último, ganha um número.
- **Senha:** o WhatsApp do cadastro, só os números com DDD, até o aluno trocar em **Eu**. A coordenação pode voltar a senha para o WhatsApp em `/admin/alunos`.
- **Excluir:** em `/admin/alunos`, o botão **Excluir aluno** apaga o cadastro e, em cascata, o progresso, as provas e as gravações.

O aluno tem quatro abas: **Aulas** (aulas com resumo e conteúdo completo, exercícios e o material), **Provas** (corrigidas no Worker; o gabarito não vai ao navegador), **Gravar** (áudio ou vídeo para o professor comentar) e **Eu** (histórico, certificado, avisos, senha).

As prévias de PR usam o mesmo banco, mas **não gravam nada**.

## Avisos no celular (Web Push)

Na aba **Eu**, o botão **Ativar avisos** inscreve o aparelho. O Worker avisa quando sai prova, lição de casa ou o comentário de uma gravação. Toda quarta às 18h, quem está com lição pendente ou sumido recebe um lembrete (no máximo um por semana).

**Chave VAPID:** fica só no secret `VAPID_PRIVATE` (JWK com `x`, `y` e `d`). Sem ele, o botão não aparece e nada é enviado.

## Professores

Em `/admin/professores`, a coordenação cadastra o professor com nome, e-mail, telefone e instrumentos. Ele entra em **/prof** com o e-mail e, no primeiro acesso, cria uma senha própria. Vê só os alunos marcados para ele: a turma, o treino, a lição de casa e o conteúdo em modo revisão.

## Publicar (só a coordenação)

```powershell
npx wrangler deploy
```

Mudou a tabela? Crie um arquivo novo em `migrations/` e rode, uma vez, antes de publicar:

```powershell
npx wrangler d1 migrations apply aulasonline-alunos --remote
```
