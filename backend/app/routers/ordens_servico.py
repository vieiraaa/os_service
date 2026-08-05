import base64

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime
import io

from app.database import get_db
from app.models import OrdemServico, Ativo, ServicoCatalogo, StatusOS, PerfilUsuario, OrdemServicoAnexo
from app.schemas import OrdemServicoCreate, OrdemServicoUpdate, OrdemServicoOut, AnexoOut
from app.auth import requer_perfis

router = APIRouter(prefix="/ordens-servico", tags=["Ordens de Serviço"])

GESTAO_E_TECNICO = (PerfilUsuario.gestor_ativos, PerfilUsuario.tecnico)

TIPOS_IMAGEM_PERMITIDOS = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"}
TAMANHO_MAXIMO_BYTES = 8 * 1024 * 1024  # 8 MB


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


# ---------------------------------------------------------------------------
# Anexos (fotos/imagens da OS)
# ---------------------------------------------------------------------------

@router.get("/{os_id}/anexos", response_model=List[AnexoOut])
def listar_anexos(os_id: str, db: Session = Depends(get_db)):
    os_ = db.query(OrdemServico).filter(OrdemServico.id == os_id).first()
    if not os_:
        raise HTTPException(status_code=404, detail="OS não encontrada")
    return os_.anexos


@router.post("/{os_id}/anexos", response_model=AnexoOut)
async def enviar_anexo(
    os_id: str,
    arquivo: UploadFile = File(...),
    db: Session = Depends(get_db),
    _u=Depends(requer_perfis(*GESTAO_E_TECNICO)),
):
    os_ = db.query(OrdemServico).filter(OrdemServico.id == os_id).first()
    if not os_:
        raise HTTPException(status_code=404, detail="OS não encontrada")

    if arquivo.content_type not in TIPOS_IMAGEM_PERMITIDOS:
        raise HTTPException(
            status_code=400,
            detail=f"Tipo de arquivo não suportado ({arquivo.content_type}). Envie uma imagem (jpg, png, webp).",
        )

    conteudo = await arquivo.read()
    if len(conteudo) > TAMANHO_MAXIMO_BYTES:
        raise HTTPException(status_code=400, detail="Imagem muito grande (máximo 8 MB).")

    anexo = OrdemServicoAnexo(
        ordem_servico_id=os_.id,
        nome_arquivo=arquivo.filename or "imagem",
        content_type=arquivo.content_type,
        tamanho_bytes=len(conteudo),
        conteudo_base64=base64.b64encode(conteudo).decode("ascii"),
    )
    db.add(anexo)
    db.commit()
    db.refresh(anexo)
    return anexo


@router.get("/anexos/{anexo_id}/arquivo")
def baixar_anexo(anexo_id: str, db: Session = Depends(get_db)):
    anexo = db.query(OrdemServicoAnexo).filter(OrdemServicoAnexo.id == anexo_id).first()
    if not anexo:
        raise HTTPException(status_code=404, detail="Anexo não encontrado")
    conteudo = base64.b64decode(anexo.conteudo_base64)
    return StreamingResponse(
        io.BytesIO(conteudo),
        media_type=anexo.content_type,
        headers={"Content-Disposition": f'inline; filename="{anexo.nome_arquivo}"'},
    )


@router.delete("/anexos/{anexo_id}", status_code=204)
def excluir_anexo(
    anexo_id: str,
    db: Session = Depends(get_db),
    _u=Depends(requer_perfis(*GESTAO_E_TECNICO)),
):
    anexo = db.query(OrdemServicoAnexo).filter(OrdemServicoAnexo.id == anexo_id).first()
    if not anexo:
        raise HTTPException(status_code=404, detail="Anexo não encontrado")
    db.delete(anexo)
    db.commit()
