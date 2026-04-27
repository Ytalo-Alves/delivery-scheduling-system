# Producao

## Analise atual

- API/backend: `apps/api`.
- Frontend/web: `apps/web`.
- Gerenciador de pacotes: npm workspaces, com `package-lock.json` na raiz.
- Testes unitarios: `apps/api/src/tests/unit`.
- Testes de integracao: `apps/api/src/tests/integration`, usando Vitest e Supertest.
- Prisma: `apps/api/prisma/schema.prisma`, datasource PostgreSQL com `env("DATABASE_URL")`.
- Env API: lidas por `apps/api/src/server.ts` via `dotenv/config` e `process.env`.
- Env web: `VITE_API_URL` lida em `apps/web/src/api.ts`.

## Scripts da API

- `dev`
- `dev:mock`
- `build`
- `start`
- `typecheck`
- `test`
- `test:unit`
- `test:integration`
- `test:coverage`
- `prisma:generate`
- `prisma:migrate`
- `prisma:deploy`
- `prisma:studio`

## Scripts do frontend

- `dev`
- `typecheck`
- `build`
- `preview`

## Validacao local

```bash
npm install
npm run prisma:generate --workspace @deliveries/api
npm run test:unit
npm run test:integration
npm run build
npm audit
```

## Secrets obrigatorios

- `DATABASE_URL`
- `DATABASE_URL_TEST`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `RENDER_API_KEY`
- `RENDER_SERVICE_ID`
- `NETLIFY_AUTH_TOKEN`
- `NETLIFY_SITE_ID`
- `VITE_API_URL`

`RENDER_DEPLOY_HOOK_KEY` e opcional. O workflow atual dispara deploy pela Render API usando `RENDER_API_KEY` e `RENDER_SERVICE_ID`.

## Deploy

Render recebe a API por Git/Blueprint usando `render.yaml`. O build instala dependencias de desenvolvimento com `npm install --include=dev` porque TypeScript, Prisma CLI e tipos sao necessarios durante o build.

Netlify recebe o frontend pelo workflow `.github/workflows/web-ci.yml`, que faz typecheck, build e deploy em `push` para `main`. O `netlify.toml` define base, publish e redirect SPA.

Neon deve fornecer a connection string PostgreSQL via `DATABASE_URL` nos ambientes de producao e teste.
