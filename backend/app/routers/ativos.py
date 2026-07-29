from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.models import (
    Ativo, Movimentacao, TipoMovimentacao, PerfilUsuario, TipoAtivo, StatusAtivo
)
from app.schemas import AtivoCreate, AtivoUpdate, AtivoOut
from app.auth import requer_perfis, get_current_user

router = APIRouter(prefix="/ativos", tags=["Ativos"])

GESTAO = (PerfilUsuario.gestor_ativos,)
GESTAO_E_TECNICO = (PerfilUsuario.gestor_ativos, PerfilUsuario.tecnico)


@router.get("", response_model=List[AtivoOut])
def listar_ativos(
    tipo: Optional[TipoAtivo] = None,
    status: Optional[StatusAtivo] = None,
    filial_id: Optional[str] = None,
    setor_id: Optional[str] = None,
    busca: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Ativo)
    if tipo:
        query = query.filter(Ativo.tipo == tipo)
    if status:
        query = query.filter(Ativo.status == status)
    if filial_id:
        query = query.filter(Ativo.filial_id == filial_id)
    if setor_id:
        query = query.filter(Ativo.setor_id == setor_id)
    if busca:
        like = f"%{busca}%"
        query = query.filter(
            (Ativo.patrimonio.ilike(like))
            | (Ativo.numero_serie.ilike(like))
            | (Ativo.nome_computador.ilike(like))
        )
    return query.order_by(Ativo.patrimonio).all()


@router.post("", response_model=AtivoOut)
def criar_ativo(
    dados: AtivoCreate,
    db: Session = Depends(get_db),
    usuario=Depends(requer_perfis(*GESTAO)),
):
    if db.query(Ativo).filter(Ativo.patrimonio == dados.patrimonio).first():
        raise HTTPException(status_code=400, detail="Patrimônio já cadastrado")
    ativo = Ativo(**dados.model_dump())
    db.add(ativo)
    db.flush()

    # Registra entrada inicial no histórico
    mov = Movimentacao(
        ativo_id=ativo.id,
        tipo=TipoMovimentacao.entrada_inicial,
        responsavel_novo_id=ativo.responsavel_id,
        usuario_novo_id=ativo.usuario_atual_id,
        local_novo_id=ativo.local_id,
        setor_novo_id=ativo.setor_id,
        filial_nova_id=ativo.filial_id,
        realizado_por_id=usuario.id,
        observacao="Cadastro inicial do ativo",
    )
    db.add(mov)
    db.commit()
    db.refresh(ativo)
    return ativo


@router.get("/{ativo_id}", response_model=AtivoOut)
def obter_ativo(ativo_id: str, db: Session = Depends(get_db)):
    ativo = db.query(Ativo).filter(Ativo.id == ativo_id).first()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")
    return ativo


@router.get("/patrimonio/{patrimonio}", response_model=AtivoOut)
def obter_ativo_por_patrimonio(patrimonio: str, db: Session = Depends(get_db)):
    ativo = db.query(Ativo).filter(Ativo.patrimonio == patrimonio).first()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")
    return ativo


@router.patch("/{ativo_id}", response_model=AtivoOut)
def atualizar_ativo(
    ativo_id: str,
    dados: AtivoUpdate,
    db: Session = Depends(get_db),
    usuario=Depends(requer_perfis(*GESTAO)),
):
    """Atualiza campos do ativo.

    REGRA DE OURO: 'responsavel_id' (responsável patrimonial) e 'usuario_atual_id'
    (usuário/conta atualmente logada no equipamento) são campos independentes.
    Alterar um NUNCA deve alterar o outro automaticamente. Cada mudança relevante
    gera um registro de Movimentação preservando o valor anterior.
    """
    ativo = db.query(Ativo).filter(Ativo.id == ativo_id).first()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")

    payload = dados.model_dump(exclude_unset=True)
    observacao_mov = payload.pop("observacao_movimentacao", None)

    # Detecta mudanças relevantes para registrar no histórico ANTES de aplicar
    mudancas = []

    if "responsavel_id" in payload and payload["responsavel_id"] != ativo.responsavel_id:
        mudancas.append(("responsavel", ativo.responsavel_id, payload["responsavel_id"]))

    if "usuario_atual_id" in payload and payload["usuario_atual_id"] != ativo.usuario_atual_id:
        mudancas.append(("usuario", ativo.usuario_atual_id, payload["usuario_atual_id"]))

    if "local_id" in payload and payload["local_id"] != ativo.local_id:
        mudancas.append(("local", ativo.local_id, payload["local_id"]))

    if "setor_id" in payload and payload["setor_id"] != ativo.setor_id:
        mudancas.append(("setor", ativo.setor_id, payload["setor_id"]))

    if "filial_id" in payload and payload["filial_id"] != ativo.filial_id:
        mudancas.append(("filial", ativo.filial_id, payload["filial_id"]))

    status_alterado_para_baixa = (
        "status" in payload
        and payload["status"] == StatusAtivo.baixado
        and ativo.status != StatusAtivo.baixado
    )

    # Aplica as mudanças no ativo
    for campo, valor in payload.items():
        setattr(ativo, campo, valor)

    tipo_map = {
        "responsavel": TipoMovimentacao.troca_responsavel,
        "usuario": TipoMovimentacao.troca_usuario_atual,
        "local": TipoMovimentacao.troca_local,
        "setor": TipoMovimentacao.troca_setor,
        "filial": TipoMovimentacao.troca_filial,
    }

    for campo, anterior, novo in mudancas:
        mov_kwargs = {
            "ativo_id": ativo.id,
            "tipo": tipo_map[campo],
            "realizado_por_id": usuario.id,
            "observacao": observacao_mov,
        }
        if campo == "responsavel":
            mov_kwargs.update(responsavel_anterior_id=anterior, responsavel_novo_id=novo)
        elif campo == "usuario":
            mov_kwargs.update(usuario_anterior_id=anterior, usuario_novo_id=novo)
        elif campo == "local":
            mov_kwargs.update(local_anterior_id=anterior, local_novo_id=novo)
        elif campo == "setor":
            mov_kwargs.update(setor_anterior_id=anterior, setor_novo_id=novo)
        elif campo == "filial":
            mov_kwargs.update(filial_anterior_id=anterior, filial_nova_id=novo)
        db.add(Movimentacao(**mov_kwargs))

    if status_alterado_para_baixa:
        db.add(Movimentacao(
            ativo_id=ativo.id,
            tipo=TipoMovimentacao.baixa,
            realizado_por_id=usuario.id,
            observacao=observacao_mov or "Ativo baixado",
        ))

    db.commit()
    db.refresh(ativo)
    return ativo


@router.get("/{ativo_id}/historico", response_model=List[dict])
def historico_completo(ativo_id: str, db: Session = Depends(get_db)):
    """Retorna a linha do tempo completa do ativo: movimentações + OS,
    ordenadas cronologicamente. O histórico nunca é apagado."""
    ativo = db.query(Ativo).filter(Ativo.id == ativo_id).first()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")

    eventos = []
    for mov in ativo.movimentacoes:
        eventos.append({
            "tipo_evento": "movimentacao",
            "data": mov.data.isoformat(),
            "detalhe": mov.tipo.value,
            "observacao": mov.observacao,
            "id": mov.id,
        })
    for os_ in ativo.ordens_servico:
        eventos.append({
            "tipo_evento": "ordem_servico",
            "data": os_.data_recebimento.isoformat(),
            "detalhe": f"OS #{os_.numero:04d} - {os_.status.value}",
            "observacao": os_.problema_relatado,
            "id": os_.id,
        })
    eventos.sort(key=lambda e: e["data"], reverse=True)
    return eventos
