# ZERO COST POLICY

Última revisão: 2026-12-01. Orçamento operacional adicional autorizado: **R$ 0,00**.

Esta política se aplica a todo código, automação, integração, build e publicação deste repositório. Uma fatura atual igual a zero não comprova que o próximo uso será gratuito.

## Regras obrigatórias

- Não introduzir upgrades, serviços faturáveis, recargas automáticas, cartões, fallback pago ou habilitação automática de cobrança.
- Usar somente planos gratuitos e franquias atuais que tenham sido confirmados por fonte oficial e painel da conta. Créditos promocionais ou pré-pagos não são uma franquia gratuita permanente.
- Para operações opcionais, reservar consumo antes da chamada; usar limites atômicos, cache, idempotência e retentativas com backoff. Se plano, saldo gratuito, contador, binding ou limite estiver desconhecido/indisponível, falhar fechado com mensagem objetiva.
- Nenhum contador local é garantia financeira do fornecedor. Considerar consumo agregado da conta, concorrência, atraso de métricas e chamadas fora deste aplicativo.
- Em franquias compartilhadas: alertar em 70%, reduzir operações secundárias em 85% e suspender operações opcionais em 95%. Para produtos que faturam excedentes, adotar reserva mais conservadora e não permitir excedente previsto.
- Preservar autenticação, recuperação de conta, exportação, integridade de dados e outras operações essenciais. Limites financeiros nunca justificam apagar dados, arquivos, bancos ou memórias.
- Antes de adicionar qualquer integração, registrar plano, unidade faturada, franquia e comportamento do excedente; medir baseline agregado; identificar cada caminho de chamada; incluir testes isolados para limite, concorrência, falha de contador, 429, timeout, retentativa, renovação e ausência de fallback pago.
- Nunca registrar nem versionar tokens, chaves, saldos, faturas, dados pessoais, payloads privados ou informações de pagamento. Não enviar campanhas nem chamadas faturáveis em testes.

## Recursos compartilhados

Cloudflare Workers Free documenta franquia diária com bloqueio do excedente enquanto a conta permanecer no plano Free; no plano Paid o excedente pode ser cobrado. D1 e KV têm limites diários por conta/namespace que devem ser verificados antes de qualquer aumento de carga. R2 é um produto separado: a franquia Standard inclui 10 GB-mês de armazenamento, 1 milhão de operações Classe A e 10 milhões Classe B; excedentes podem ser cobrados. Workers AI no plano Free interrompe chamadas ao atingir 10.000 neurônios/dia; não tratar estimativas locais como teto do provedor. Observability deve continuar na configuração já aprovada; não ativar traces ou persistência adicional sem necessidade verificada.

Nenhuma alteração deve criar um banco D1 novo sem inventário dos slots gratuitos e aprovação técnica. As franquias Cloudflare são compartilhadas por projetos da conta.

## Classificação e operação

- **A — bloqueado pelo fornecedor:** confirmar que a conta continua Free e que o provedor recusa excedentes antes de cobrar.
- **B — excedente faturável:** proteção local preventiva, reserva antes da operação e limite abaixo da franquia.
- **C — crédito promocional/pré-pago:** bloquear até confirmar crédito gratuito recorrente, período, preço e saldo; manter reserva de segurança.
- **D — pago:** indisponível sem autorização expressa do proprietário.
- **E — não verificado:** indisponível para uso opcional até verificação.

Quando qualquer métrica ultrapassar o limite ou ficar desatualizada, interromper somente a operação opcional afetada. Não presumir que acesso público, chaves administrativas, URL direta, fila ou outro Worker obedece a um guard de aplicativo. A proteção só é completa quando todos os caminhos relevantes foram inventariados e bloqueados antes do excedente.

## Referências oficiais

- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [Cloudflare KV pricing](https://developers.cloudflare.com/kv/platform/pricing/)
- [Cloudflare Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [Cloudflare Observability pricing](https://developers.cloudflare.com/observability/pricing/)
- [Brave Search API help and billing](https://api-dashboard.search.brave.com/documentation/resources/help-feedback)
- [Buttondown pricing](https://buttondown.com/pricing)
- [Google Workspace quota tiers](https://developers.google.com/workspace/guides/quota-usage-tiers)

## Recursos deste projeto

- O bucket R2 de arquivos privados só deve ser acessado por rotas autenticadas e por orçamento app-side reservado no D1 já existente; não criar um banco novo. O limite preventivo atual é 1.000 operações Classe A/mês, 20.000 Classe B/mês, 20 uploads/mês e 100 MiB acumulados, com limite existente de 25 MiB por arquivo.
- Esses limites não são um teto Cloudflare: conferir binding, URLs, filas, credenciais S3 e caminhos administrativos antes de qualquer declaração de proteção total. Enquanto uma credencial administrativa ampla ou caminho externo não estiver mapeado, classificar R2 como proteção parcial.
- Não tornar público, migrar nem excluir arquivos, buckets ou dados. Falha ao confirmar o contador deve bloquear a operação R2 com mensagem clara.

