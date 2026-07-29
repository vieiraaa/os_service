"""
Painel de Banco de Dados (somente administrador)
--------------------------------------------------
Permite listar, criar, editar e excluir registros diretamente nas tabelas
do sistema, de forma genérica, para casos em que o usuário precisa corrigir
ou ajustar dados que as telas normais não cobrem.

USE COM CUIDADO: este painel não aplica as mesmas regras de negócio das
telas dedicadas (ex: não registra Movimentação automaticamente ao trocar
responsável de um ativo aqui). Prefira sempre as telas específicas
(Ativos, Pessoas, OS, Configurações) quando possível.
"""
from datetime import datetime, date
from enum import Enum as PyEnum
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy import inspect as sa_inspect, Enum as SAEnum, Boolean, Date, DateTime
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Ativo, Pessoa, Filial, Local, Setor, Movimentacao, OrdemServico, ServicoCatalogo,
    PerfilUsuario,
)
from app.auth import requer_perfis

router = APIRouter(prefix="/admin/tabelas", tags=["Banco de Dados (Admin)"])

# Tabelas expostas no painel. 'usuarios_sistema' é propositalmente excluída
# porque a senha é armazenada como hash e exige o fluxo de /auth para não
# quebrar o login dos usuários.
TABELAS: Dict[str, Any] = {
    "ativos": Ativo,
    "pessoas": Pessoa,
    "filiais": Filial,
    "locais": Local,
    "setores": Setor,
    "movimentacoes": Movimentacao,
    "ordens_servico": OrdemServico,
    "servicos_catalogo": ServicoCatalogo,
}

LABELS = {
    "ativos": "Ativos",
    "pessoas": "Pessoas",
    "filiais": "Filiais",
    "locais": "Locais",
    "setores": "Setores",
    "movimentacoes": "Movimentações",
    "ordens_servico": "Ordens de Serviço",
    "servicos_catalogo": "Catálogo de Serviços",
}

# Colunas gerenciadas pelo próprio banco/servidor - aparecem só como leitura
SOMENTE_LEITURA = {"id", "criado_em", "atualizado_em"}


def _get_model(tabela: str):
    modelo = TABELAS.get(tabela)
    if not modelo:
        raise HTTPException(status_code=404, detail=f"Tabela '{tabela}' não existe ou não está exposta neste painel")
    return modelo


def _tipo_coluna(col) -> str:
    if isinstance(col.type, SAEnum):
        return "enum"
    if isinstance(col.type, Boolean):
        return "boolean"
    if isinstance(col.type, DateTime):
        return "datetime"
    if isinstance(col.type, Date):
        return "date"
    py_type = getattr(col.type, "python_type", str)
    if py_type in (int,):
        return "integer"
    if py_type in (float,):
        return "float"
    return "string"


def _schema_colunas(modelo) -> List[Dict[str, Any]]:
    colunas = []
    for col in sa_inspect(modelo).columns:
        info: Dict[str, Any] = {
            "nome": col.name,
            "tipo": _tipo_coluna(col),
            "nullable": bool(col.nullable),
            "primary_key": bool(col.primary_key),
            "somente_leitura": col.name in SOMENTE_LEITURA,
        }
        if isinstance(col.type, SAEnum) and col.type.enum_class:
            info["opcoes"] = [e.value for e in col.type.enum_class]
        colunas.append(info)
    return colunas


def _serializar(valor: Any) -> Any:
    if isinstance(valor, PyEnum):
        return valor.value
    if isinstance(valor, (datetime, date)):
        return valor.isoformat()
    return valor


def _serializar_linha(obj, modelo) -> Dict[str, Any]:
    return {col.name: _serializar(getattr(obj, col.name)) for col in sa_inspect(modelo).columns}


def _converter_valor(col, valor: Any) -> Any:
    if valor is None or valor == "":
        return None
    if isinstance(col.type, SAEnum) and col.type.enum_class:
        if isinstance(valor, col.type.enum_class):
            return valor
        try:
            return col.type.enum_class(valor)
        except ValueError:
            opcoes = [e.value for e in col.type.enum_class]
            raise HTTPException(status_code=400, detail=f"Valor inválido para '{col.name}': {valor}. Opções: {opcoes}")
    if isinstance(col.type, Boolean):
        if isinstance(valor, bool):
            return valor
        return str(valor).lower() in ("1", "true", "sim", "yes", "on")
    if isinstance(col.type, DateTime):
        if isinstance(valor, str):
            try:
                return datetime.fromisoformat(valor.replace("Z", "+00:00"))
            except ValueError:
                raise HTTPException(status_code=400, detail=f"Data/hora inválida para '{col.name}': {valor}")
        return valor
    if isinstance(col.type, Date):
        if isinstance(valor, str):
            try:
                return date.fromisoformat(valor[:10])
            except ValueError:
                raise HTTPException(status_code=400, detail=f"Data inválida para '{col.name}': {valor}")
        return valor
    return valor


@router.get("")
def listar_tabelas(_u=Depends(requer_perfis())):
    return [{"nome": nome, "label": LABELS.get(nome, nome)} for nome in TABELAS]


@router.get("/{tabela}/schema")
def obter_schema(tabela: str, _u=Depends(requer_perfis())):
    modelo = _get_model(tabela)
    return {"tabela": tabela, "label": LABELS.get(tabela, tabela), "colunas": _schema_colunas(modelo)}


@router.get("/{tabela}")
def listar_linhas(tabela: str, limite: int = 300, db: Session = Depends(get_db), _u=Depends(requer_perfis())):
    modelo = _get_model(tabela)
    linhas = db.query(modelo).limit(limite).all()
    return [_serializar_linha(linha, modelo) for linha in linhas]


@router.post("/{tabela}")
def criar_linha(
    tabela: str,
    dados: Dict[str, Any] = Body(...),
    db: Session = Depends(get_db),
    _u=Depends(requer_perfis()),
):
    modelo = _get_model(tabela)
    colunas = {c.name: c for c in sa_inspect(modelo).columns}

    valores = {}
    for nome, valor in dados.items():
        if nome in SOMENTE_LEITURA or nome not in colunas:
            continue
        valores[nome] = _converter_valor(colunas[nome], valor)

    registro = modelo(**valores)
    db.add(registro)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Erro de integridade ao criar registro: {e.orig}")
    db.refresh(registro)
    return _serializar_linha(registro, modelo)


@router.patch("/{tabela}/{registro_id}")
def atualizar_linha(
    tabela: str,
    registro_id: str,
    dados: Dict[str, Any] = Body(...),
    db: Session = Depends(get_db),
    _u=Depends(requer_perfis()),
):
    modelo = _get_model(tabela)
    colunas = {c.name: c for c in sa_inspect(modelo).columns}

    registro = db.query(modelo).filter(modelo.id == registro_id).first()
    if not registro:
        raise HTTPException(status_code=404, detail="Registro não encontrado")

    for nome, valor in dados.items():
        if nome in SOMENTE_LEITURA or nome not in colunas:
            continue
        setattr(registro, nome, _converter_valor(colunas[nome], valor))

    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Erro de integridade ao atualizar registro: {e.orig}")
    db.refresh(registro)
    return _serializar_linha(registro, modelo)


@router.delete("/{tabela}/{registro_id}", status_code=204)
def excluir_linha(
    tabela: str,
    registro_id: str,
    db: Session = Depends(get_db),
    _u=Depends(requer_perfis()),
):
    modelo = _get_model(tabela)
    registro = db.query(modelo).filter(modelo.id == registro_id).first()
    if not registro:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    try:
        db.delete(registro)
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"Não é possível excluir: existem outros registros que dependem deste ({e.orig})",
        )
