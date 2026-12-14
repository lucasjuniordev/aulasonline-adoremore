-- Botão Feedback da área do aluno: problema, sugestão, elogio ou outro, com (se o aluno deixar) a página,
-- a tela, o tipo de aparelho e o navegador. A coordenação lê em /admin/feedback e marca como lido ou resolvido.
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aluno_id INTEGER REFERENCES alunos(id) ON DELETE SET NULL,
  autor TEXT NOT NULL,
  modulo TEXT,
  tipo TEXT NOT NULL,                  -- problema, sugestao, elogio ou outro
  texto TEXT NOT NULL,
  pagina TEXT,                         -- caminho, e o jogo aberto se houver (ex.: /aluno/jogos › groove)
  tela TEXT,                           -- tela e janela (ex.: 390x844, janela 390x664)
  aparelho TEXT,                       -- celular, tablet ou computador
  navegador TEXT,                      -- user agent
  status TEXT NOT NULL DEFAULT 'novo', -- novo, lido ou resolvido
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX feedback_status ON feedback (status, id);
