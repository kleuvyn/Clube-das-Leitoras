# Autenticação

As sessões usam tokens HMAC assinados, com validade de sete dias. Configure
`SESSION_SECRET` com pelo menos 32 bytes aleatórios no ambiente local e no
ambiente de produção. Se não estiver definido, o sistema deriva uma chave
separada de `DATA_ENCRYPTION_KEY`, que também precisa ter pelo menos 32 bytes.
No celular, a opção de manter a conexão faz os cookies de identificação da
interface persistirem pelo mesmo prazo, inclusive ao fechar o aplicativo PWA.
Ela pode ser desmarcada em aparelhos compartilhados; sair apaga os cookies.
Ao desmarcá-la no celular, o cookie de autenticação também passa a durar apenas
a sessão do navegador. Em aparelhos compartilhados, saia da conta ao terminar.
Um valor dedicado pode ser gerado com:

```sh
openssl rand -base64 48
```

Ao trocar para tokens assinados, sessões emitidas antes da mudança deixam de
ser aceitas; as pessoas precisarão entrar novamente.

Para proteger o login na Vercel, em **Firewall > Configure > New Rule**, crie
uma regra para o caminho exato `/api/auth/login`. Escolha **Rate Limit**, chave
**IP**, janela de 10 minutos e, inicialmente, 10 requisições. Monitore o
tráfego antes de aplicar a ação 429 e ajuste o limite se leitoras compartilharem
uma rede. Revise e publique a regra; não inclua o caminho do cron nela.
O plano Hobby permite uma regra de rate limiting por projeto.

Ative a autenticação em duas etapas nas contas da Vercel e do GitHub e
mantenha os segredos nas variáveis de ambiente, sem compartilhá-los. A troca
de `SESSION_SECRET` invalida as sessões existentes.

Para reduzir a exposição em dispositivos compartilhados, requisições da API e
páginas administrativas, perfil e carteirinha não são mantidas no cache offline.
Imagens de formulários públicos continuam aceitas; uploads diretos de áudio
exigem uma conta de administração ou colaboração.

Contas inativas, bloqueadas ou excluídas não podem entrar nem usar sessões
anteriores em áreas privadas. A administração consulta essas contas em
**Leitoras & WhatsApp > Inativas**, com filtros para bloqueadas e excluídas.
Páginas públicas continuam disponíveis a visitantes sem autenticação.
