from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.models import Pessoa, PerfilUsuario
from app.schemas import PessoaCreate, PessoaOut
from app.auth import requer_perfis

router = APIRouter(prefix="/pessoas", tags=["Pessoas"])

GESTAO = (PerfilUsuario.gestor_ativos,)


@router.get("", response_model=List[PessoaOut])
def listar_pessoas(busca: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Pessoa).filter(Pessoa.ativo == True)  # noqa: E712
    if busca:
        like = f"%{busca}%"
        query = query.filter((Pessoa.nome.ilike(like)) | (Pessoa.login.ilike(like)))
    return query.order_by(Pessoa.nome).all()


@router.post("", response_model=PessoaOut)
def criar_pessoa(dados: PessoaCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    if dados.login and db.query(Pessoa).filter(Pessoa.login == dados.login).first():
        raise HTTPException(status_code=400, detail="Já existe uma pessoa/conta com este login")
    pessoa = Pessoa(**dados.model_dump())
    db.add(pessoa)
    db.commit()
    db.refresh(pessoa)
    return pessoa


@router.get("/{pessoa_id}", response_model=PessoaOut)
def obter_pessoa(pessoa_id: str, db: Session = Depends(get_db)):
    pessoa = db.query(Pessoa).filter(Pessoa.id == pessoa_id).first()
    if not pessoa:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    return pessoa


@router.patch("/{pessoa_id}", response_model=PessoaOut)
def atualizar_pessoa(pessoa_id: str, dados: PessoaCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    pessoa = db.query(Pessoa).filter(Pessoa.id == pessoa_id).first()
    if not pessoa:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    for campo, valor in dados.model_dump().items():
        setattr(pessoa, campo, valor)
    db.commit()
    db.refresh(pessoa)
    return pessoa


@router.delete("/{pessoa_id}", status_code=204)
def desativar_pessoa(pessoa_id: str, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    """Desativa a pessoa (soft delete) - preserva o histórico onde ela já foi
    referenciada como responsável/usuário atual/técnico."""
    pessoa = db.query(Pessoa).filter(Pessoa.id == pessoa_id).first()
    if not pessoa:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    pessoa.ativo = False
    db.commit()
