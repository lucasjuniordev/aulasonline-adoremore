CREATE TABLE inscricoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  nome TEXT NOT NULL,
  idade INTEGER NOT NULL,
  responsavel TEXT,
  whatsapp TEXT NOT NULL,
  igreja TEXT NOT NULL,
  igreja_outra TEXT,
  instrumento1 TEXT NOT NULL,
  instrumento2 TEXT,
  instrumento3 TEXT,
  tem_instrumento TEXT NOT NULL,
  experiencia TEXT NOT NULL,
  pagamento TEXT NOT NULL,
  obs TEXT,
  autorizo TEXT NOT NULL
);
