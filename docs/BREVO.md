Brevo (Sendinblue) – configuração rápida

1) Conta e validação
- Crie uma conta em https://brevo.com (Sendinblue) e configure o remetente (verificação de domínio / e-mail) conforme instruções da plataforma.

2) Variáveis de ambiente
- Defina no ambiente de produção (Vercel / Render / etc):
  - `BREVO_API_KEY` = (sua API key para Transactional Emails)
  - `BREVO_FROM` = "Clube das Leitoras <no-reply@clubedasleitoras.com.br>" (opcional — há fallback)
  - `NEXT_PUBLIC_SITE_URL` = https://clubedasleitoras.com.br

Observação: o projeto aceita `RESEND_API_KEY`/`RESEND_FROM` como fallback temporário, mas recomendamos mover para `BREVO_*`.

3) Dependência
Execute localmente:

```bash
pnpm add @getbrevo/brevo
```

4) Reinício
- Após configurar as variáveis, redeploy ou reinicie a aplicação.

Livro do mês: configure também `CRON_SECRET` na Vercel. O cron em `vercel.json`
executa diariamente às 12h UTC (9h em Brasília) e envia a leitura do mês a partir
do dia 1º. Se cadastrada após esse horário, a leitura atual é enviada ao salvar.
Falhas de envio são tentadas novamente pelo cron; envios concluídos não são repetidos.
O agendamento depende da implantação em produção na Vercel e da configuração do cron.
No plano Hobby da Vercel, a execução pode ocorrer entre 9h e 9h59; pontualidade
de minuto requer plano compatível com agendamento por minuto.
Se uma execução for interrompida durante um envio, o registro fica em `enviando`;
confira os logs e a entrega no Brevo antes de alterar esse estado manualmente,
para não reenviar uma mensagem que já possa ter sido aceita.

Para configurar `CRON_SECRET`:
1. Gere um segredo aleatório no seu computador com `openssl rand -hex 32`.
2. Na Vercel, abra o projeto e entre em **Settings > Environment Variables**.
3. Adicione a variável `CRON_SECRET`, cole o segredo no campo de valor, marque
   **Production** e selecione o tipo **Secret**. Não compartilhe o valor.
4. Publique as alterações do projeto e faça um novo deploy de produção.
5. Em **Observability > Schedules > Cron Jobs**, confira se o agendamento está
   ativo e verifique os logs após a execução. Confira também `BREVO_API_KEY`.
