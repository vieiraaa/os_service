from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.models import OrdemServico, Ativo, ServicoCatalogo, StatusOS, PerfilUsuario
from app.schemas import OrdemServicoCreate, OrdemServicoUpdate, OrdemServicoOut
from app.auth import requer_perfis

router = APIRouter(prefix="/ordens-servico", tags=["Ordens de Serviço"])

GESTAO_E_TECNICO = (PerfilUsuario.gestor_ativos, PerfilUsuario.tecnico)


@router.get("", response_model=List[OrdemServicoOut])
def listar_os(
    status: Optional[StatusOS] = None,
    ativo_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(OrdemServico)
    if status:
        query = query.filter(OrdemServico.status == status)
    if ativo_id:
        query = query.filter(OrdemServico.ativo_id == ativo_id)
    return query.order_by(OrdemServico.numero.desc()).all()


@router.post("", response_model=OrdemServicoOut)
def abrir_os(
    dados: OrdemServicoCreate,
    db: Session = Depends(get_db),
    usuario=Depends(requer_perfis(*GESTAO_E_TECNICO)),
):
    ativo = db.query(Ativo).filter(Ativo.id == dados.ativo_id).first()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")

    proximo_numero = (db.query(func.max(OrdemServico.numero)).scalar() or 0) + 1

    servicos = []
    if dados.servico_ids:
        servicos = db.query(ServicoCatalogo).filter(ServicoCatalogo.id.in_(dados.servico_ids)).all()

    os_ = OrdemServico(
        numero=proximo_numero,
        ativo_id=ativo.id,
        # snapshot no momento da abertura - preserva o estado histórico
        responsavel_id=ativo.responsavel_id,
        usuario_atual_id=ativo.usuario_atual_id,
        tecnico_id=dados.tecnico_id or usuario.id,
        condicao_recebimento=dados.condicao_recebimento,
        problema_relatado=dados.problema_relatado,
        servicos=servicos,
        status=StatusOS.aberta,
    )
    db.add(os_)
    db.commit()
    db.refresh(os_)
    return os_


@router.get("/{os_id}", response_model=OrdemServicoOut)
def obter_os(os_id: str, db: Session = Depends(get_db)):
    os_ = db.query(OrdemServico).filter(OrdemServico.id == os_id).first()
    if not os_:
        raise HTTPException(status_code=404, detail="OS não encontrada")
    return os_


@router.patch("/{os_id}", response_model=OrdemServicoOut)
def atualizar_os(
    os_id: str,
    dados: OrdemServicoUpdate,
    db: Session = Depends(get_db),
    usuario=Depends(requer_perfis(*GESTAO_E_TECNICO)),
):
    os_ = db.query(OrdemServico).filter(OrdemServico.id == os_id).first()
    if not os_:
        raise HTTPException(status_code=404, detail="OS não encontrada")

    payload = dados.model_dump(exclude_unset=True)
    servico_ids = payload.pop("servico_ids", None)

    for campo, valor in payload.items():
        setattr(os_, campo, valor)

    if servico_ids is not None:
        os_.servicos = db.query(ServicoCatalogo).filter(ServicoCatalogo.id.in_(servico_ids)).all()

    if payload.get("status") == StatusOS.concluida and os_.data_conclusao is None:
        os_.data_conclusao = datetime.utcnow()

    db.commit()
    db.refresh(os_)
    return os_
