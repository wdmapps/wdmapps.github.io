# CT Dirceu Sanches (`/dirceu`)

O portal usa Firebase Authentication (e-mail/senha) e Cloud Firestore no projeto `wdm-fight-dirceu` (plano Spark). O acesso administrativo não depende de e-mails no código público nem nas regras: vem de documentos privados em `/admins/{uid}` e, durante a ativação do titular, de `/private/setup.ownerEmail` (consultado apenas pelas regras, nunca legível pelo cliente).

## Regras do Firestore

- `firestore.rules` substitui integralmente as regras do projeto `wdm-fight-dirceu`. Use somente o `firebase.json` desta pasta; o `firebase.json` da raiz pertence ao Shopping.
- Publique a partir de `_dirceu`:

      firebase deploy --only firestore:rules --project wdm-fight-dirceu

- O cadastro do titular no primeiro acesso é liberado por `/private/setup` com o campo `ownerEmail` (e-mail em minúsculas), criado pelo Console ou Admin SDK. Depois que a conta existir e o e-mail estiver confirmado, copie o UID de Authentication para `/admins/{uid}` e remova `/private/setup`.
- `/admins/{uid}` e `/private/setup` têm `allow read, write: if false` para clientes. `exists()`/`get()` nas regras continuam funcionando.
- Nunca grave e-mails, UIDs ou senhas de administradores neste repositório público. Os testes usam apenas domínios fictícios (`example.test`).

## Authentication

- Provedor habilitado: E-mail/senha.
- Em Authentication > Configurações > Domínios autorizados, mantenha `wdmapps.com.br` na lista. Os links de confirmação e recuperação usam `continueUrl` = `https://wdmapps.com.br/dirceu/`.
- O cadastro ("Primeiro acesso") cria a conta e envia o link de confirmação. O painel só é liberado com `emailVerified`.
- "Esqueci a senha" responde de forma neutra para e-mails sem conta.
- Administradores são reconhecidos por `/admins/{uid}` (ou pelo titular em `/private/setup`) e também precisam ter e-mail confirmado e login por senha.

## Testes locais

Requisitos: Node 22+, Java 21+, Firebase CLI e os pacotes `firebase` e `@firebase/rules-unit-testing` instalados em `node_modules` acessível a partir de `_dirceu` (por exemplo, na raiz da cópia de trabalho). As portas dos emuladores estão em `firebase.json` (Auth 9099, Firestore 8080).

    cd _dirceu
    firebase emulators:exec --project demo-dirceu --only firestore "node rules.test.mjs"

Os testes cobrem: anônimo/não verificado, admin por `/admins/{uid}`, titular por `/private/setup`, validação de `private/academy`, auditoria, matrículas, leitura da própria matrícula, avisos de falta, mural, curtidas e bloqueios de escrita.

Antes de publicar, valide também os fluxos de interface com os emuladores Auth + Firestore: cadastro, confirmação de e-mail, login, olho de exibir senha, recuperação de senha, painel administrativo e área do aluno.
