from datetime import datetime, timedelta

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import UsuarioSistema, PerfilUsuario


# OAuth2 / JWT
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login"
)

# Hash de senhas
password_hash = PasswordHash.recommended()


def hash_senha(senha: str) -> str:
    return password_hash.hash(senha)


def verificar_senha(senha: str, senha_hash: str) -> bool:
    return password_hash.verify(senha, senha_hash)


def criar_access_token(dados: dict) -> str:
    to_encode = dados.copy()

    expira = datetime.utcnow() + timedelta(
        minutes=settings.access_token_expire_minutes
    )

    to_encode.update({"exp": expira})

    return jwt.encode(
        to_encode,
        settings.secret_key,
        algorithm=settings.algorithm
    )


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> UsuarioSistema:

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Não foi possível validar as credenciais",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if token is None:
        raise credentials_exception

    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[settings.algorithm]
        )

        user_id: str = payload.get("sub")

        if user_id is None:
            raise credentials_exception

    except JWTError:
        raise credentials_exception

    user = (
        db.query(UsuarioSistema)
        .filter(UsuarioSistema.id == user_id)
        .first()
    )

    if user is None or not user.ativo:
        raise credentials_exception

    return user


def requer_perfis(*perfis_permitidos: PerfilUsuario):
    """
    Dependency factory: restringe endpoint a determinados perfis.
    Administrador sempre tem acesso independente da lista informada.
    """

    def dependency(
        usuario: UsuarioSistema = Depends(get_current_user)
    ) -> UsuarioSistema:

        if usuario.perfil == PerfilUsuario.administrador:
            return usuario

        if usuario.perfil not in perfis_permitidos:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Seu perfil não tem permissão para esta ação",
            )

        return usuario

    return dependency


def verificar_agent_api_key(x_agent_key: str) -> None:
    if x_agent_key != settings.agent_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Chave de API do agente inválida",
        )