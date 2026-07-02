# Acesso Central

Sistema para agendamento e acompanhamento de entregas em centros de distribuicao. O projeto cobre o fluxo completo: solicitacao do fornecedor, aprovacao da operacao, entrada na portaria, recebimento, liberacao, relatorios e gestao de acessos.

## Visao geral

O Acesso Central e dividido em tres superficies:

- **Web**: interface React/Vite usada por administradores, operadores e clientes.
- **API**: backend Fastify/TypeScript com autenticacao JWT, regras de perfil, agendas, relatorios, notificacoes e usuarios.
- **Desktop**: empacotamento Electron que abre a mesma interface web para uso local.

## Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, React Hook Form, Zod, Axios e Lucide React.
- **Backend**: Node.js, Fastify, TypeScript, Prisma, PostgreSQL/Neon, JWT, bcrypt, Zod, Nodemailer, Vitest e Supertest.
- **Desktop**: Electron.
- **Deploy**: Render para API, Netlify para web e Neon para PostgreSQL.

## Perfis de acesso

| Perfil | Acesso |
| --- | --- |
| `ADMIN` | Dashboard, Portaria, Janelas, Agendar, Painel TV, Performance e Acessos. |
| `USER` | Dashboard, Portaria, Janelas, Agendar, Painel TV e Performance. |
| `CLIENT` | Agendar e Historico. O cliente ve apenas as proprias solicitacoes. |

## Funcionalidades por tela

### Login

Tela de autenticacao do sistema. Valida email e senha, permite exibir/ocultar a senha e cria a sessao local com token JWT retornado pela API.

![Tela de login](docs/screenshots/01-login.png)

### Dashboard

Painel executivo para operacao interna. Mostra agendas do dia, agendas do mes, volumes recebidos, tempo medio de recebimento, distribuicao por status e resumo de performance. Os cards abrem listas detalhadas relacionadas ao indicador.

![Dashboard operacional](docs/screenshots/02-dashboard.png)

### Portaria

Tela de controle operacional da fila. Permite acompanhar agendamentos por data, fornecedor, pedido e status. A operacao pode confirmar, rejeitar, reagendar, cancelar, registrar chegada na portaria, iniciar recebimento, concluir recebimento e notificar o cliente.

Tambem possui painel de chegada para registrar motorista, documento, telefone, placa, doca e observacoes da entrada.

![Portaria e recebimento](docs/screenshots/03-portaria.png)

### Janelas

Calendario mensal de capacidade. Agrupa os agendamentos por dia, exibe ocupacao, capacidade configurada, dias bloqueados e dias acima da capacidade. A configuracao de janelas por dia da semana fica em modal e e persistida no navegador via `localStorage`.

![Janelas operacionais](docs/screenshots/04-janelas.png)

### Agendar

Fluxo guiado para criar uma solicitacao de entrega. O formulario e dividido em etapas:

1. Identificacao do fornecedor.
2. Caracteristicas da carga.
3. Data e horario desejados.
4. Revisao final antes do envio.

Ao concluir, o agendamento nasce como `PENDING` e aguarda confirmacao da operacao.

![Novo agendamento](docs/screenshots/05-agendar.png)

### Painel TV

Painel de acompanhamento para monitor ou TV da operacao. Atualiza automaticamente a cada 30 segundos e separa os fornecedores por etapa: liberado para chegada, na portaria, em recebimento e liberado. Pode ser aberto em tela cheia.

![Painel TV](docs/screenshots/06-painel-tv.png)

### Performance

Relatorios operacionais por filtros de periodo, status, cliente, fornecedor, pedido e tipo de carga. Exibe totais, volumes, itens e tabela de resultados. Tambem exporta CSV dos agendamentos filtrados.

![Relatorios de performance](docs/screenshots/07-performance.png)

### Acessos

Gestao administrativa de usuarios. Lista nome, email, perfil e status, cria novos usuarios com perfil `ADMIN`, `USER` ou `CLIENT` e permite desativar usuarios ativos.

![Gestao de acessos](docs/screenshots/08-acessos.png)

### Agendar como cliente

Quando o usuario e `CLIENT`, a aplicacao abre direto no fluxo de novo agendamento. O cliente nao acessa telas operacionais, relatorios nem gestao de usuarios.

![Agendamento do cliente](docs/screenshots/09-cliente-agendar.png)

### Historico do cliente

Tela exclusiva do perfil `CLIENT`. Lista as solicitacoes feitas pelo usuario autenticado, permite busca por fornecedor, pedido, carga ou status e abre modal com detalhes da entrega, doca, motorista, nota fiscal e horarios operacionais.

![Historico do cliente](docs/screenshots/10-cliente-historico.png)

## Fluxo operacional

1. Cliente ou operador cria um agendamento.
2. A solicitacao entra como `PENDING`.
3. Administrador ou operador aprova, rejeita, cancela ou reagenda.
4. Quando aprovada, a entrega aparece para chegada na Portaria.
5. A Portaria registra motorista, placa e doca.
6. A operacao inicia o recebimento.
7. A operacao conclui o recebimento e libera o veiculo.
8. Dashboard, Painel TV e Performance refletem os dados atualizados.

## Status de agendamento

| Status | Significado |
| --- | --- |
| `PENDING` | Solicitacao criada e aguardando analise. |
| `APPROVED` | Janela confirmada pela operacao. |
| `CHECKED_IN` | Veiculo registrado na portaria. |
| `RECEIVING` | Recebimento iniciado. |
| `COMPLETED` | Recebimento concluido e veiculo liberado. |
| `REJECTED` | Solicitacao rejeitada. |
| `RESCHEDULED` | Data ou horario alterado. |
| `CANCELED` | Agendamento cancelado. |

## Estrutura do repositorio

```text
.
|-- apps
|   |-- api
|   |   |-- prisma
|   |   `-- src
|   |       |-- routes
|   |       |-- services
|   |       |-- repositories
|   |       `-- tests
|   |-- desktop
|   `-- web
|       `-- src
|           |-- components
|           |-- config
|           `-- screens
|-- docs
|   `-- screenshots
|-- render.yaml
|-- netlify.toml
`-- package.json
```

## Variaveis de ambiente

Use os arquivos de exemplo como referencia e nao versione `.env` real:

- API: `apps/api/.env.example`
- Web: `apps/web/.env.example`
- Raiz: `.env.example`

Principais variaveis da API:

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

Principal variavel da web:

```env
VITE_API_URL=
```

## Rodar localmente

Instale as dependencias na raiz:

```bash
npm install
```

### Modo mock

Use este modo para testar a interface sem banco externo:

```bash
npm run dev:mock --workspace @deliveries/api
npm run dev:web
```

Servicos esperados:

- API mock: `http://127.0.0.1:3333`
- Web: `http://127.0.0.1:5173`

Usuarios demo do mock:

| Perfil | Email | Senha |
| --- | --- | --- |
| ADMIN | `admin@agendamento.com` | `Admin@12345` |
| USER | `operador@agendamento.com` | `Admin@12345` |
| CLIENT | `cliente@agendamento.com` | `Admin@12345` |

### Modo com PostgreSQL/Neon

Configure `DATABASE_URL` e rode:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev:api
npm run dev:web
```

### Desktop

Para abrir a aplicacao via Electron em desenvolvimento:

```bash
npm run electron:dev
```

Para abrir o desktop usando o build do frontend:

```bash
npm run electron:preview
```

Por padrao, o Electron usa `http://127.0.0.1:3333` como API local. Para apontar para outra API, defina `DELIVERY_API_URL`.

### Gerar executavel desktop

O empacotamento desktop usa Electron Builder. Para validar o pacote local sem instalador:

```bash
npm run electron:pack
```

Para gerar instaladores localmente:

```bash
npm run electron:dist
```

Tambem existem comandos por plataforma:

```bash
npm run electron:dist:mac
npm run electron:dist:win
npm run electron:dist:linux
```

Os artefatos sao gerados na pasta `release/`.

### Publicar no GitHub Releases

O workflow `Desktop Release` publica instaladores quando uma tag `v*` e enviada ao GitHub:

```bash
git tag v1.0.0
git push origin v1.0.0
```

O GitHub Actions gera os instaladores para macOS, Windows e Linux e anexa os arquivos na Release da tag.

## Testes e validacao

```bash
npm run typecheck
npm run test:unit
npm run test:integration
npm run test --workspace @deliveries/api
npm run test:coverage --workspace @deliveries/api
npm run build
```

Os testes de integracao usam Supertest contra a aplicacao Fastify, sem depender de porta HTTP real. O modo mock usa repositorios em memoria para desenvolvimento rapido.

## Deploy

### Render

`render.yaml` configura a API:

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

### Netlify

`netlify.toml` configura o frontend:

- Base: `apps/web`
- Build: `npm run build`
- Publish: `dist`
- Redirect SPA: `/* -> /index.html`

Configure `VITE_API_URL` no Netlify apontando para a URL publica da API.

## Seguranca

- Senhas sao armazenadas com bcrypt.
- Rotas privadas usam JWT.
- Acesso e limitado por perfil.
- Cliente acessa apenas dados proprios.
- Entradas sao validadas com Zod.
- Senhas nunca sao retornadas pela API.
- Historico registra acoes relevantes dos agendamentos.
- Secrets devem ficar em variaveis de ambiente, nunca em arquivos versionados.

## Screenshots

Os prints deste README ficam em `docs/screenshots`. Eles foram gerados a partir da aplicacao local em modo mock para documentar o comportamento visual e funcional das telas.
