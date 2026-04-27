# Sistema de Agendamento de Entregas

Aplicacao web para empresas de distribuicao, industrias e centros de distribuicao controlarem solicitacoes, aprovacoes, historico, notificacoes e relatorios de entregas.

## Tecnologias

- API: Node.js, Fastify, TypeScript, Prisma ORM, PostgreSQL/Neon, JWT, bcrypt, Zod, Vitest e Supertest.
- Web: React, TypeScript, Vite, Tailwind CSS, React Hook Form, Zod e Axios.
- Producao: GitHub Actions, Render, Netlify e Neon.

## Estrutura

```text
.
├── apps
│   ├── api
│   │   ├── prisma
│   │   └── src
│   │       ├── app.ts
│   │       ├── server.ts
│   │       ├── tests/unit
│   │       └── tests/integration
│   └── web
│       └── src
├── .github/workflows
├── docs
├── render.yaml
├── netlify.toml
└── package.json
```

## Variaveis De Ambiente

Nunca versione `.env`. Use apenas os exemplos:

- API: `apps/api/.env.example`
- Web: `apps/web/.env.example`

API:

```env
DATABASE_URL=
DATABASE_URL_TEST=
JWT_SECRET=
JWT_EXPIRES_IN=
NODE_ENV=
PORT=
MAIL_HOST=
MAIL_PORT=
MAIL_USER=
MAIL_PASS=
MAIL_FROM=
APP_URL=
FRONTEND_URL=
```

Web:

```env
VITE_API_URL=
```

## Rodar Localmente

Instale dependencias na raiz:

```bash
npm install
```

API com Neon/PostgreSQL:

```bash
npm run prisma:generate --workspace @deliveries/api
npm run prisma:migrate --workspace @deliveries/api
npm run db:seed --workspace @deliveries/api
npm run dev:api
```

Web:

```bash
npm run dev:web
```

Preview sem banco:

```bash
npm run dev:mock --workspace @deliveries/api
npm run dev:web
```

Usuarios demo do mock:

- ADMIN: `admin@agendamento.com` / `Admin@12345`
- USER: `operador@agendamento.com` / `Admin@12345`
- CLIENT: `cliente@agendamento.com` / `Admin@12345`

## Testes E Build

```bash
npm run typecheck
npm run test:unit
npm run test:integration
npm run test --workspace @deliveries/api
npm run test:coverage --workspace @deliveries/api
npm run build
```

Os testes de integracao usam Supertest contra a aplicacao Fastify importada de `apps/api/src/app.ts`, sem iniciar a porta real da API. A implementacao atual usa repositorios em memoria para CI rapido e deterministico. A estrutura ja aceita `DATABASE_URL_TEST` nos workflows para evoluir testes com banco separado.

## Prisma E Neon

O Prisma usa `env("DATABASE_URL")` em `apps/api/prisma/schema.prisma`.

Comandos principais:

```bash
npm run prisma:generate --workspace @deliveries/api
npm run prisma:migrate --workspace @deliveries/api
npm run prisma:deploy --workspace @deliveries/api
npm run prisma:studio --workspace @deliveries/api
```

Em producao, configure `DATABASE_URL` no Render com a connection string do Neon. Nao coloque a URL real em arquivos versionados.

## CI/CD

Workflows:

- `.github/workflows/api-ci.yml`: typecheck, Prisma generate, testes unitarios, testes de integracao, build da API e deploy no Render apos sucesso.
- `.github/workflows/web-ci.yml`: typecheck, build do frontend e deploy no Netlify em `push` para `main`.

Os deploys da API e do frontend so rodam em `push` para `main` depois das validacoes dos respectivos workflows.

## GitHub Secrets

Configure os secrets no GitHub sem commitar valores reais:

```bash
gh secret set DATABASE_URL
gh secret set DATABASE_URL_TEST
gh secret set JWT_SECRET
gh secret set JWT_EXPIRES_IN
gh secret set RENDER_API_KEY
gh secret set RENDER_SERVICE_ID
gh secret set RENDER_DEPLOY_HOOK_KEY
gh secret set NETLIFY_AUTH_TOKEN
gh secret set NETLIFY_SITE_ID
gh secret set VITE_API_URL
gh secret set MAIL_HOST
gh secret set MAIL_PORT
gh secret set MAIL_USER
gh secret set MAIL_PASS
gh secret set MAIL_FROM
gh secret set FRONTEND_URL
```

`RENDER_DEPLOY_HOOK_KEY` esta documentado para uso futuro. O workflow atual dispara deploy pela Render API usando `RENDER_API_KEY` e `RENDER_SERVICE_ID`.

## Render

O arquivo `render.yaml` prepara a API:

- Root directory: `apps/api`
- Build: `npm install --include=dev && npm run prisma:generate && npm run build`
- Start: `npm run prisma:deploy && npm run start`
- Health check: `/health`

Variaveis obrigatorias no Render:

- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `NODE_ENV`
- `FRONTEND_URL`

Variaveis de email sao opcionais enquanto SMTP nao estiver configurado.

## Netlify

O arquivo `netlify.toml` prepara o frontend:

- Base: `apps/web`
- Build: `npm run build`
- Publish: `dist`
- Redirect SPA: `/* -> /index.html`

Configure `VITE_API_URL` no Netlify com a URL publica da API publicada no Render.
O workflow `Web CI` tambem usa `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` e `VITE_API_URL` para publicar o build automaticamente.

## Branch Main

Regras recomendadas no GitHub:

- Exigir pull request antes de merge.
- Exigir os checks `API CI/CD / Test and Build API` e `Web CI / Build Web`.
- Bloquear merge se testes falharem.
- Exigir branch atualizada antes do merge.
- Bloquear push direto para `main`, se o fluxo do time permitir.

## Seguranca

- Secrets nunca ficam no codigo, README ou arquivos versionados.
- `.env` e variantes estao ignorados.
- Senhas usam bcrypt.
- JWT possui expiracao.
- Rotas privadas usam middleware de autenticacao.
- Acoes sensiveis usam autorizacao por perfil.
- CLIENT acessa apenas dados proprios.
- Entradas sao validadas com Zod.
- Senhas nunca sao retornadas pela API.
- CORS em producao fica restrito a `FRONTEND_URL`/`APP_URL`.
- Historico de agendamentos registra alteracoes relevantes.
