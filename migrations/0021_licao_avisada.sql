-- Lembretes automáticos (src/lembretes.js): quando a lição de casa já foi avisada por push.
-- Serve para o cron do dia de início não avisar de novo uma lição que já avisou ao ser criada ou publicada.
ALTER TABLE licoes ADD COLUMN avisada_em TEXT;
