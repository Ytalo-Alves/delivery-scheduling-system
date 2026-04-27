# Plano tecnico - Sistema de Agendamento de Entregas

## 1. Arquitetura do projeto

O projeto usa monorepo com duas aplicacoes independentes:

- `apps/api`: API Node.js, Fastify, TypeScript, Prisma, PostgreSQL/Neon, JWT, bcrypt, Zod, Vitest e Supertest.
- `apps/web`: frontend React, TypeScript, Vite, Tailwind CSS, React Hook Form, Zod e Axios.

A API concentra regras de negocio, autenticacao, autorizacao por perfil, validacao, tratamento global de erros e protecao para que clientes acessem apenas seus proprios dados. O frontend apenas consome contratos da API e nunca decide permissoes sensiveis sozinho.

## 2. Modelagem do banco

Modelos Prisma:

- `User`: usuarios ADMIN, USER e CLIENT com senha criptografada em `password_hash`.
- `Schedule`: solicitacoes e agendamentos de entrega com status, dados da carga, nota fiscal e relacionamento com cliente/aprovador.
- `ScheduleHistory`: trilha de auditoria de criacao, edicao e mudancas de status.
- `Notification`: registro de notificacoes enviadas ou pendentes/falhas.

Enums:

- `Role`: `ADMIN`, `USER`, `CLIENT`.
- `LoadType`: `PALETIZADA`, `BATIDA`.
- `ScheduleStatus`: `PENDING`, `APPROVED`, `REJECTED`, `RESCHEDULED`, `CANCELED`, `COMPLETED`.
- `NotificationType`: `APPROVAL`, `REJECTION`, `CANCELLATION`, `RESCHEDULE`, `MANUAL`.
- `NotificationStatus`: `PENDING`, `SENT`, `FAILED`.

## 3. Rotas

Auth:

- `POST /auth/login`
- `POST /auth/logout`
- `GET /auth/me`

Users:

- `POST /users`
- `GET /users`
- `GET /users/:id`
- `PUT /users/:id`
- `PATCH /users/:id/deactivate`

Schedules:

- `POST /schedules`
- `GET /schedules`
- `GET /schedules/:id`
- `PATCH /schedules/:id/approve`
- `PATCH /schedules/:id/reject`
- `PATCH /schedules/:id/cancel`
- `PATCH /schedules/:id/reschedule`
- `PATCH /schedules/:id`

Reports:

- `GET /reports/schedules`
- `GET /reports/schedules/export`

Notifications:

- `POST /notifications/schedules/:id/send`
- `GET /notifications`

Dashboard:

- `GET /dashboard`

## 4. Casos de uso

- Login com email e senha.
- Consulta do usuario autenticado.
- Criacao, listagem, edicao e desativacao de usuarios por ADMIN.
- Solicitacao de agendamento por CLIENT.
- Visualizacao de agendas por ADMIN/USER e apenas proprias agendas por CLIENT.
- Aprovar, recusar, cancelar, remarcar e editar agendamentos por ADMIN/USER.
- Registro automatico de historico em criacao e alteracoes.
- Registro/envio de email em aprovacoes, recusas, cancelamentos, remarcacoes e notificacoes manuais.
- Relatorios filtrados e exportacao CSV.

## 5. Regras de negocio

- Apenas usuarios autenticados acessam a API.
- Apenas ADMIN cria, altera ou desativa usuarios.
- USER pode operar agendamentos e relatorios, mas nao gerencia usuarios.
- CLIENT cria solicitacoes e visualiza apenas dados proprios.
- Senhas usam bcrypt e nunca sao retornadas.
- JWT expira conforme `JWT_EXPIRES_IN`.
- Toda entrada passa por Zod.
- Alteracoes de agendamento gravam historico com estado anterior e novo estado.
- Recusa e cancelamento exigem motivo.
- Remarcacao exige nova data e novo horario.
- Agendamentos cancelados ou concluidos nao podem ser aprovados, recusados ou remarcados.

## 6. Planejamento das telas

- Login.
- Dashboard com indicadores, ultimas solicitacoes e proximas entregas.
- Listagem de agendamentos com filtros.
- Visualizacao por calendario/lista por data.
- Solicitacao de agendamento para CLIENT.
- Detalhes do agendamento com historico e acoes.
- Aprovacao, recusa, cancelamento e remarcacao com confirmacao.
- Usuarios para ADMIN.
- Relatorios com filtros e exportacao CSV.
- Estados de carregamento, sucesso e erro.

## 7. Estrategia de testes

Os testes usam Vitest e Supertest contra a instancia Fastify, com repositorios em memoria para nao depender de credenciais Neon durante CI/local.

Cobertura planejada:

- Login valido e invalido.
- Criacao de usuario por ADMIN.
- Bloqueio de criacao por nao ADMIN.
- Criacao de agendamento por CLIENT.
- CLIENT visualizando apenas proprios agendamentos.
- Aprovar, recusar, cancelar e remarcar.
- Validacoes obrigatorias.
- Controle de permissoes.
- Relatorios.
- Notificacoes.
