from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models import ServicoCatalogo, PerfilUsuario
from app.schemas import ServicoCatalogoOut, ServicoCatalogoCreate
from app.auth import requer_perfis

router = APIRouter(prefix="/servicos-catalogo", tags=["Checklist de Serviços"])

SERVICOS_PADRAO = [
    "Backup de arquivos",
    "Formatação",
    "Instalação do Windows",
    "Windows Update",
    "Instalação de drivers",
    "Limpeza física",
    "Troca/aplicação de pasta térmica",
    "Pacote Office",
    "AnyDesk",
    "Kaspersky",
    "Linkus",
    "Google Chrome",
    "OCS",
    "VPN",
    "Korp",
]


@router.get("", response_model=List[ServicoCatalogoOut])
def listar_servicos(db: Session = Depends(get_db)):
    if db.query(ServicoCatalogo).count() == 0:
        for nome in SERVICOS_PADRAO:
            db.add(ServicoCatalogo(nome=nome))
        db.commit()
    return db.query(ServicoCatalogo).filter(ServicoCatalogo.ativo == True).order_by(ServicoCatalogo.nome).all()  # noqa: E712


@router.post("", response_model=ServicoCatalogoOut)
def criar_servico(
    dados: ServicoCatalogoCreate,
    db: Session = Depends(get_db),
    _u=Depends(requer_perfis(PerfilUsuario.gestor_ativos, PerfilUsuario.tecnico)),
):
    servico = ServicoCatalogo(nome=dados.nome)
    db.add(servico)
    db.commit()
    db.refresh(servico)
    return servico
