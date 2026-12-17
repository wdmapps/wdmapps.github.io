# Gestor IPTV WDM no WDM Admin

Rota: `/admin/gestor-iptv/`, acessível pelo cartão no painel `/admin/dashboard.html`.

O menu inferior fixo traz Início, Clientes, Financeiro, Histórico, Renovar e Ajustes, também no celular.

Na aba Clientes, a ordem é: atrasados (vencimento mais antigo primeiro), vencem hoje, a vencer (mais próximo primeiro) e pagos. A ordem também se aplica depois de buscar ou filtrar.

Os cartões dos clientes ficam vermelhos quando atrasados, amarelo-gema quando vencem hoje ou nos próximos 3 dias, e verdes quando estão em dia ou pagos. O botão WhatsApp é verde.

Telefones aparecem no formato `(11) 9 9999-9999` (ou `(11) 3333-4444` para fixo). No cadastro, a máscara é aplicada enquanto digita; no banco ficam só os dígitos. Clientes antigos com prefixo `55` são exibidos com DDD.

## Instalar no celular

Abra `/admin/gestor-iptv/` pelo navegador do celular e entre com a conta admin. Use o botão **↓** no cabeçalho:

- **Android (Chrome):** confirme o convite de instalação. Se não aparecer, use o menu `⋮ → Instalar aplicativo`.
- **iPhone (Safari):** use `Compartilhar → Adicionar à Tela de Início`.

O app instalado abre em janela própria com o logo WDM IPTV. A conexão com a internet continua necessária para autenticar e sincronizar os dados; offline há apenas uma tela informativa. O service worker fica limitado à pasta `/admin/gestor-iptv/` e não armazena os dados dos clientes.

Usa a autenticação Firebase já existente em `../auth.js`. Os dados são gravados no campo `gestorState` do documento Firestore `wdmAdmin/iptv`, preservando o campo `clients` usado pela tela antiga `/admin/iptv/`.

No primeiro acesso, se ainda não existir `gestorState`, os clientes da tela antiga são carregados no novo Gestor. A cópia só é gravada ao realizar a primeira alteração. **Depois disso as duas telas mantêm listas independentes**; alterações feitas em uma não aparecem na outra. Não exclua a tela antiga nem dados dela sem planejar uma migração.

Em **Ajustes → Pix**, cadastre a chave, nome do recebedor e cidade. O código Pix Copia e Cola é gerado por cliente; confirmação do pagamento é manual. O botão WhatsApp abre uma conversa preenchida, sem envio automático.

Os arquivos deste diretório rodam no site estático hospedado pelo GitHub Pages, sem o servidor Node do protótipo local. Testes: `node --test admin/gestor-iptv/*.test.cjs`.
