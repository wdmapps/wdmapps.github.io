# CT Dirceu Sanches (`/dirceu`)

O portal usa Firebase Authentication (e-mail/senha) e Cloud Firestore no projeto `wdm-fight-dirceu` (plano Spark). O acesso administrativo não depende de e-mails no código público nem nas regras: vem de documentos privados em `/admins/{uid}` e, durante a ativação do titular, de `/private/setup.ownerEmail` (consultado apenas pelas regras, nunca legível pelo cliente).

O site é estático (GitHub Pages em `https://wdmapps.com.br/dirceu/`), instalável como PWA e mantido fora dos menus públicos do WDM Apps. A pasta `_dirceu/` não é publicada e deve continuar respondendo 404 no site.

## Regras do Firestore

- `firestore.rules` substitui integralmente as regras do projeto `wdm-fight-dirceu`. Use somente o `firebase.json` desta pasta; o `firebase.json` da raiz pertence ao Shopping.
- Publique a partir de `_dirceu`:

      firebase deploy --only firestore:rules --project wdm-fight-dirceu

- O cadastro do titular no primeiro acesso é liberado por `/private/setup` com o campo `ownerEmail` (e-mail em minúsculas), criado pelo Console ou Admin SDK. Depois que a conta existir e o e-mail estiver confirmado, copie o UID de Authentication para `/admins/{uid}` (pode manter `/private/setup`; não é necessário apagar nada).
- `/admins/{uid}`, `/private/setup` e `/passwordFlags/{uid}` não são graváveis pelo cliente (em `passwordFlags`, o próprio usuário só pode ler a sua marcação e alterá-la de `mustChange: true` para `false` com `clearedAt`, após trocar a senha). `exists()`/`get()` nas regras continuam funcionando.
- Troca obrigatória de senha: quando o acesso precisa ser liberado sem depender de e-mail (por exemplo, mensagens do Firebase filtradas pelo Yahoo), o Admin SDK/Identity Toolkit define uma senha temporária forte e marca `emailVerified: true` na conta; em seguida crie `/passwordFlags/{uid}` com `{ mustChange: true, by: <uid-admin>, at: <timestamp> }`. Enquanto `mustChange` for `true`, as regras negam todo o painel para aquele UID. No próximo login o portal mostra a tela "Crie uma nova senha", exige a senha temporária + nova senha (10+ caracteres, diferente da temporária), chama `updatePassword` e só então grava `mustChange: false` e `clearedAt`. Nunca grave e-mails, UIDs, senhas temporárias ou definitivas neste repositório.
- O antigo mural foi removido do portal: não há mais abas nem telas de mural, e `/groups/{g}/posts` e curtidas (`/likes`) ficam sem regra de acesso (negação padrão para todos os clientes).
- Nunca grave e-mails, UIDs ou senhas de administradores neste repositório público. Os testes usam apenas domínios fictícios (`example.test`).

## Modelo de dados

- `/private/academy` (um único documento, gravado com `rev` incremental e auditoria `by`/`at`): `payload` em JSON com `sports`, `students`, `pix` e `roll` (legado). O app salva o estado por transação e mantém `roll` apenas para leitura de dados antigos.
- O painel administrativo deixa de criar e atualizar documentos em `members`, `requests`, `notices` e `absences`. O e-mail do aluno é opcional. O site não exibe área de aluno, pedidos de acesso ou mural. Nenhum dado legado é excluído na publicação. As permissões de coleções antigas no servidor são independentes da troca de interface. Revise as regras legadas antes de reusar o projeto ou liberar novos clientes.
- O índice de cada aluno é a chave das chamadas. Nunca reordene nem remova fisicamente posições de `students`. A ordenação de tela usa cópias.
- Em `finance.js`, `enrolledOn` é a matrícula e `since` é a graduação. Ao abrir uma ficha antiga usa-se a data disponível como referência inicial. Confira a matrícula caso o grau já tenha mudado. `initialDue` determina o primeiro mês, `plans` guarda alterações por competência e `receipts` preserva os valores pagos. Para pagamentos antigos sem preço histórico, o valor inicial é o último conhecido. `paid` mantém os meses pagos e `payLog` as respectivas datas. Uma mensalidade de valor zero não gera cobrança.
- Em `whatsapp.js`, avisos e lembretes abrem um link individual para revisão no WhatsApp. Nenhuma mensagem é enviada automaticamente. O controle de conversas abertas é temporário, sem confirmação de entrega. A baixa é manual. A chave Pix opcional fica no cadastro privado da academia.
- `/audit/{id}`: registro das últimas alterações (admin lê; criação validada com `by`/`at`).
- `/groups/{g}/roll/{AAAA-MM-DD}`: chamada do dia (`present` com os índices dos alunos presentes, `by`, `at`). Antes ficava em `private/academy.payload.roll`; na primeira abertura do admin o histórico legado é migrado em lotes de 400 para as subcoleções e removido do payload.

## Authentication

- Provedor habilitado: E-mail/senha.
- Em Authentication > Configurações > Domínios autorizados, mantenha `wdmapps.com.br` na lista. Os links de confirmação e recuperação usam `continueUrl` = `https://wdmapps.com.br/dirceu/`.
- O cadastro ("Primeiro acesso") cria a conta e envia o link de confirmação. O painel só é liberado com `emailVerified`.
- "Esqueci a senha" responde de forma neutra para e-mails sem conta (e também quando o Firebase está com a privacidade de e-mail aprimorada, mesmo para e-mails que não existem). O envio padrão do Firebase usa `noreply@<projeto>.firebaseapp.com`; no plano Spark não há SMTP próprio, e provedores como o Yahoo costumam filtrar/rejeitar essas mensagens. Para acesso crítico, use senha temporária + troca obrigatória (acima) em vez de depender do e-mail.
- Administradores são reconhecidos por `/admins/{uid}` (ou pelo titular em `/private/setup`) e também precisam ter e-mail confirmado e login por senha.
- No primeiro login com senha temporária, o portal bloqueia o painel até a troca de senha (`/passwordFlags/{uid}` com `mustChange: true`); a tela de troca não pode ser fechada e a senha nova precisa ter 10+ caracteres e ser diferente da temporária.
- "Manter conectado neste aparelho" (`#keep`, desmarcado por padrão) escolhe `browserLocalPersistence` ou `browserSessionPersistence`.
- Após a autenticação, apenas a leitura autorizada de `private/academy` libera o painel. Criar conta não concede acesso administrativo.
- Ações sensíveis da conta (alterar senha em "Minha conta") exigem reautenticação com a senha atual.

## PWA, imagens e cache

- `manifest.webmanifest`, `sw.js` e ícones (`favicon.ico`, `favicon-32.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) ficam em `dirceu/`. O service worker só é registrado em `https:` dentro de `app.js`.
- Imagens otimizadas: `arte.webp` e `galeria.webp` (~900 px de largura, em vez dos PNGs originais).
- Sempre que alterar `portal.css`, `gallery.css`, `finance.js`, `whatsapp.js`, `app.js` ou `portal.js`, rode antes de publicar:

      node _dirceu/stamp-assets.mjs

  O script atualiza os sufixos `?v=<hash>` em `dirceu/index.html` e regenera `dirceu/sw.js` com o novo build e a lista de precache. Não edite `sw.js` manualmente. O build muda a cada alteração de CSS/JS, o que limpa o cache antigo no próximo acesso.

## Testes locais

Requisitos: Node 22+, Java 21+, Firebase CLI e os pacotes `firebase` e `@firebase/rules-unit-testing` instalados em `node_modules` acessível a partir de `_dirceu` (por exemplo, na raiz da cópia de trabalho). As portas dos emuladores estão em `firebase.json` (Auth 9099, Firestore 8080).

    cd _dirceu
    firebase emulators:exec --project demo-dirceu --only firestore "node rules.test.mjs"

Os testes cobrem: anônimo/não verificado, admin por `/admins/{uid}`, titular por `/private/setup`, troca obrigatória de senha em `/passwordFlags/{uid}` (bloqueio do painel até a conclusão pelo próprio usuário), validação de `private/academy`, auditoria, matrículas (incluindo listagem admin de `/members`), leitura da própria matrícula, avisos, solicitações de acesso, chamada em subcoleção, faltas (hoje e futuras), bloqueios de escrita e a negação de leitura/escrita do antigo mural (`posts` e curtidas).

Para validar o cálculo das mensalidades, os valores históricos e as mensagens do WhatsApp sem rede, execute na raiz do projeto o comando abaixo.

    node --test _dirceu/admin.test.mjs
