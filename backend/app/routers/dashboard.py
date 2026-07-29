from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timedelta

from app.database import get_db
from app.models import Ativo, StatusAtivo, TipoAtivo, OrdemServico, StatusOS, Movimentacao

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/resumo")
def resumo(db: Session = Depends(get_db)):
    total_ativos = db.query(func.count(Ativo.id)).filter(Ativo.status != StatusAtivo.baixado).scalar()

    por_categoria = dict(
        db.query(Ativo.tipo, func.count(Ativo.id))
        .filter(Ativo.status != StatusAtivo.baixado)
        .group_by(Ativo.tipo)
        .all()
    )
    por_categoria = {k.value: v for k, v in por_categoria.items()}

    por_filial = dict(
        db.query(Ativo.filial_id, func.count(Ativo.id))
        .filter(Ativo.status != StatusAtivo.baixado)
        .group_by(Ativo.filial_id)
        .all()
    )

    por_setor = dict(
        db.query(Ativo.setor_id, func.count(Ativo.id))
        .filter(Ativo.status != StatusAtivo.baixado)
        .group_by(Ativo.setor_id)
        .all()
    )

    em_manutencao = db.query(func.count(Ativo.id)).filter(Ativo.status == StatusAtivo.manutencao).scalar()
    em_estoque = db.query(func.count(Ativo.id)).filter(Ativo.status == StatusAtivo.estoque).scalar()

    os_abertas = db.query(func.count(OrdemServico.id)).filter(OrdemServico.status == StatusOS.aberta).scalar()
    os_andamento = db.query(func.count(OrdemServico.id)).filter(OrdemServico.status == StatusOS.em_andamento).scalar()
    os_concluidas = db.query(func.count(OrdemServico.id)).filter(OrdemServico.status == StatusOS.concluida).scalar()

    sem_responsavel = db.query(func.count(Ativo.id)).filter(
        Ativo.responsavel_id.is_(None), Ativo.status != StatusAtivo.baixado
    ).scalar()
    sem_usuario_atual = db.query(func.count(Ativo.id)).filter(
        Ativo.usuario_atual_id.is_(None), Ativo.status != StatusAtivo.baixado
    ).scalar()

    limite_desatualizado = datetime.utcnow() - timedelta(days=90)
    sem_inventario_atualizado = db.query(func.count(Ativo.id)).filter(
        Ativo.status != StatusAtivo.baixado,
        (Ativo.data_ultima_coleta.is_(None)) | (Ativo.data_ultima_coleta < limite_desatualizado),
    ).scalar()

    movimentacoes_recentes = (
        db.query(Movimentacao).order_by(Movimentacao.data.desc()).limit(10).all()
    )

    return {
        "total_ativos": total_ativos,
        "ativos_por_categoria": por_categoria,
        "ativos_por_filial": por_filial,
        "ativos_por_setor": por_setor,
        "em_manutencao": em_manutencao,
        "em_estoque": em_estoque,
        "os_abertas": os_abertas,
        "os_em_andamento": os_andamento,
        "os_concluidas": os_concluidas,
        "equipamentos_sem_responsavel": sem_responsavel,
        "equipamentos_sem_usuario_atual": sem_usuario_atual,
        "equipamentos_sem_inventario_atualizado": sem_inventario_atualizado,
        "movimentacoes_recentes": [
            {
                "id": m.id,
                "ativo_id": m.ativo_id,
                "tipo": m.tipo.value,
                "data": m.data.isoformat(),
            }
            for m in movimentacoes_recentes
        ],
    }
