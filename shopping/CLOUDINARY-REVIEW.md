# Revisão Cloudinary e dependências Blaze — 30/11/2026

## Uploads do Shopping

- Cloud: `mdbbb0io`.
- Preset: `wdm-shopping`, unsigned.
- Único destino: `https://api.cloudinary.com/v1_1/mdbbb0io/image/upload`.
- `shopping-images.mjs` centraliza os uploads de produtos, serviços, perfis,
  logotipos e banners. As alterações de banner/logo recebidas durante a revisão
  foram incorporadas, não sobrescritas.
- Nenhum fallback de upload para Firebase Storage.
- JPG, PNG ou WebP preparados pelo app, menores que 2 MiB.
- A URL deve ser HTTPS, do cloud correto e do tipo `image/upload`.
- A imagem é carregada/decodificada no navegador antes de salvar a URL.
- `imageUrl`/`imagePublicId` e `profileImageUrl`/`profileImagePublicId` são salvos;
  os campos `*Path` ficam vazios para novos uploads (não são caminhos Firebase).
- Documentos migrados que guardam HTTPS Cloudinary em `*Path` continuam legíveis.
- Remover/substituir uma foto não apaga arquivos originais do Firebase.
- Exclusão remota de assets Cloudinary não é feita por unsigned upload:
  imagens substituídas podem continuar no Cloudinary até limpeza administrativa.
- O arquivo legado `product-images.js` é apenas uma entrada de compatibilidade,
  sem salvamento paralelo capaz de contornar serviços/aprovação de anúncios.
- Edições de texto de um perfil secundário usam campos pontuais no Firestore,
  preservando a foto e os outros campos do perfil.
- Não foram publicadas credenciais administrativas nem alteradas/deployadas regras.

**Segurança:** unsigned é uma escolha explícita do projeto, não uma autenticação
de upload. O login é conferido no fluxo do app, mas qualquer cliente que conheça
o preset pode chamar a API diretamente. Configure limites de tamanho, formatos
e uso no próprio preset e monitore consumo no Cloudinary. Não exponha API secrets.
Não foi alterada a configuração remota do preset.

## Testes

```powershell
node --test shopping/tests/shopping-images.test.mjs
```

Os testes verificam preset/destino, ausência de fallback Firebase, erros,
validação da imagem antes do salvamento, perfis e rotas de upload no código.
São testes locais com respostas simuladas, não um novo cadastro real.

Resultado desta revisão: **14 testes passaram**. No navegador, com o código
local atualizado e os dados públicos de produção, foram decodificadas as
13 imagens exibidas na home, as 14 fotos da vitrine de produtos e a foto
do serviço no perfil do prestador. A ampliação da foto também funcionou.
Não houve erros de console nem requisições Firebase Storage durante a
verificação da home/vitrine. O cadastro autenticado de uma nova foto ainda
está pendente; nenhuma foto de teste foi criada automaticamente.

Checklist do teste autenticado (com uma foto escolhida pelo dono):

1. Abrir `/shopping/` com a versão nova, atualizar abas antigas.
2. Confirmar fotos da home, vitrine da loja e prestador; abrir a ampliação.
3. Entrar na conta e escolher um produto/serviço ou perfil para a nova foto.
4. Salvar e verificar na rede o POST apenas para `api.cloudinary.com`, com
   `upload_preset=wdm-shopping`; não deve haver chamada a Firebase Storage.
5. Confirmar `imageUrl` e `imagePublicId` (ou `profileImage*`) no Firestore,
   `*Path` vazio, e foto carregando após recarregar.
6. Editar só o texto do perfil secundário e confirmar que a foto permanece.
7. Em anúncios 18+, confirmar que novo envio continua sujeito à aprovação.
8. Repetir inventário de imagens no Firestore: nenhuma dependência de Storage.

## NÃO voltar ao Spark ainda

Consulta **somente leitura** à API Google Cloud confirmou **15 Cloud Functions
de segunda geração ativas** no projeto `wdm-shopping-d0fab` e billing habilitado:

- Administração: `adminListStores`, `adminListAccounts`, `adminSetFreeAccess`,
  `adminSetStoreStatus`, `adminDeleteStoreAccount`.
- Moderação: `adminModerateAdultProduct`.
- Assinaturas: `adminGrantManualSubscription`, `adminCancelSubscription`,
  `createStripeCheckoutSession`, `createStripePortalSession`, `stripeWebhook`.
- Trial/rotinas: `startFreeTrial`, `expireOwnTrial`, `expireFreeTrials`,
  `expireManualSubscriptions`.

O frontend ainda chama funções de administração/moderação. O arquivo legado
`trial-ui.js` mantém chamadas de trial, mas não é carregado pelo `index.html`
atual; as funções correspondentes continuam implantadas. O código do backend
inclui jobs agendados e limpeza de arquivos Firebase.

A consulta ao Cloud Scheduler retornou **403 (permissão insuficiente)**:
o estado real dos jobs não foi confirmado; não presumir que foram desativados.
Nenhum job, função, assinatura, arquivo ou configuração de billing foi alterado.

Antes de downgrade é preciso decidir e implementar um backend substituto para
as funções necessárias e validar que os recursos de produção não dependem
delas. Não mover operações administrativas para um frontend com regras abertas.
Os originais preservados no bucket continuam existindo e podem gerar consumo;
preservá-los e migrar imagens não equivale a desligar Storage ou zerar custos.

Referência oficial:
https://firebase.google.com/docs/projects/billing/firebase-pricing-plans

O plano se aplica ao projeto todo; serviços Google Cloud pagos/Cloud Run e
novos deploys de Cloud Functions dependem do billing. Testar só a vitrine e
um upload não é suficiente para garantir que o downgrade não cause falhas.
