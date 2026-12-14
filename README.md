# FoguCMS

CMS headless escrito em [Fogu](https://fogulang.microaitec.com/), inspirado no Strapi 5:
modelos de conteúdo definidos em tempo de execução, API REST gerada automaticamente,
Draft & Publish e um painel de administração em React.

> **Estado:** fase 2. Funciona: Content-Type Builder, Content Manager,
> API REST com filtros, ordenação, paginação e `populate`, relações, Draft & Publish,
> administradores com sessões e papéis, e definições do projecto.
> Ainda não há RBAC fino, utilizadores finais, media, i18n, webhooks, GraphQL nem
> plugins (ver [Roadmap](#roadmap)).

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

curl "http://127.0.0.1:1337/api/articles?filters[title][\$containsi]=olá&sort=createdAt:desc"
```

Ou, no painel: **Content-Type Builder → Novo modelo**, depois **Content Manager**.

## API

### REST pública: `/api`

| Método | Caminho | |
|---|---|---|
| GET | `/api/:plural` | lista (collection type) |
| GET | `/api/:plural/:documentId` | um documento |
| POST | `/api/:plural` | criar (administrador) |
| PUT | `/api/:plural/:documentId` | alterar (administrador) |
| DELETE | `/api/:plural/:documentId` | apagar (administrador) |
| GET / PUT / DELETE | `/api/:singular` | single type |

- O corpo das escritas é `{ "data": { ... } }`. A resposta é `{ data, meta }`; os erros vêm em
  `{ data: null, error: { status, name, message, details } }`.
- Parâmetros:
  - `filters` aceita `$eq $ne $lt $lte $gt $gte $eqi $nei $contains $containsi $notContains $startsWith $endsWith $in $notIn $null $notNull $between $and $or $not`, também através de relações;
  - `sort=campo:asc|desc`;
  - `pagination[page|pageSize]` ou `pagination[start|limit]`, com `withCount`
    (o tamanho de página por omissão vem das definições do projecto);
  - `fields[]`;
  - `populate=*` ou `populate[rel][populate]=...`, até 5 níveis.
- Por omissão só se vê o que está publicado. `?status=draft` exige um administrador; numa escrita,
  `?status=published` publica logo.
- Os campos `private` e `password` nunca saem na API pública.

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
| GET / PUT | `/admin/settings` | `projectName`, `defaultPageSize`; alterar só super-admin |

- As sessões duram 12 horas, ou 30 dias com `remember`. Só se guarda o SHA-256 do token.
- O login tem limite de tentativas: 5 seguidas por email e depois 1 por minuto (devolve 429).
- Papéis: **super-admin** (tudo, incluindo o Content-Type Builder, administradores e
  definições), **editor** e **author** (conteúdos). As permissões finas chegam na fase 3.
- Não é possível ficar sem nenhum super-admin activo, nem desactivar ou apagar a própria conta.
- Desactivar um administrador ou mudar-lhe a password termina as sessões dele.

**Conteúdo**

- `content-types` (escrita só super-admin):
  - listar, obter e ver o histórico;
  - `POST /plan`, que mostra o SQL sem alterar nada;
  - criar, alterar e apagar. Alterações destrutivas (apagar campos, mudar tipos) são recusadas sem `?force=true`.
- `content-manager/:uid`:
  - CRUD de rascunhos;
  - `/:documentId/actions/(publish|unpublish|discard)`;
  - `/actions/(bulk-delete|bulk-publish|bulk-unpublish)`.
- `dashboard`: contagens.

### Saúde

`GET /health/live` e `GET /health/ready`. O segundo verifica a base de dados.

## Modelo de dados

- Cada documento tem um `documentId` (UUID v7) em `fogucms_documents`, e até duas linhas na
  tabela do modelo (`ct_<nome>`): o rascunho (`published_at IS NULL`) e a versão publicada.
- As relações apontam para `documentId`:
  - as `xToOne` guardam-se numa coluna `<campo>_document_id`;
  - as `xToMany` numa tabela de junção `rel_*` com posição;
  - o lado inverso declara-se com `mappedBy`.
- `required` só se verifica ao publicar, como no Strapi: um rascunho pode estar incompleto.
- As alterações de modelos são transaccionais e ficam no histórico (`fogucms_content_type_history`).

## Estrutura

```
app/          arranque, configuração e servidor HTTP
core/         erros, base de dados, migrações, eventos, nomes SQL
modules/
  schemas/    definição, validação e DDL dos modelos (Content-Type Builder)
  content/    consultas, validação e serviço de documentos
  admin/      administradores, sessões e definições
api/          REST pública e API de administração
migrations/   SQL do sistema
tests/        testes (PostgreSQL real)
admin/        painel: React + TanStack Router (rotas em src/routes) + HeroUI v3 + Tailwind v4
```

## Testes

```sh
export FOGUCMS_TEST_DATABASE_URL=postgres://postgres:lab@127.0.0.1:5432/fogucms_test
fogu test tests --timeout 60s      # 59 testes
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
  limites (100 por página, 500 valores em `$in`, profundidade 5 em `populate`).

## Roadmap

| Fase | Conteúdo | Estado |
|---|---|---|
| 0 | Auditoria do Fogu | feita (relatórios fora deste repositório) |
| 1 | Núcleo, modelos, REST, Draft & Publish, painel | **feita** |
| 2 | Administradores, sessões, settings | **feita** |
| 3 | Utilizadores finais, RBAC, permissões por campo | |
| 4 | Media Library (upload para disco/S3, miniaturas) | |
| 5 | i18n, componentes, dynamic zones, webhooks, releases | |
| 6 | Plugins, GraphQL | |
| 7 | Produção: observabilidade, backups, desempenho | |
