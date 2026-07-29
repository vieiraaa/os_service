from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.models import Movimentacao, Ativo, PerfilUsuario
from app.schemas import MovimentacaoOut, MovimentacaoCreate
from app.auth import requer_perfis

router = APIRouter(prefix="/movimentacoes", tags=["Movimentações"])

GESTAO_E_TECNICO = (PerfilUsuario.gestor_ativos, PerfilUsuario.tecnico)


@router.get("", response_model=List[MovimentacaoOut])
def listar_movimentacoes(ativo_id: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Movimentacao)
    if ativo_id:
        query = query.filter(Movimentacao.ativo_id == ativo_id)
    return query.order_by(Movimentacao.data.desc()).limit(200).all()


@router.post("", response_model=MovimentacaoOut)
def registrar_movimentacao(
    dados: MovimentacaoCreate,
    db: Session = Depends(get_db),
    usuario=Depends(requer_perfis(*GESTAO_E_TECNICO)),
):
    """Registra uma movimentação explícita (ex: envio para manutenção,
    devolução ao estoque, transferência) e atualiza o ativo de acordo.
    Preserva sempre os valores anteriores - o histórico nunca é apagado."""
    ativo = db.query(Ativo).filter(Ativo.id == dados.ativo_id).first()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")

    mov = Movimentacao(
        ativo_id=ativo.id,
        tipo=dados.tipo,
        responsavel_anterior_id=ativo.responsavel_id,
        responsavel_novo_id=dados.responsavel_novo_id or ativo.responsavel_id,
        usuario_anterior_id=ativo.usuario_atual_id,
        usuario_novo_id=dados.usuario_novo_id or ativo.usuario_atual_id,
        local_anterior_id=ativo.local_id,
        local_novo_id=dados.local_novo_id or ativo.local_id,
        setor_anterior_id=ativo.setor_id,
        setor_novo_id=dados.setor_novo_id or ativo.setor_id,
        filial_anterior_id=ativo.filial_id,
        filial_nova_id=dados.filial_nova_id or ativo.filial_id,
        realizado_por_id=usuario.id,
        observacao=dados.observacao,
    )
    db.add(mov)

    # Aplica no ativo apenas os campos explicitamente informados
    if dados.responsavel_novo_id is not None:
        ativo.responsavel_id = dados.responsavel_novo_id
    if dados.usuario_novo_id is not None:
        ativo.usuario_atual_id = dados.usuario_novo_id
    if dados.local_novo_id is not None:
        ativo.local_id = dados.local_novo_id
    if dados.setor_novo_id is not None:
        ativo.setor_id = dados.setor_novo_id
    if dados.filial_nova_id is not None:
        ativo.filial_id = dados.filial_nova_id

    db.commit()
    db.refresh(mov)
    return mov
