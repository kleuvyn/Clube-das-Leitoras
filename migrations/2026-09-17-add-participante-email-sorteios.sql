ALTER TABLE sorteios_participantes ADD COLUMN participante_email text;

CREATE UNIQUE INDEX IF NOT EXISTS sorteios_participantes_email_mes_base_unique
ON sorteios_participantes (participante_email, mes_base);