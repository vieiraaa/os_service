from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List

from app.database import get_db
from app.models import Filial, Local, Setor, PerfilUsuario
from app.schemas import (
    FilialCreate, FilialOut, LocalCreate, LocalOut, SetorCreate, SetorOut
)
from app.auth import requer_perfis

router = APIRouter(tags=["Filiais, Locais e Setores"])

GESTAO = (PerfilUsuario.gestor_ativos,)


# Filiais -------------------------------------------------------------------

@router.get("/filiais", response_model=List[FilialOut])
def listar_filiais(db: Session = Depends(get_db)):
    return db.query(Filial).order_by(Filial.nome).all()


@router.post("/filiais", response_model=FilialOut)
def criar_filial(dados: FilialCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    filial = Filial(**dados.model_dump())
    db.add(filial)
    db.commit()
    db.refresh(filial)
    return filial


@router.patch("/filiais/{filial_id}", response_model=FilialOut)
def atualizar_filial(filial_id: str, dados: FilialCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    filial = db.query(Filial).filter(Filial.id == filial_id).first()
    if not filial:
        raise HTTPException(status_code=404, detail="Filial não encontrada")
    for campo, valor in dados.model_dump().items():
        setattr(filial, campo, valor)
    db.commit()
    db.refresh(filial)
    return filial


@router.delete("/filiais/{filial_id}", status_code=204)
def excluir_filial(filial_id: str, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    filial = db.query(Filial).filter(Filial.id == filial_id).first()
    if not filial:
        raise HTTPException(status_code=404, detail="Filial não encontrada")
    try:
        db.delete(filial)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Filial em uso por ativos/locais/pessoas e não pode ser excluída")


# Locais ----------------------------------------------------------------------

@router.get("/locais", response_model=List[LocalOut])
def listar_locais(db: Session = Depends(get_db)):
    return db.query(Local).order_by(Local.nome).all()


@router.post("/locais", response_model=LocalOut)
def criar_local(dados: LocalCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    local = Local(**dados.model_dump())
    db.add(local)
    db.commit()
    db.refresh(local)
    return local


@router.patch("/locais/{local_id}", response_model=LocalOut)
def atualizar_local(local_id: str, dados: LocalCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    local = db.query(Local).filter(Local.id == local_id).first()
    if not local:
        raise HTTPException(status_code=404, detail="Local não encontrado")
    for campo, valor in dados.model_dump().items():
        setattr(local, campo, valor)
    db.commit()
    db.refresh(local)
    return local


@router.delete("/locais/{local_id}", status_code=204)
def excluir_local(local_id: str, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    local = db.query(Local).filter(Local.id == local_id).first()
    if not local:
        raise HTTPException(status_code=404, detail="Local não encontrado")
    try:
        db.delete(local)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Local em uso por ativos e não pode ser excluído")


# Setores ---------------------------------------------------------------------

@router.get("/setores", response_model=List[SetorOut])
def listar_setores(db: Session = Depends(get_db)):
    return db.query(Setor).order_by(Setor.nome).all()


@router.post("/setores", response_model=SetorOut)
def criar_setor(dados: SetorCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    setor = Setor(**dados.model_dump())
    db.add(setor)
    db.commit()
    db.refresh(setor)
    return setor


@router.patch("/setores/{setor_id}", response_model=SetorOut)
def atualizar_setor(setor_id: str, dados: SetorCreate, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    setor = db.query(Setor).filter(Setor.id == setor_id).first()
    if not setor:
        raise HTTPException(status_code=404, detail="Setor não encontrado")
    for campo, valor in dados.model_dump().items():
        setattr(setor, campo, valor)
    db.commit()
    db.refresh(setor)
    return setor


@router.delete("/setores/{setor_id}", status_code=204)
def excluir_setor(setor_id: str, db: Session = Depends(get_db), _u=Depends(requer_perfis(*GESTAO))):
    setor = db.query(Setor).filter(Setor.id == setor_id).first()
    if not setor:
        raise HTTPException(status_code=404, detail="Setor não encontrado")
    try:
        db.delete(setor)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Setor em uso por ativos/pessoas e não pode ser excluído")
