# WDM Barber • implantação da beta

## Escopo

A pasta public contém o cliente conectado. local.cjs implementa o servidor Windows e api/firebase.cjs implementa as funções em nuvem. O servidor local e o Firebase compartilham as regras de negócio em api/core.cjs. No servidor local use somente informações de teste. A função agendada de mensagens e cobranças só está incluída no destino Firebase. Não configure credenciais de produção no iniciador Windows.

O preço é R$ 39,90 mensais por barbearia, sem multiplicação pela quantidade de profissionais. O operador informa a data inicial de acesso. Uma suspensão manual prevalece sobre a validade. O painel de administração fica em /admin/barber/ no servidor da aplicação. A agenda usa o horário de São Paulo.

## Firebase exclusivo

1. No [console Firebase](https://console.firebase.google.com/), crie ou selecione apenas o projeto próprio do WDM Barber. Não utilize o projeto do shopping ou do painel. As regras fornecidas bloqueiam todo acesso direto ao Firestore. Nunca as implante sobre uma base compartilhada.
2. Registre o app web. Ative Google e E-mail/Senha em Authentication. Autorize wdmapps.com.br e o domínio Firebase Hosting. Crie o Firestore em modo nativo, preferencialmente em São Paulo. Crie a conta do administrador no Authentication, anote o UID e confirme o e-mail. O acesso de plataforma é validado pelo UID no servidor.
3. Copie api/env.exemplo para api/.env e preencha os campos com a configuração web, os endereços HTTPS exatos e o UID. Mantenha o JSON de BARBER_WEB_CONFIG em uma única linha entre aspas simples. Não adicione chaves de servidor ao cliente.
4. No ambiente de implantação, use Node.js 22 e Firebase CLI com a conta correta. Revise custos antes de associar faturamento. A publicação das funções requer o plano Blaze. Consulte a [documentação das funções](https://firebase.google.com/docs/functions/get-started) e a [configuração de segredos](https://firebase.google.com/docs/functions/config-env). O código não ativa planos automaticamente.
5. Na raiz do pacote execute os comandos abaixo. Substitua ID_DO_PROJETO em todas as linhas. Informe como segredo um objeto JSON em uma linha no formato de api/integracoes.exemplo.json. Para testar sem integrações use {}. Não grave segredos no repositório.

```sh
npm ci --prefix api
firebase login
firebase projects:list
firebase functions:secrets:set BARBER_INTEGRATIONS --format=json --project ID_DO_PROJETO
firebase deploy --only firestore:rules,functions:barber,hosting --project ID_DO_PROJETO
```

6. Abra o Hosting do projeto em /admin/barber/, entre como administrador e cadastre a barbearia com o e-mail verificado do proprietário. Confira o acesso com contas independentes. Em cada loja nova edite o profissional inicial, preços e serviços. Ative-o quando os horários estiverem corretos.
7. O Hosting já encaminha /nome-da-loja/ ao app. Para o GitHub Pages, gere as pastas estáticas do domínio WDM Apps com o comando abaixo, informando os identificadores cadastrados. Inspecione o resultado em paginas antes de publicar apenas os diretórios individuais e admin/barber. Preserve as demais rotas do site e substitua a demonstração somente após o teste de ponta a ponta.

```sh
node gerar-paginas.cjs https://ID_DO_PROJETO.web.app/api imperial
```

## Integrações

- Cloudinary recebe fotos e vídeos com assinatura gerada no servidor. Configure CLOUD_NAME, CLOUD_KEY e CLOUD_SECRET. Limite de envio de 10 MB. Os arquivos publicados no feed ficam públicos. Use apenas materiais autorizados.
- Mercado Pago usa MP_TOKEN e a [assinatura sem plano com pagamento pendente](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/integration-configuration/subscription-no-associated-plan/pending-payments). Teste com credenciais de teste e sem cobrança real. O retorno do checkout sozinho não libera o acesso. A consulta autenticada confere referência, valor, periodicidade, dados de cobrança e próxima data. Confirme o fluxo completo em homologação. Em caso de falha ao criar o pedido, confira o painel do provedor antes de tentar uma nova assinatura. Um registro preso em “criando” exige conciliação pelo operador.
- WhatsApp manual usa o link com mensagem pronta e exige o envio pelo usuário. Para mensagens automáticas, configure WA_TOKEN, WA_NUMBER_ID, WA_VERSION e WA_TEMPLATE. É necessário um modelo pt_BR aprovado, sem cabeçalho, com cinco parâmetros de corpo em ordem de ação, nome do cliente, barbearia, serviço e data/hora. A cada dez minutos a tarefa busca mensagens pendentes. Os avisos exigem aceite na reserva. O lembrete é programado 24 horas antes para reservas feitas com antecedência maior. Cada envio tem até quatro tentativas. Confira a [documentação da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/).
- Após alterar segredos, publique novamente as funções. Não compartilhe chaves por chat.

## Verificações antes do uso comercial

Execute node --test tests/barber.test.cjs tests/client.test.cjs tests/providers.test.cjs na raiz com Node 24. As respostas dos serviços externos são simuladas. As funções precisam ser verificadas no projeto real. Teste com duas lojas, dois clientes, funcionário e proprietário em navegadores diferentes. Confira cadastro e recuperação de senha, permissão por loja, colisão e cancelamento de reservas, bloqueios e comissões. Valide os provedores em ambiente de teste antes de receber dinheiro ou enviar mensagens.

Esta beta concentra os dados de cada loja em um documento transacional. Há um limite preventivo de 840 mil bytes por loja. Antes de escalar, distribua o histórico, comentários e reservas em subcoleções, adicione proteção contra abuso e política de retenção, monitore custos e configure backups. A publicação em GitHub Pages exige gerar uma pasta por endereço. O cadastro no painel não altera o GitHub automaticamente. A versão atual valida a agenda no envio e oferece atualização manual. Não habilite cobrança real antes da revisão final.
