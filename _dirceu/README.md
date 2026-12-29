# CT Dirceu Sanches (`/dirceu`)

O portal usa Firebase Authentication (e-mail/senha) e Cloud Firestore no projeto `wdm-fight-dirceu` (plano Spark). O acesso administrativo não depende de e-mails no código público nem nas regras: vem de documentos privados em `/admins/{uid}` e, durante a ativação do titular, de `/private/setup.ownerEmail` (consultado apenas pelas regras, nunca legível pelo cliente).

O site é estático (GitHub Pages em `https://wdmapps.com.br/dirceu/`), instalável como PWA e mantido fora dos menus públicos do WDM Apps. A pasta `_dirceu/` não é publicada e deve continuar respondendo 404 no site.

## Regras do Firestore

- `firestore.rules` substitui integralmente as regras do projeto `wdm-fight-dirceu`. Use somente o `firebase.json` desta pasta; o `firebase.json` da raiz pertence ao Shopping.
- Publique a partir de `_dirceu`:

      firebase deploy --only firestore:rules --project wdm-fight-dirceu

- O cadastro do titular no primeiro acesso é liberado por `/private/setup` com o campo `ownerEmail` (e-mail em minúsculas), criado pelo Console ou Admin SDK. Depois que a conta existir e o e-mail estiver confirmado, copie o UID de Authentication para `/admins/{uid}` e remova `/private/setup`.
- `/admins/{uid}` e `/private/setup` têm `allow read, write: if false` para clientes. `exists()`/`get()` nas regras continuam funcionando.
- Nunca grave e-mails, UIDs ou senhas de administradores neste repositório público. Os testes usam apenas domínios fictícios (`example.test`).

## Modelo de dados

- `/private/academy` (um único documento, gravado com `rev` incremental e auditoria `by`/`at`): `payload` em JSON com `sports`, `students`, `pix` e `roll` (legado). O app salva o estado por transação e mantém `roll` apenas para leitura de dados antigos.
- Para cada aluno, `app.js` deriva: `paid` (lista de competências `AAAA-MM` pagas), `payLog` (mapa `AAAA-MM` → dados do recebimento/desfazer), `feeMonth` (competência em edição na aba Mensalidades), `rank`, `since` (`AAAA-MM-DD` de início), `gradCount` (treinos desde a última graduação; a meta é `GRAD_GOAL = 40`), `phone`, `birth` (`AAAA-MM-DD`) e `emergency`. O primeiro vencimento é a próxima ocorrência do dia `due` a partir da matrícula (`firstFeeMonth`): quem se matricula depois do dia do vencimento só tem a primeira competência no mês seguinte e não nasce “Em atraso”; competências anteriores à matrícula aparecem como “Em aberto”.
- `/members/{email}`: ficha do aluno (mesmos campos do payload, `groups` com os índices das modalidades e `classes` com os horários). `get` é permitido ao admin e ao próprio aluno; `list` somente ao admin (usado para detectar mudanças de presença/graduação e persistir só o necessário).
- `/notices/{id}`: avisos/comunicados em texto (`title`, `body`, `by`, `at`). Leitura para admin e alunos cadastrados (`member()`); escrita somente admin.
- `/requests/{email}`: solicitação de acesso de uma conta já confirmada (`name`, `phone`, `message`, `email`, `by`, `at`). O próprio usuário cria/consulta/exclui; o admin lista, aprova (cria `/members/{email}` e remove o pedido na mesma transação) ou recusa (remove o pedido).
- `/audit/{id}`: registro das últimas alterações (admin lê; criação validada com `by`/`at`).
- `/groups/{g}/roll/{AAAA-MM-DD}`: chamada do dia (`present` com os índices dos alunos presentes, `by`, `at`). Antes ficava em `private/academy.payload.roll`; na primeira abertura do admin o histórico legado é migrado em lotes de 400 para as subcoleções e removido do payload.
- `/groups/{g}/absences/{key}`: avisos de falta. `key = uid` para a data de hoje e `key = uid_AAAA-MM-DD` para faltas futuras (até 15 dias à frente, fuso de São Paulo).
- `/groups/{g}/posts/{post}` e `/groups/{g}/posts/{post}/likes/{uid}`: mural (imagem WebP/JPEG/PNG em data URL, legenda, autor) e curtidas. Alunos da modalidade (`enrolled(g)`) leem as curtidas de todos e gerenciam apenas a própria curtida.

## Authentication

- Provedor habilitado: E-mail/senha.
- Em Authentication > Configurações > Domínios autorizados, mantenha `wdmapps.com.br` na lista. Os links de confirmação e recuperação usam `continueUrl` = `https://wdmapps.com.br/dirceu/`.
- O cadastro ("Primeiro acesso") cria a conta e envia o link de confirmação. O painel só é liberado com `emailVerified`.
- "Esqueci a senha" responde de forma neutra para e-mails sem conta.
- Administradores são reconhecidos por `/admins/{uid}` (ou pelo titular em `/private/setup`) e também precisam ter e-mail confirmado e login por senha.
- "Manter conectado neste aparelho" (`#keep`, desmarcado por padrão) escolhe `browserLocalPersistence` ou `browserSessionPersistence`.
- A conta autenticada mas ainda sem ficha em `/members` vê a tela de solicitação de acesso, que consulta `/requests/{email}` a cada 6 s e entra automaticamente na área do aluno quando o admin aprova.
- Ações sensíveis da conta (alterar senha em "Minha conta") exigem reautenticação com a senha atual.
- Ajuda no login e links de cobrança usam `waLink`/`WHATSAPP` em `dirceu/app.js` (número atual `5511943872854`; o mesmo número está no link `#whatsHelp` de `dirceu/index.html`). Ao trocar o número, atualize os dois lugares.

## PWA, imagens e cache

- `manifest.webmanifest`, `sw.js` e ícones (`favicon.ico`, `favicon-32.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) ficam em `dirceu/`. O service worker só é registrado em `https:` dentro de `portal.js`.
- Imagens otimizadas: `arte.webp` e `galeria.webp` (~900 px de largura, em vez dos PNGs originais).
- Sempre que alterar `portal.css`, `gallery.css`, `app.js` ou `portal.js`, rode antes de publicar:

      node _dirceu/stamp-assets.mjs

  O script atualiza os sufixos `?v=<hash>` em `dirceu/index.html` e regenera `dirceu/sw.js` com o novo build e a lista de precache. Não edite `sw.js` manualmente. O build muda a cada alteração de CSS/JS, o que limpa o cache antigo no próximo acesso.

## Testes locais

Requisitos: Node 22+, Java 21+, Firebase CLI e os pacotes `firebase` e `@firebase/rules-unit-testing` instalados em `node_modules` acessível a partir de `_dirceu` (por exemplo, na raiz da cópia de trabalho). As portas dos emuladores estão em `firebase.json` (Auth 9099, Firestore 8080).

    cd _dirceu
    firebase emulators:exec --project demo-dirceu --only firestore "node rules.test.mjs"

Os testes cobrem: anônimo/não verificado, admin por `/admins/{uid}`, titular por `/private/setup`, validação de `private/academy`, auditoria, matrículas (incluindo listagem admin de `/members`), leitura da própria matrícula, avisos, solicitações de acesso, chamada em subcoleção, faltas (hoje e futuras), mural, curtidas e bloqueios de escrita.

Os fluxos de interface (cadastro, confirmação de e-mail, login, "Manter conectado", recuperação/alteração de senha, painel administrativo com as seis abas, mensalidades por competência e Pix, avisos, mural com curtidas, migração do histórico legado, solicitação/aprovação/recusa de acesso, área do aluno e avisos de falta) são validados por um E2E Playwright executado à parte, fora do repositório, contra os emuladores Auth + Firestore. Um smoke de produção verifica ainda `index.html`, manifest, service worker, ícones, hashes de cache, ausência de dados administrativos em arquivos públicos e 404 de `/_dirceu/...`.
