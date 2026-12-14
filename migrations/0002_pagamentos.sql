-- Controle de pagamento das 3 parcelas de R$ 50: guarda quando cada uma foi marcada como paga no painel (UTC).
ALTER TABLE inscricoes ADD COLUMN pago1_em TEXT;
ALTER TABLE inscricoes ADD COLUMN pago2_em TEXT;
ALTER TABLE inscricoes ADD COLUMN pago3_em TEXT;
