# WDM Barber

A demonstração em /barber/ usa o armazenamento do navegador. Os endereços das barbearias usam o Firestore do projeto wdm-barber e um arquivo index.html próprio. Nenhuma conta de loja é criada pelo cadastro de clientes. O titular entra com o e-mail verificado informado na ativação. Use Google ou verifique o link por e-mail e entre novamente.

## Publicar as regras

Use o projeto exclusivo wdm-barber. O firebase.json da raiz do site pertence ao Shopping. As regras do projeto já protegem outras coleções, inclusive barbers. Incorpore apenas o bloco match /barberManual/{shop} de firestore.rules dentro de match /databases/{database}/documents no console. Preserve o restante e confira a versão ativa. O arquivo de regras isolado serve aos testes. Publicá-lo sozinho substituiria as regras anteriores.

## Criar após confirmação do recebimento

Use uma cópia atualizada de main, com Node 22 ou mais recente. Instale firebase-admin@13 em um ambiente administrativo local. Use credenciais de aplicação do Google autorizadas para wdm-barber, fora do diretório do site. Nunca publique senhas, chaves, arquivos .env ou o e-mail de um cliente no repositório. O operador informa TITULAR e LOJA no ambiente do processo. WHATSAPP com DDI e CIDADE são opcionais.

    node _barber/contas.mjs criar nome-da-loja --pago

A operação cria a autorização privada do titular e o catálogo vazio em lote. O script gera nome-da-loja/index.html sem dados privados. Publique apenas essa pasta nova em main. Se houver falha local após a criação do cadastro, use o comando pagina para reconstruir o arquivo. O titular cadastra primeiro os serviços e depois a equipe.

    node _barber/contas.mjs pagina nome-da-loja
    node _barber/contas.mjs suspender nome-da-loja
    node _barber/contas.mjs renovar nome-da-loja --pago

A suspensão preserva os registros. A renovação atualiza a data do último pagamento e reativa o acesso. A decisão sobre vencimento e suspensão é manual. Não há processador de pagamento.

## Testes locais

Instale firebase@11.10.0, @firebase/rules-unit-testing@4, jsdom@26 e firebase-admin@13 na raiz de uma cópia de trabalho. Use o emulador Firestore local na porta 8787 com o projeto demo-barber. Os testes limpam dados desse emulador. Na raiz execute em Bash

    node _barber/interface.test.mjs
    node _barber/test.mjs
    node _barber/sessoes.test.mjs
    FIRESTORE_EMULATOR_HOST=127.0.0.1:8787 node _barber/contas.test.mjs

Antes da primeira entrega, valide com contas reais do titular e do cliente em dispositivos diferentes. Verifique o login Google, o painel, a gravação de uma reserva e o bloqueio do horário. As publicações usam partes de até 640 mil caracteres no Firestore e o limite de arquivo da interface é 2 MB. Acompanhe o consumo do projeto gratuito.
