from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from datetime import datetime
from typing import Optional

from app.database import get_db
from app.models import Ativo, Pessoa, Movimentacao, TipoMovimentacao
from app.schemas import InventarioPayload, AtivoOut
from app.auth import verificar_agent_api_key

router = APIRouter(prefix="/inventario", tags=["Inventário (Agente PowerShell)"])


@router.post("/coletar", response_model=AtivoOut)
def receber_coleta(
    dados: InventarioPayload,
    db: Session = Depends(get_db),
    x_agent_key: Optional[str] = Header(default=None, alias="X-Agent-Key"),
):
    """Endpoint chamado pelo agente PowerShell instalado nos computadores.

    REGRA CRÍTICA: o agente NUNCA deve alterar automaticamente
    responsável, patrimônio, filial, setor ou local. Esses campos são
    geridos exclusivamente pelo sistema de Gestão de Ativos.

    O agente PODE atualizar: dados de hardware/software e o campo
    'usuário atual', que reflete quem está logado na máquina agora.
    """
    verificar_agent_api_key(x_agent_key or "")

    ativo = db.query(Ativo).filter(Ativo.patrimonio == dados.patrimonio).first()
    if not ativo:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Patrimônio {dados.patrimonio} não está cadastrado no sistema. "
                "Cadastre o ativo antes de executar o inventário."
            ),
        )

    # Atualiza dados de hardware/software (nunca responsável/patrimônio/filial/setor/local)
    campos_hardware = [
        "fabricante", "modelo", "numero_serie", "processador", "memoria_ram",
        "armazenamento", "tipo_armazenamento", "sistema_operacional",
        "versao_windows", "build_windows", "nome_computador", "ip_address",
        "mac_address", "tpm", "secure_boot", "antivirus",
    ]
    for campo in campos_hardware:
        valor = getattr(dados, campo, None)
        if valor is not None:
            setattr(ativo, campo, valor)
    ativo.data_ultima_coleta = datetime.utcnow()

    # Resolve/atualiza o USUÁRIO ATUAL (independente do responsável)
    if dados.usuario_atual_login:
        pessoa = db.query(Pessoa).filter(Pessoa.login == dados.usuario_atual_login).first()
        if not pessoa:
            # cria automaticamente uma pessoa/conta para o login coletado
            pessoa = Pessoa(
                nome=dados.usuario_atual_nome or dados.usuario_atual_login,
                login=dados.usuario_atual_login,
                conta_compartilhada="." in dados.usuario_atual_login
                and not dados.usuario_atual_nome,
            )
            db.add(pessoa)
            db.flush()

        if pessoa.id != ativo.usuario_atual_id:
            db.add(Movimentacao(
                ativo_id=ativo.id,
                tipo=TipoMovimentacao.troca_usuario_atual,
                usuario_anterior_id=ativo.usuario_atual_id,
                usuario_novo_id=pessoa.id,
                observacao="Detectado automaticamente pelo agente de inventário",
            ))
            ativo.usuario_atual_id = pessoa.id

    db.add(Movimentacao(
        ativo_id=ativo.id,
        tipo=TipoMovimentacao.atualizacao_inventario,
        observacao="Coleta automática de inventário (agente PowerShell)",
    ))

    db.commit()
    db.refresh(ativo)
    return ativo
