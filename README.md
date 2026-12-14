# FoguCMS

CMS headless escrito em [Fogu](https://fogulang.microaitec.com/), inspirado no Strapi 5:
modelos de conteúdo definidos em tempo de execução, API REST gerada automaticamente,
Draft & Publish e um painel de administração em React.

> **Estado:** fase 4. Funciona: Content-Type Builder, Content Manager,
> API REST com filtros, ordenação, paginação e `populate`, relações, Draft & Publish,
> administradores com sessões, papéis e permissões (por modelo, por campo e "só os
> próprios"), utilizadores da API com registo, login e papéis, definições do projecto, e
> Media Library (pastas, upload para disco ou S3, variantes de imagem, campos `media`).
> Ainda não há i18n, componentes, webhooks, GraphQL nem plugins (ver [Roadmap](#roadmap)).

## Requisitos

- Fogu **0.8.12**
- PostgreSQL 14 ou superior, **na mesma máquina ou numa rede privada**: o `fogu:sql`
  desta versão não liga por TLS.
- Mensagens do PostgreSQL em inglês (`lc_messages = 'en_US.UTF-8'` ou `C`). O Fogu não
  expõe o SQLSTATE, por isso o CMS reconhece violações de unicidade e de chave
  estrangeira pelo texto da mensagem.
- [Bun](https://bun.sh) ou Node 20+ para o painel.

## Arranque

```sh
# base de dados (exemplo com Docker)
docker run -d --name fogucms-pg -e POSTGRES_PASSWORD=lab -p 5432:5432 postgres:17
docker exec fogucms-pg createdb -U postgres fogucms

# servidor (as variáveis estão descritas em .env.example)
export FOGUCMS_DATABASE_URL=postgres://postgres:lab@127.0.0.1:5432/fogucms
export FOGUCMS_CORS_ORIGINS=http://localhost:5173
fogu run app/main.fg        # http://127.0.0.1:1337

# painel
cd admin
bun install
echo VITE_FOGUCMS_URL=http://127.0.0.1:1337 > .env.local
bun run dev                 # http://localhost:5173
```

As migrações do sistema (`migrations/`) correm sozinhas no arranque.
Na primeira visita, o painel pede para criar o **primeiro administrador** (fica super-admin);
depois disso o registo fecha e os outros administradores são convidados em
**Definições → Administradores**.

| Variável | Por omissão | |
|---|---|---|
| `FOGUCMS_DATABASE_URL` | — | obrigatória |
| `FOGUCMS_ADMIN_TOKEN` | — | opcional: token de serviço (32+ caracteres) com poderes de super-admin, para scripts e CI |
| `FOGUCMS_HOST` / `FOGUCMS_PORT` | `127.0.0.1` / `1337` | |
| `FOGUCMS_DB_POOL` | `10` | ligações ao PostgreSQL |
| `FOGUCMS_MAX_BODY` | `10mb` | |
| `FOGUCMS_CORS_ORIGINS` | — | origens separadas por vírgulas |

## Primeiro modelo

```sh
# primeiro administrador (só funciona enquanto não houver nenhum)
curl -X POST http://127.0.0.1:1337/admin/register-admin -H "content-type: application/json" \
  -d '{"firstname":"Ana","lastname":"Silva","email":"ana@exemplo.pt","password":"Segredo-forte-2026"}'

# sessão: o token vem em data.token
TOKEN=$(curl -s -X POST http://127.0.0.1:1337/admin/login -H "content-type: application/json" \
  -d '{"email":"ana@exemplo.pt","password":"Segredo-forte-2026"}' | jq -r .data.token)

curl -X POST http://127.0.0.1:1337/admin/content-types \
  -H "authorization: Bearer $TOKEN" -H "content-type: application/json" \
  -d '{"data":{"kind":"collectionType","singularName":"article","pluralName":"articles",
       "displayName":"Article","attributes":[
         {"name":"title","type":"string","required":true},
         {"name":"slug","type":"uid","targetField":"title"},
         {"name":"content","type":"richtext"}]}}'

curl -X POST "http://127.0.0.1:1337/api/articles?status=published" \
  -H "authorization: Bearer $TOKEN" -H "content-type: application/json" \
  -d '{"data":{"title":"Olá mundo","content":"Primeiro artigo"}}'

# um modelo novo é fechado: o papel Public (id 1) passa a poder listar e ver artigos
curl -X PUT http://127.0.0.1:1337/admin/end-user-roles/1 \
  -H "authorization: Bearer $TOKEN" -H "content-type: application/json" \
  -d '{"data":{"permissions":["api::article.article.find","api::article.article.findOne"]}}'

curl "http://127.0.0.1:1337/api/articles?filters[title][\$containsi]=olá&sort=createdAt:desc"
```

Ou, no painel: **Content-Type Builder → Novo modelo**, depois **Content Manager**, e em
**Definições → Papéis da API → Public** escolha o que se pode ler sem sessão.

## API

### REST pública: `/api`

| Método | Caminho | |
|---|---|---|
| GET | `/api/:plural` | lista (`find`) |
| GET | `/api/:plural/:documentId` | um documento (`findOne`) |
| POST | `/api/:plural` | criar (`create`) |
| PUT | `/api/:plural/:documentId` | alterar (`update`) |
| DELETE | `/api/:plural/:documentId` | apagar (`delete`) |
| GET / PUT / DELETE | `/api/:singular` | single type (`find`, `update`, `delete`) |

Cada pedido precisa da permissão da acção para o modelo (`<uid>.<acção>`, por exemplo
`api::article.article.find`), e quem a dá depende do token:

- **sem token**: o papel **Public** dos utilizadores da API;
- **`Bearer fcu_…`**: o papel do utilizador da API (por omissão, **Authenticated**);
- **`Bearer fcs_…`** ou o token de serviço: as permissões do papel do administrador
  (`read`, `create`, `update`, `delete`; publicar com `?status=published` exige `publish`).

Sem permissão, a resposta é 403. Um modelo novo começa fechado a Public e Authenticated;
os modelos que já existiam antes da fase 3 continuaram legíveis por ambos. Num `populate`,
um modelo relacionado que o papel não pode ler aparece só com `id` e `documentId`.

- O corpo das escritas é `{ "data": { ... } }`. A resposta é `{ data, meta }`; os erros vêm em
  `{ data: null, error: { status, name, message, details } }`.
- Parâmetros:
  - `filters` aceita `$eq $ne $lt $lte $gt $gte $eqi $nei $contains $containsi $notContains $startsWith $endsWith $in $notIn $null $notNull $between $and $or $not`, também através de relações;
  - `sort=campo:asc|desc`;
  - `pagination[page|pageSize]` ou `pagination[start|limit]`, com `withCount`
    (o tamanho de página por omissão vem das definições do projecto);
  - `fields[]`;
  - `populate=*` ou `populate[rel][populate]=...`, até 5 níveis.
- Por omissão só se vê o que está publicado. `?status=draft` é só para administradores; numa escrita,
  `?status=published` publica logo.
- Os campos `private` e `password` nunca saem na API pública.

### Media Library: `/api/upload`

Como no Strapi (as respostas não vêm dentro de `data`). Acções dos papéis da API:
`plugin::upload.find`, `findOne`, `create` e `delete`.

| Método | Caminho | |
|---|---|---|
| POST | `/api/upload` | multipart: `files` (um ou vários) e `fileInfo` (JSON `{ name, alternativeText, caption }`, um por ficheiro) → lista de ficheiros |
| GET | `/api/upload/files` | lista (`pagination[page|pageSize]`, `sort`) |
| GET / DELETE | `/api/upload/files/:id` | um ficheiro |

Um ficheiro é `{ id, documentId, name, alternativeText, caption, width, height, formats,
hash, ext, mime, size, url, provider, … }`, com `size` em KB. Das imagens JPEG, PNG e WebP
geram-se as variantes `thumbnail` (cabe em 245×156) e `small`, `medium` e `large` (500, 750
e 1000 px de largura) quando o original é maior.

Os campos `media` de um modelo (`{ type: "media", multiple, allowedTypes: ["images",
"videos", "audios", "files"] }`) escrevem-se com ids de ficheiros (`cover: 12`,
`gallery: [12, 15]`) e só aparecem nas respostas com `populate`.

### Utilizadores da API: `/api/auth`, `/api/users`

Como no Users & Permissions do Strapi (as respostas não vêm dentro de `data`):

| Método | Caminho | |
|---|---|---|
| POST | `/api/auth/local/register` | `{ username, email, password }` → `{ jwt, user }` (papel Authenticated) |
| POST | `/api/auth/local` | `{ identifier, password }` (email ou username) → `{ jwt, user }` |
| POST | `/api/auth/change-password` | `{ currentPassword, password, passwordConfirmation }` → `{ jwt, user }` |
| POST | `/api/auth/logout` | termina a sessão |
| GET | `/api/users/me` | o utilizador da sessão, com o papel |

- O campo chama-se `jwt` por compatibilidade com os clientes do Strapi, mas o token é opaco
  (`fcu_…`, 30 dias): pode ser revogado, e só o SHA-256 fica na base de dados.
- O registo público pode fechar-se em **Definições → Geral** (`allowRegister`).
- Bloquear uma conta ou mudar-lhe a password termina as sessões dela; mudar a própria
  password devolve um token novo e invalida os antigos.
- Login e registo têm limite de tentativas (429).
- Ainda não há recuperação de password nem confirmação por email (precisam de envio de
  email, previsto para uma fase posterior).

### Administração: `/admin`

Tudo exige `authorization: Bearer <token>`, excepto `GET /init`, `POST /register-admin`
e `POST /login`. O token é o de uma sessão (`fcs_…`) ou o token de serviço.

**Conta e sessões**

| Método | Caminho | |
|---|---|---|
| GET | `/admin/init` | `{ hasAdmin, projectName }`: indica se o registo inicial ainda está aberto |
| POST | `/admin/register-admin` | primeiro administrador (super-admin), já com sessão aberta; depois devolve 403 |
| POST | `/admin/login` | `{ email, password, remember }` → `{ token, expiresAt, user }` |
| POST | `/admin/logout` | termina a sessão actual |
| GET / PUT | `/admin/users/me` | perfil; mudar a password exige `currentPassword` e termina as outras sessões |
| GET | `/admin/users/me/sessions` | sessões activas |
| DELETE | `/admin/users/me/sessions/:id` | termina uma sessão |
| POST | `/admin/users/me/sessions/revoke-others` | termina todas menos a actual |
| GET / POST | `/admin/users` | listar e convidar administradores (super-admin) |
| PUT / DELETE | `/admin/users/:id` | alterar papel, estado ou password, ou apagar (super-admin) |
| GET / PUT | `/admin/settings` | `projectName`, `defaultPageSize`, `allowRegister`; alterar só super-admin |

- As sessões duram 12 horas, ou 30 dias com `remember`. Só se guarda o SHA-256 do token.
- O login tem limite de tentativas: 5 seguidas por email e depois 1 por minuto (devolve 429).
- Não é possível ficar sem nenhum super-admin activo, nem desactivar ou apagar a própria conta.
- Desactivar um administrador ou mudar-lhe a password termina as sessões dele.

**Papéis e permissões dos administradores**

| Método | Caminho | |
|---|---|---|
| GET | `/admin/users/me/permissions` | `{ superAdmin, permissions }` do administrador da sessão |
| GET / POST | `/admin/roles` | listar e criar papéis (super-admin) |
| GET / PUT / DELETE | `/admin/roles/:code` | ver, alterar (nome, descrição, permissões) ou apagar |

Uma permissão é `{ action, subject, fields, ownOnly }`:

- `action`: `read`, `create`, `update`, `delete` ou `publish` (publicar e despublicar);
- `subject`: o uid de um modelo, ou `*` para todos, incluindo os que vierem a ser criados.
  A permissão de um modelo concreto sobrepõe-se à de `*`;
- `fields`: os atributos que a permissão cobre (`null` = todos). Na leitura, os outros não
  aparecem; na escrita, são ignorados, como no Strapi;
- `ownOnly`: só documentos criados pelo próprio administrador.

Papéis de origem: **super-admin** (tudo; não guarda permissões nem se altera), **editor**
(todos os conteúdos, publica) e **author** (cria, e lê, altera e apaga só o que criou; não
publica). O Content-Type Builder, os administradores, os papéis e os utilizadores da API são
só para super-admins. Um papel com administradores não se apaga.

**Media Library** (sujeito `plugin::upload` nas permissões)

| Método | Caminho | |
|---|---|---|
| GET | `/admin/upload/files` | `page`, `pageSize`, `q`, `folder` (id ou `root`; sem ele, todas), `type`, `sort` |
| GET / PUT / DELETE | `/admin/upload/files/:id` | ver (com o caminho da pasta e onde é usado), alterar (`name`, `alternativeText`, `caption`, `folder`) ou apagar |
| POST | `/admin/upload` | multipart: `files`, `folder`, `fileInfo` |
| POST | `/admin/upload/actions/bulk-delete` | `{ files, folders }`: as pastas com todo o conteúdo |
| POST | `/admin/upload/actions/bulk-move` | `{ files, folders, destination }` |
| GET / POST | `/admin/upload/folders` | subpastas (`parent`) e criar `{ name, parent }` |
| GET / PUT / DELETE | `/admin/upload/folders/:id` | ver (com `path`), renomear ou mover, apagar com o conteúdo |
| GET | `/admin/upload/folder-tree`, `/admin/upload/stats` | todas as pastas; espaço e contagens |

As acções são `read`, `create`, `update` e `delete`; `*` não cobre a Media Library. Por
omissão, editor tem tudo e author vê tudo, carrega, e altera e apaga só o que carregou.
Os nomes das pastas são únicos dentro da mesma pasta, e uma pasta não pode ir para dentro
de si mesma.

**Utilizadores da API** (super-admin)

| Método | Caminho | |
|---|---|---|
| GET / POST | `/admin/end-users` | listar (`page`, `pageSize`, `q`, `role`) e criar |
| GET / PUT / DELETE | `/admin/end-users/:id` | ver, alterar (`role`, `blocked`, `confirmed`, `password`…) ou apagar |
| GET / POST | `/admin/end-user-roles` | listar e criar papéis |
| GET / PUT / DELETE | `/admin/end-user-roles/:id` | ver, alterar (`permissions: ["<uid>.<acção>"]`) ou apagar |

Public e Authenticated não se apagam; os utilizadores de um papel apagado passam para
Authenticated. Apagar um modelo apaga as permissões (de administradores e da API) sobre ele.

**Conteúdo**

- `content-types` (escrita só super-admin):
  - listar, obter e ver o histórico;
  - `POST /plan`, que mostra o SQL sem alterar nada;
  - criar, alterar e apagar. Alterações destrutivas (apagar campos, mudar tipos) são recusadas sem `?force=true`.
- `content-manager/:uid` (segundo as permissões do papel; as entradas trazem `createdBy`):
  - CRUD de rascunhos;
  - `/:documentId/actions/(publish|unpublish|discard)`;
  - `/actions/(bulk-delete|bulk-publish|bulk-unpublish)`.
- `dashboard`: contagens dos modelos que o administrador pode ler.

### Saúde

`GET /health/live` e `GET /health/ready`. O segundo verifica a base de dados.

## Modelo de dados

- Cada documento tem um `documentId` (UUID v7) em `fogucms_documents`, e até duas linhas na
  tabela do modelo (`ct_<nome>`): o rascunho (`published_at IS NULL`) e a versão publicada.
  `fogucms_documents` guarda também quem criou e quem alterou por último o documento
  (`created_by_id`, `updated_by_id`), que servem à condição "só os próprios".
- As relações apontam para `documentId`:
  - as `xToOne` guardam-se numa coluna `<campo>_document_id`;
  - as `xToMany` numa tabela de junção `rel_*` com posição;
  - o lado inverso declara-se com `mappedBy`.
- `required` só se verifica ao publicar, como no Strapi: um rascunho pode estar incompleto.
- As alterações de modelos são transaccionais e ficam no histórico (`fogucms_content_type_history`).
- Ficheiros em `fogucms_files` e pastas em `fogucms_folders`; um campo `media` guarda as
  ligações numa tabela `med_*` (`entry_id`, `file_id`, `position`). Apagar um ficheiro tira-o
  dos conteúdos onde estava.
- No disco local, os ficheiros ficam em `FOGUCMS_UPLOAD_DIR` e servem-se em
  `/uploads/<hash><ext>` com `Content-Security-Policy: sandbox` e `nosniff`: um SVG ou HTML
  carregado nunca corre como página do CMS. O tipo das imagens lê-se dos bytes, não do que o
  cliente diz. Com `FOGUCMS_UPLOAD_PROVIDER=s3`, vão para um bucket S3 (AWS, MinIO, R2…).

## Estrutura

```
app/          arranque, configuração e servidor HTTP
core/         erros, base de dados, migrações, eventos, nomes SQL
modules/
  schemas/    definição, validação e DDL dos modelos (Content-Type Builder)
  content/    consultas, validação e serviço de documentos
  admin/      administradores, sessões, papéis, permissões e definições
  users/      utilizadores da API e os seus papéis
  media/      ficheiros, pastas, variantes de imagem e armazenamento (disco ou S3)
api/          REST pública e API de administração
migrations/   SQL do sistema
tests/        testes (PostgreSQL real)
admin/        painel: React + TanStack Router (rotas em src/routes) + HeroUI v3 + Tailwind v4
```

## Testes

```sh
export FOGUCMS_TEST_DATABASE_URL=postgres://postgres:lab@127.0.0.1:5432/fogucms_test
fogu test tests --timeout 60s      # 86 testes
FOGU_ENGINE=vm fogu test tests      # também noutro motor
fogu check app core modules api tests

cd admin && bun run typecheck && bun run build
```

A base de testes é **apagada** em cada ficheiro, e o nome dela tem de conter `test`.

## Notas sobre o Fogu 0.8.12

O código contorna problemas conhecidos desta versão do runtime:

- **Transacções:** uma tarefa que acaba com uma transacção aberta prende a ligação. Todas as
  transacções passam por `core/db.fg` (`tx`), que faz `rollback` num `defer`.
- **Estado partilhado:** com o servidor activo, uma chamada de função pode correr outros
  handlers a meio de uma expressão (`x = x + f()` perde escritas). O CMS não guarda estado
  mutável partilhado entre pedidos; contadores e afins vão para o PostgreSQL.
- **SQL:**
  - nunca se usa `SELECT *`, porque a cache de planos do PostgreSQL falha depois de `ALTER TABLE`;
  - não há quoting de identificadores, por isso `core/ident.fg` só aceita nomes `[a-z0-9_]` e põe-nos entre aspas;
  - os erros não trazem SQLSTATE (ver Requisitos).
- **Cooperativo:** trabalho pesado de CPU num pedido atrasa todos os outros. As listagens têm
  limites (100 por página, 500 valores em `$in`, profundidade 5 em `populate`). Gerar as
  variantes de uma imagem grande também conta: acima de 50 megapíxeis ou 40 MB, a imagem é
  guardada sem variantes.
- **Corpos grandes:** acima de 1 MB, o corpo do pedido vai para disco, e o limite passa a ser o
  de `FOGUCMS_UPLOAD_MAX_SIZE` (também para JSON: o Fogu não aplica `maxBody` a corpos em disco).

## Roadmap

| Fase | Conteúdo | Estado |
|---|---|---|
| 0 | Auditoria do Fogu | feita (relatórios fora deste repositório) |
| 1 | Núcleo, modelos, REST, Draft & Publish, painel | **feita** |
| 2 | Administradores, sessões, settings | **feita** |
| 3 | Utilizadores finais, RBAC, permissões por campo | **feita** |
| 4 | Media Library (upload para disco/S3, miniaturas) | **feita** |
| 5 | i18n, componentes, dynamic zones, webhooks, releases | |
| 6 | Plugins, GraphQL | |
| 7 | Produção: observabilidade, backups, desempenho | |
