import io
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.database import get_db
from app.models import OrdemServico, Ativo, Movimentacao, Pessoa

router = APIRouter(prefix="/documentos", tags=["Geração de PDF"])

styles = getSampleStyleSheet()
titulo_style = ParagraphStyle("titulo", parent=styles["Heading1"], fontSize=14, spaceAfter=12)
label_style = ParagraphStyle("label", parent=styles["Normal"], fontSize=9, textColor=colors.grey)
valor_style = ParagraphStyle("valor", parent=styles["Normal"], fontSize=11, spaceAfter=6)


def _pessoa_nome(pessoa):
    if not pessoa:
        return "—"
    if pessoa.login:
        return f"{pessoa.nome} ({pessoa.login})"
    return pessoa.nome


def _campo(label, valor):
    return [Paragraph(label, label_style), Paragraph(str(valor) if valor is not None else "—", valor_style)]


@router.get("/ordem-servico/{os_id}")
def pdf_ordem_servico(os_id: str, db: Session = Depends(get_db)):
    os_ = db.query(OrdemServico).filter(OrdemServico.id == os_id).first()
    if not os_:
        raise HTTPException(status_code=404, detail="OS não encontrada")
    ativo = os_.ativo

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm)
    elementos = []

    elementos.append(Paragraph(f"Ordem de Serviço #{os_.numero:04d}", titulo_style))
    elementos.append(Paragraph(f"Emitida em {datetime.utcnow().strftime('%d/%m/%Y %H:%M')}", label_style))
    elementos.append(Spacer(1, 0.6 * cm))

    dados_ativo = [
        _campo("Patrimônio", ativo.patrimonio),
        _campo("Tipo", ativo.tipo.value),
        _campo("Fabricante / Modelo", f"{ativo.fabricante or '—'} / {ativo.modelo or '—'}"),
        _campo("Número de série", ativo.numero_serie),
        _campo("Responsável pelo ativo", _pessoa_nome(os_.responsavel)),
        _campo("Usuário atual", _pessoa_nome(os_.usuario_atual)),
        _campo("Filial / Setor / Local", f"{ativo.filial.nome if ativo.filial else '—'} / "
               f"{ativo.setor.nome if ativo.setor else '—'} / {ativo.local.nome if ativo.local else '—'}"),
    ]
    tabela_ativo = Table([[c[0], c[1]] for c in dados_ativo], colWidths=[6 * cm, 10 * cm])
    tabela_ativo.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.lightgrey),
    ]))
    elementos.append(tabela_ativo)
    elementos.append(Spacer(1, 0.8 * cm))

    elementos.append(Paragraph("Condição de recebimento", label_style))
    elementos.append(Paragraph(os_.condicao_recebimento or "—", valor_style))

    elementos.append(Paragraph("Problema relatado", label_style))
    elementos.append(Paragraph(os_.problema_relatado or "—", valor_style))

    elementos.append(Paragraph("Diagnóstico", label_style))
    elementos.append(Paragraph(os_.diagnostico or "—", valor_style))

    if os_.servicos:
        elementos.append(Paragraph("Serviços executados", label_style))
        for s in os_.servicos:
            elementos.append(Paragraph(f"• {s.nome}", valor_style))

    elementos.append(Paragraph("Observações", label_style))
    elementos.append(Paragraph(os_.observacoes or "—", valor_style))

    elementos.append(Spacer(1, 0.6 * cm))
    elementos.append(Paragraph(f"Status: {os_.status.value}", label_style))
    if os_.data_conclusao:
        elementos.append(Paragraph(f"Concluída em: {os_.data_conclusao.strftime('%d/%m/%Y')}", label_style))

    doc.build(elementos)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=OS_{os_.numero:04d}.pdf"},
    )


@router.get("/termo-responsabilidade/{ativo_id}")
def pdf_termo_responsabilidade(ativo_id: str, db: Session = Depends(get_db)):
    """Termo de responsabilidade: usa sempre o RESPONSÁVEL PELO ATIVO
    (nunca o usuário atual)."""
    ativo = db.query(Ativo).filter(Ativo.id == ativo_id).first()
    if not ativo:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm)
    elementos = [
        Paragraph("Termo de Responsabilidade de Equipamento", titulo_style),
        Spacer(1, 0.4 * cm),
        Paragraph(
            f"Pelo presente termo, <b>{_pessoa_nome(ativo.responsavel)}</b> declara-se responsável "
            f"pela guarda e bom uso do equipamento abaixo descrito, patrimônio da empresa.",
            valor_style,
        ),
        Spacer(1, 0.5 * cm),
    ]
    dados = [
        _campo("Patrimônio", ativo.patrimonio),
        _campo("Tipo", ativo.tipo.value),
        _campo("Fabricante / Modelo", f"{ativo.fabricante or '—'} / {ativo.modelo or '—'}"),
        _campo("Número de série", ativo.numero_serie),
        _campo("Filial / Setor / Local", f"{ativo.filial.nome if ativo.filial else '—'} / "
               f"{ativo.setor.nome if ativo.setor else '—'} / {ativo.local.nome if ativo.local else '—'}"),
        _campo("Data de entrada", ativo.data_entrada.strftime("%d/%m/%Y") if ativo.data_entrada else "—"),
    ]
    tabela = Table([[c[0], c[1]] for c in dados], colWidths=[6 * cm, 10 * cm])
    tabela.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.lightgrey),
    ]))
    elementos.append(tabela)
    elementos.append(Spacer(1, 2 * cm))
    elementos.append(Paragraph("_" * 50, valor_style))
    elementos.append(Paragraph(_pessoa_nome(ativo.responsavel), label_style))
    elementos.append(Paragraph("Assinatura do responsável", label_style))

    doc.build(elementos)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=Termo_Responsabilidade_{ativo.patrimonio}.pdf"},
    )


@router.get("/termo-movimentacao/{movimentacao_id}")
def pdf_termo_movimentacao(movimentacao_id: str, db: Session = Depends(get_db)):
    mov = db.query(Movimentacao).filter(Movimentacao.id == movimentacao_id).first()
    if not mov:
        raise HTTPException(status_code=404, detail="Movimentação não encontrada")
    ativo = mov.ativo

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm)
    elementos = [
        Paragraph("Termo de Movimentação de Ativo", titulo_style),
        Paragraph(f"Data: {mov.data.strftime('%d/%m/%Y %H:%M')}", label_style),
        Spacer(1, 0.4 * cm),
        Paragraph(f"Tipo de movimentação: <b>{mov.tipo.value}</b>", valor_style),
        Spacer(1, 0.3 * cm),
    ]
    def _buscar_pessoa(pessoa_id):
        return db.query(Pessoa).filter(Pessoa.id == pessoa_id).first() if pessoa_id else None

    dados = [_campo("Patrimônio", ativo.patrimonio)]

    if mov.responsavel_anterior_id or mov.responsavel_novo_id:
        dados.append(_campo(
            "Responsável (anterior → novo)",
            f"{_pessoa_nome(_buscar_pessoa(mov.responsavel_anterior_id))} → "
            f"{_pessoa_nome(_buscar_pessoa(mov.responsavel_novo_id))}",
        ))
    if mov.usuario_anterior_id or mov.usuario_novo_id:
        dados.append(_campo(
            "Usuário atual (anterior → novo)",
            f"{_pessoa_nome(_buscar_pessoa(mov.usuario_anterior_id))} → "
            f"{_pessoa_nome(_buscar_pessoa(mov.usuario_novo_id))}",
        ))
    dados.append(_campo("Observação", mov.observacao))
    tabela = Table([[c[0], c[1]] for c in dados], colWidths=[6 * cm, 10 * cm])
    tabela.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.lightgrey),
    ]))
    elementos.append(tabela)

    doc.build(elementos)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=Movimentacao_{ativo.patrimonio}.pdf"},
    )
