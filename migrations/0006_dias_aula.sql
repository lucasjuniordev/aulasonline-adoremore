-- Sábados fora do normal: aula online (com link) ou cancelada (com motivo). Sábado sem linha aqui é aula presencial.
CREATE TABLE dias_aula (
  data TEXT PRIMARY KEY,               -- sábado, "2026-12-05"
  tipo TEXT NOT NULL CHECK (tipo IN ('online', 'cancelada')),
  motivo TEXT,
  link TEXT,                           -- link da aula online (Meet, Zoom...)
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
