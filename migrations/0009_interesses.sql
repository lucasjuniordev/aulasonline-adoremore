-- Interesse em outras aulas (voz, som, projeção) e nas turmas online de 2027, deixado na página principal.
-- A coordenação vê em /admin/interesses e chama no WhatsApp quando abrir a turma.

CREATE TABLE interesses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  idade INTEGER NOT NULL,
  whatsapp TEXT NOT NULL,
  areas TEXT NOT NULL,          -- separadas por vírgula, da lista AREAS em src/interesses.js
  instrumento_online TEXT,      -- só quando marcou a turma online
  obs TEXT,
  contatado_em TEXT,            -- quando a coordenação marcou como chamado
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
