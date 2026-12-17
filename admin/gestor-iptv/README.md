# Gestor IPTV WDM no WDM Admin

Rota: `/admin/gestor-iptv/`, acessível pelo cartão no painel `/admin/dashboard.html`.

O menu inferior fixo traz Início, Clientes, Financeiro, Histórico, Renovar, Tutoriais e Ajustes, também no celular.

Na aba Clientes, a ordem é: atrasados (vencimento mais antigo primeiro), vencem hoje, a vencer (mais próximo primeiro) e pagos. A ordem também se aplica depois de buscar ou filtrar.

Usa a autenticação Firebase já existente em `../auth.js`. Os dados são gravados no campo `gestorState` do documento Firestore `wdmAdmin/iptv`, preservando o campo `clients` usado pela tela antiga `/admin/iptv/`.

No primeiro acesso, se ainda não existir `gestorState`, os clientes da tela antiga são carregados no novo Gestor. A cópia só é gravada ao realizar a primeira alteração. **Depois disso as duas telas mantêm listas independentes**; alterações feitas em uma não aparecem na outra. Não exclua a tela antiga nem dados dela sem planejar uma migração.

Em **Ajustes → Pix**, cadastre a chave, nome do recebedor e cidade. O código Pix Copia e Cola é gerado por cliente; confirmação do pagamento é manual. O botão WhatsApp abre uma conversa preenchida, sem envio automático.

Os arquivos deste diretório rodam no site estático hospedado pelo GitHub Pages, sem o servidor Node do protótipo local. Testes: `node --test admin/gestor-iptv/*.test.cjs`.
