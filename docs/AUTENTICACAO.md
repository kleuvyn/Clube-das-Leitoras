# Autenticação

As sessões usam tokens HMAC assinados, com validade de sete dias. Configure
`SESSION_SECRET` com pelo menos 32 bytes aleatórios no ambiente local e no
ambiente de produção. Se não estiver definido, o sistema deriva uma chave
separada de `DATA_ENCRYPTION_KEY`, que também precisa ter pelo menos 32 bytes.
Um valor dedicado pode ser gerado com:

```sh
openssl rand -base64 48
```

Ao trocar para tokens assinados, sessões emitidas antes da mudança deixam de
ser aceitas; as pessoas precisarão entrar novamente.
