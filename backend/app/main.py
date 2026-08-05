from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app import models  # noqa: F401 - garante que os modelos sejam registrados

from app.routers import (
    auth_router, ativos, pessoas, localizacao, movimentacoes,
    ordens_servico, servicos, inventario, dashboard, pdf, admin_db,
)

app = FastAPI(
    title="Sistema de Gestão de Ativos de TI",
    description=(
        "API para gestão de ativos, inventário automático, movimentações, "
        "ordens de serviço e geração de documentos. "
        "Regra de ouro: 'Responsável pelo ativo' e 'Usuário atual' são "
        "campos independentes."
    ),
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://10.36.170.111:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    # Para o MVP usamos create_all. Em produção, migre para Alembic
    # (rodar `alembic upgrade head`) e remova esta chamada.
    Base.metadata.create_all(bind=engine)


@app.get("/health", tags=["Sistema"])
def health():
    return {"status": "ok"}


app.include_router(auth_router.router)
app.include_router(ativos.router)
app.include_router(pessoas.router)
app.include_router(localizacao.router)
app.include_router(movimentacoes.router)
app.include_router(ordens_servico.router)
app.include_router(servicos.router)
app.include_router(inventario.router)
app.include_router(dashboard.router)
app.include_router(pdf.router)
app.include_router(admin_db.router)
