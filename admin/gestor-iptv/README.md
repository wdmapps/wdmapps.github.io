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

Usa a autenticação Firebase já existente em `../auth.js`. No formato original, os dados são gravados no campo `gestorState` do documento Firestore `wdmAdmin/iptv`, preservando o campo `clients` usado pela tela antiga `/admin/iptv/`.

No primeiro acesso, se ainda não existir `gestorState`, os clientes da tela antiga são carregados no novo Gestor. A cópia só é gravada ao realizar a primeira alteração. **Depois disso as duas telas mantêm listas independentes**; alterações feitas em uma não aparecem na outra. Não exclua a tela antiga nem dados dela sem planejar uma migração.

Em **Ajustes → Pix**, cadastre a chave, nome do recebedor e cidade. O código Pix Copia e Cola é gerado por cliente; confirmação do pagamento é manual. O botão WhatsApp abre uma conversa preenchida, sem envio automático.

Os arquivos deste diretório rodam no site estático hospedado pelo GitHub Pages, sem o servidor Node do protótipo local. Testes: `node --test admin/gestor-iptv/*.test.cjs`.

## Controle de assinaturas e recebimentos

- Ajustes → Servidores → Créditos: habilite por servidor e informe saldo absoluto e custo unitário atual. Ajustes → Planos define o consumo padrão. Se ele faltar, informe ao renovar. O custo consumido é fixado na renovação e não é uma segunda saída de caixa.
- Marcar pago permite registrar o pagamento isoladamente ou também avançar o vencimento no Gestor. A base é a data maior entre hoje e o vencimento, com ajuste ao último dia do mês. A ativação no painel externo continua manual.
- Suspender não exclui clientes. Os suspensos ficam fora das cobranças, previsões e contagem ativa. O WhatsApp apenas abre uma mensagem. Os avisos do navegador são opcionais por aparelho e dependem de abrir ou manter o Gestor em execução.
- Histórico inclui recibo imprimível e estorno com motivo. Estornos corrigem a movimentação original e devolvem créditos vinculados. Não fazem transferências. Para registros antigos sem o ciclo registrado, a correção é somente financeira.
- As previsões são cumulativas a partir de hoje e usam o próximo vencimento em aberto de cada cliente ativo, sem duplicar mensalidades. Lucro bruto anual considera créditos das vendas pagas, marcado pendente na falta de custo. Registre compras como saídas de caixa.
- O salvamento confere o estado anterior no Firestore em transação. Se outra sessão alterou os dados, recarregue antes de repetir a operação.

## Backup e coleções

Ajustes → Conta mantém exportação e importação JSON. A primeira alteração do dia e cada importação guardam o estado anterior (até sete versões). No formato antigo, cópias comprimidas em gestorCopies são limitadas pelo espaço do documento. Guarde também um JSON fora do Firebase.

Em Ajustes → Conta, Separar em coleções copia o estado para subcoleções de wdmAdmin/iptv: gestor_clients, gestor_servers, gestor_plans, gestor_payments, gestor_expenses e gestor_settings. É necessário que as regras do projeto wdm-admin permitam somente ao administrador as leituras e gravações correspondentes. Não usar regras do Shopping. Se faltar permissão, o formato anterior continua válido. A migração não precisa nem deve alterar credenciais ou permissões automaticamente.

As páginas de cada grupo são cifradas com AES-GCM e referenciadas por gestorLayout no documento pai (inclui chave, índice e versões). Não apague esse documento nem as páginas. A versão congelada de gestorState é preservada. Após a migração a fonte de verdade é gestorLayout. Feche versões antigas antes de operar e exporte o estado atual antes de qualquer reversão. Os dados da página antiga /admin/iptv/ e seu agendamento não são alterados. Para desfazer a migração, restaure primeiro o JSON atualizado no formato pretendido; reverter só o código exibiria o estado congelado.
