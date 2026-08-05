# Sistema de Gestão de Ativos, Inventário e Ordens de Serviço de TI

MVP funcional do sistema descrito no projeto: substitui planilhas/Word por uma
plataforma centralizada de gestão de ativos de TI, com a regra de ouro
**Responsável pelo ativo ≠ Usuário atual** aplicada em todo o sistema.

```
Computador (Windows)
   │  Agente PowerShell (inventário)
   ▼
API REST (FastAPI)
   ▼
PostgreSQL
   ▲
Frontend (Next.js) ──── deploy Vercel
```

## Estrutura do repositório

```
itasset-mvp/
├── backend/          FastAPI + SQLAlchemy + PostgreSQL
├── frontend/          Next.js 14 (App Router) + TypeScript + Tailwind
├── agent/              Agente PowerShell de inventário
└── docker-compose.yml  Ambiente local (Postgres + backend)
```

## 1. Rodando localmente

### Backend + banco (via Docker)

```bash
cp backend/.env.example backend/.env    # ajuste os valores
docker compose up --build
```

A API sobe em `http://localhost:8000` (docs interativos em `/docs`).
As tabelas são criadas automaticamente no startup (`Base.metadata.create_all`)
para simplificar o MVP — veja a seção "Migrações" abaixo para produção.

### Criar o primeiro administrador

```bash
curl -X POST http://localhost:8000/auth/bootstrap-admin \
  -H "Content-Type: application/json" \
  -d '{"nome":"Seu Nome","email":"voce@empresa.com","senha":"escolha-uma-senha","perfil":"administrador"}'
```

Esse endpoint só funciona uma vez (enquanto não existir nenhum usuário).
Depois disso, novos usuários são criados via `POST /auth/usuarios` (autenticado
como administrador).

### Frontend

```bash
cd frontend
cp .env.local.example .env.local   # aponte NEXT_PUBLIC_API_URL para a API
npm install
npm run dev
```

Acesse `http://localhost:3000`, faça login com o administrador criado acima.

## 2. Deploy

### Frontend → Vercel

1. Suba o conteúdo de `frontend/` para um repositório Git.
2. Importe o repositório na Vercel, com **Root Directory = `frontend`**.
3. Configure a variável de ambiente `NEXT_PUBLIC_API_URL` apontando para o
   backend publicado (passo abaixo).
4. Deploy automático a cada push.

### Backend → qualquer serviço compatível com FastAPI/Docker

Ex.: Render, Railway, Fly.io, ECS, etc. Use a imagem gerada pelo
`backend/Dockerfile`. Configure as variáveis de ambiente (`DATABASE_URL`,
`SECRET_KEY`, `AGENT_API_KEY`, `CORS_ORIGINS` — inclua a URL da Vercel).

### Banco → PostgreSQL gerenciado

Supabase, Neon, RDS, etc. Copie a connection string para `DATABASE_URL`.

## 3. Migrações (produção)

O MVP usa `create_all` no startup para simplificar o primeiro uso. Antes de
colocar em produção com dados reais, troque para Alembic:

```bash
cd backend
alembic init alembic
# configure alembic.ini / env.py para usar app.database.Base e settings.database_url
alembic revision --autogenerate -m "schema inicial"
alembic upgrade head
```

E remova a chamada de `Base.metadata.create_all` em `app/main.py`.

## 4. Agente PowerShell

Arquivo: `agent/Inventario-Agent.ps1`. Coleta hardware/software e o usuário
atualmente logado, e envia via HTTPS para `POST /inventario/coletar`.

```powershell
.\Inventario-Agent.ps1 -Patrimonio "3201" -ApiUrl "https://sua-api.com" -AgentApiKey "sua-chave"
```

Para agendar execução diária automática:

```powershell
.\Registrar-Tarefa.ps1 -Patrimonio "3201" -ApiUrl "https://sua-api.com" -AgentApiKey "sua-chave"
```

Para rodar manualmente **uma vez**, direto no computador durante uma OS
(sem precisar agendar nada), veja `agent/README.md`.

**Importante:** o agente nunca altera responsável, patrimônio, filial, setor
ou local — apenas dados técnicos e o campo "usuário atual" (regra reforçada
no próprio endpoint `/inventario/coletar`).

## 5. Diagnosticando problemas comuns

**Uma tela carrega em branco / sem dados** — normalmente é um dos três:
1. O backend não foi reiniciado depois de adicionar um router/arquivo novo.
2. `NEXT_PUBLIC_API_URL` (frontend) não aponta para a API certa, ou
   `CORS_ORIGINS` (backend, no `.env`) não inclui a URL do frontend —
   nesse caso o navegador bloqueia a requisição por CORS.
3. O usuário logado não tem o perfil necessário para aquele endpoint
   (ex: `/banco-de-dados` exige perfil `administrador`).

Abra o DevTools do navegador (F12 → aba Network) e veja o status da
requisição que falhou — as telas agora mostram essa informação na própria
página sempre que possível (em vez de ficar em branco).

## 5. O que já está implementado (MVP)

- Modelo de dados completo: Ativos, Pessoas, Filiais/Locais/Setores,
  Movimentações, Ordens de Serviço, Catálogo de serviços, Usuários/perfis.
- Separação rígida entre `responsavel_id` e `usuario_atual_id` no Ativo,
  reforçada em toda a API (nunca um altera o outro implicitamente).
- Histórico do ativo (movimentações + OS) nunca é apagado.
- Autenticação JWT com 4 perfis (administrador, técnico, gestor de ativos,
  visualizador) e permissões por endpoint.
- Endpoint dedicado para o agente PowerShell, autenticado por chave própria,
  com whitelist de campos que ele pode alterar.
- Geração de PDF: Ordem de Serviço, Termo de responsabilidade (usa sempre o
  responsável), Termo de movimentação.
- Dashboard com estatísticas (ativos por categoria/filial/setor, OS por
  status, equipamentos sem responsável/usuário/inventário atualizado).
- Frontend Next.js completo:
  - Login, dashboard, listagem e detalhe de ativos (com a distinção
    responsável/usuário atual em destaque).
  - **Cadastro e edição de ativos** (`/ativos/novo`, `/ativos/[id]/editar`).
  - **Cadastro e edição de pessoas** (`/pessoas/nova`, `/pessoas/[id]/editar`).
  - **Abertura e acompanhamento de Ordens de Serviço**
    (`/ordens-servico/nova`, `/ordens-servico/[id]`) — pode ser aberta a
    partir da tela de um ativo específico. A tela da OS permite editar a
    qualquer momento a condição de recebimento, o problema relatado, o
    status (aberta → em andamento → concluída, etc.), diagnóstico e
    checklist de serviços executados. Também mostra **todos os campos
    cadastrados do equipamento** (inclusive os que ainda estão em branco)
    para completar/corrigir dados durante o atendimento, e permite
    **anexar fotos** (jpg/png/webp, até 8 MB cada).
  - **Configurações** (`/configuracoes`): cadastro, edição e exclusão de
    Filiais, Locais e Setores.
  - **Banco de Dados** (`/banco-de-dados`, restrito a administradores):
    painel genérico para listar, criar, editar e excluir registros
    diretamente em qualquer tabela do sistema (exceto usuários do sistema,
    por segurança — senha é hash). Útil para correções pontuais, mas não
    aplica as mesmas regras de negócio das telas dedicadas (ex: não gera
    Movimentação automaticamente ao editar o responsável de um ativo por lá).

## 6. Importando a planilha atual

Veja `backend/scripts/README.md` — script que lê o Excel atual e importa
ativos + histórico de movimentações para o banco, de forma idempotente
(pode rodar mais de uma vez sem duplicar nada) e com mapeamento de colunas
configurável (você ajusta um JSON para bater com os nomes de coluna da sua
planilha, sem mexer em código).

## 7. Próximos passos sugeridos (pós-MVP)

- Tela de gestão de usuários do sistema (criar/editar perfil/desativar).
- Termo de responsabilidade com assinatura digital.
- Notificações (equipamento sem inventário há X dias, OS parada, etc).
- Migrar `create_all` para Alembic antes de produção com dados reais.

## Observação sobre o build do frontend neste ambiente

O type-check (`tsc --noEmit`) passa limpo. O `next build` completo não pôde
ser executado neste sandbox porque o acesso à internet aqui é restrito e não
inclui `fonts.googleapis.com` (usado pelo `next/font/google`); isso **não** é
um problema no seu ambiente local ou na Vercel, que têm acesso normal à
internet.
