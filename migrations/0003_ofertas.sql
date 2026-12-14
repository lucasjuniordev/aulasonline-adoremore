-- Ofertas de bolsa: quem oferta, quanto, para quem (fundo de bolsas ou um aluno específico) e quando a coordenação recebeu.
CREATE TABLE ofertas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  nome TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  valor INTEGER NOT NULL,
  destino TEXT NOT NULL,
  aluno TEXT,
  anonimo TEXT,
  mensagem TEXT,
  recebida_em TEXT
);
