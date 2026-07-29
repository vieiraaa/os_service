from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import UsuarioSistema, PerfilUsuario
from app.schemas import LoginRequest, Token, UsuarioSistemaCreate, UsuarioSistemaOut
from app.auth import (
    hash_senha, verificar_senha, criar_access_token, requer_perfis, get_current_user
)

router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.post("/login", response_model=Token)
def login(dados: LoginRequest, db: Session = Depends(get_db)):
    usuario = db.query(UsuarioSistema).filter(UsuarioSistema.email == dados.email).first()
    if not usuario or not verificar_senha(dados.senha, usuario.senha_hash):
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos")
    if not usuario.ativo:
        raise HTTPException(status_code=403, detail="Usuário desativado")
    token = criar_access_token({"sub": usuario.id, "perfil": usuario.perfil.value})
    return Token(access_token=token)


@router.post("/usuarios", response_model=UsuarioSistemaOut)
def criar_usuario(
    dados: UsuarioSistemaCreate,
    db: Session = Depends(get_db),
    _admin=Depends(requer_perfis(PerfilUsuario.administrador)),
):
    if db.query(UsuarioSistema).filter(UsuarioSistema.email == dados.email).first():
        raise HTTPException(status_code=400, detail="E-mail já cadastrado")
    usuario = UsuarioSistema(
        nome=dados.nome,
        email=dados.email,
        senha_hash=hash_senha(dados.senha),
        perfil=dados.perfil,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    return usuario


@router.post("/bootstrap-admin", response_model=UsuarioSistemaOut)
def bootstrap_admin(dados: UsuarioSistemaCreate, db: Session = Depends(get_db)):
    """Cria o primeiro administrador. Só funciona se ainda não existir nenhum usuário.
    Use apenas na configuração inicial do sistema."""
    if db.query(UsuarioSistema).count() > 0:
        raise HTTPException(
            status_code=403,
            detail="Já existe usuário cadastrado. Use /auth/usuarios com um administrador logado.",
        )
    usuario = UsuarioSistema(
        nome=dados.nome,
        email=dados.email,
        senha_hash=hash_senha(dados.senha),
        perfil=PerfilUsuario.administrador,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    return usuario


@router.get("/me", response_model=UsuarioSistemaOut)
def me(usuario=Depends(get_current_user)):
    return usuario
