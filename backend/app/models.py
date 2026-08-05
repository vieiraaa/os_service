import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    Column, String, Integer, Boolean, DateTime, Date, Text, ForeignKey,
    Enum, Table, func
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base


def gen_uuid():
    return str(uuid.uuid4())


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class TipoAtivo(str, enum.Enum):
    desktop = "desktop"
    notebook = "notebook"
    celular = "celular"
    tablet = "tablet"
    headset = "headset"
    impressora = "impressora"
    monitor = "monitor"
    componente = "componente"
    camera = "camera"
    transformador = "transformador"
    outro = "outro"


class StatusAtivo(str, enum.Enum):
    em_uso = "em_uso"
    estoque = "estoque"
    manutencao = "manutencao"
    emprestado = "emprestado"
    baixado = "baixado"
    extraviado = "extraviado"


class TipoMovimentacao(str, enum.Enum):
    troca_responsavel = "troca_responsavel"
    troca_usuario_atual = "troca_usuario_atual"
    troca_setor = "troca_setor"
    troca_local = "troca_local"
    troca_filial = "troca_filial"
    envio_manutencao = "envio_manutencao"
    envio_estoque = "envio_estoque"
    devolucao_estoque = "devolucao_estoque"
    transferencia_unidade = "transferencia_unidade"
    baixa = "baixa"
    entrada_inicial = "entrada_inicial"
    atualizacao_inventario = "atualizacao_inventario"


class StatusOS(str, enum.Enum):
    aberta = "aberta"
    em_andamento = "em_andamento"
    aguardando_peca = "aguardando_peca"
    concluida = "concluida"
    cancelada = "cancelada"


class PerfilUsuario(str, enum.Enum):
    administrador = "administrador"
    tecnico = "tecnico"
    gestor_ativos = "gestor_ativos"
    visualizador = "visualizador"


# ---------------------------------------------------------------------------
# Organização: Filial / Local / Setor
# ---------------------------------------------------------------------------

class Filial(Base):
    __tablename__ = "filiais"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    nome = Column(String(120), nullable=False, unique=True)
    codigo = Column(String(30))
    ativo = Column(Boolean, default=True)
    criado_em = Column(DateTime(timezone=True), server_default=func.now())

    locais = relationship("Local", back_populates="filial")


class Local(Base):
    __tablename__ = "locais"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    nome = Column(String(120), nullable=False)
    filial_id = Column(UUID(as_uuid=False), ForeignKey("filiais.id"))
    ativo = Column(Boolean, default=True)

    filial = relationship("Filial", back_populates="locais")


class Setor(Base):
    __tablename__ = "setores"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    nome = Column(String(120), nullable=False, unique=True)
    ativo = Column(Boolean, default=True)


# ---------------------------------------------------------------------------
# Pessoas (responsáveis, usuários atuais, técnicos)
# ---------------------------------------------------------------------------

class Pessoa(Base):
    __tablename__ = "pessoas"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    nome = Column(String(150), nullable=False)
    login = Column(String(80), unique=True, index=True)
    email = Column(String(150))
    setor_id = Column(UUID(as_uuid=False), ForeignKey("setores.id"), nullable=True)
    filial_id = Column(UUID(as_uuid=False), ForeignKey("filiais.id"), nullable=True)
    conta_compartilhada = Column(Boolean, default=False)  # ex: estoque.matriz
    ativo = Column(Boolean, default=True)
    criado_em = Column(DateTime(timezone=True), server_default=func.now())

    setor = relationship("Setor")
    filial = relationship("Filial")


# ---------------------------------------------------------------------------
# Usuários do sistema (autenticação)
# ---------------------------------------------------------------------------

class UsuarioSistema(Base):
    __tablename__ = "usuarios_sistema"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    nome = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    senha_hash = Column(String(255), nullable=False)
    perfil = Column(Enum(PerfilUsuario), nullable=False, default=PerfilUsuario.visualizador)
    ativo = Column(Boolean, default=True)
    criado_em = Column(DateTime(timezone=True), server_default=func.now())


# ---------------------------------------------------------------------------
# Ativo (entidade central)
# ---------------------------------------------------------------------------

class Ativo(Base):
    __tablename__ = "ativos"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    patrimonio = Column(String(40), unique=True, index=True, nullable=False)
    tipo = Column(Enum(TipoAtivo), nullable=False)
    status = Column(Enum(StatusAtivo), nullable=False, default=StatusAtivo.em_uso)

    # Responsável x Usuário atual -- SEMPRE independentes (regra de ouro do sistema)
    responsavel_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)
    usuario_atual_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)

    filial_id = Column(UUID(as_uuid=False), ForeignKey("filiais.id"), nullable=True)
    local_id = Column(UUID(as_uuid=False), ForeignKey("locais.id"), nullable=True)
    setor_id = Column(UUID(as_uuid=False), ForeignKey("setores.id"), nullable=True)

    data_aquisicao = Column(Date, nullable=True)
    data_entrada = Column(Date, nullable=True)
    data_baixa = Column(Date, nullable=True)
    observacoes = Column(Text)

    # Campos de equipamentos informatizados (nulos para ativos não-TI, ex: transformador)
    fabricante = Column(String(80))
    modelo = Column(String(120))
    numero_serie = Column(String(120))
    processador = Column(String(150))
    memoria_ram = Column(String(60))
    armazenamento = Column(String(60))
    tipo_armazenamento = Column(String(30))  # HDD / SSD / NVMe
    sistema_operacional = Column(String(60))
    versao_windows = Column(String(30))
    build_windows = Column(String(30))
    licenca = Column(String(120))
    nome_computador = Column(String(120))
    ip_address = Column(String(45))
    mac_address = Column(String(30))
    tpm = Column(Boolean, nullable=True)
    secure_boot = Column(Boolean, nullable=True)
    antivirus = Column(String(80))
    data_ultima_coleta = Column(DateTime(timezone=True), nullable=True)

    criado_em = Column(DateTime(timezone=True), server_default=func.now())
    atualizado_em = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    responsavel = relationship("Pessoa", foreign_keys=[responsavel_id])
    usuario_atual = relationship("Pessoa", foreign_keys=[usuario_atual_id])
    filial = relationship("Filial")
    local = relationship("Local")
    setor = relationship("Setor")

    movimentacoes = relationship("Movimentacao", back_populates="ativo", order_by="Movimentacao.data.desc()")
    ordens_servico = relationship("OrdemServico", back_populates="ativo", order_by="OrdemServico.criado_em.desc()")


# ---------------------------------------------------------------------------
# Movimentações (histórico de mudanças de estado do ativo)
# ---------------------------------------------------------------------------

class Movimentacao(Base):
    __tablename__ = "movimentacoes"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    ativo_id = Column(UUID(as_uuid=False), ForeignKey("ativos.id"), nullable=False)
    tipo = Column(Enum(TipoMovimentacao), nullable=False)

    responsavel_anterior_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)
    responsavel_novo_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)

    usuario_anterior_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)
    usuario_novo_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)

    local_anterior_id = Column(UUID(as_uuid=False), ForeignKey("locais.id"), nullable=True)
    local_novo_id = Column(UUID(as_uuid=False), ForeignKey("locais.id"), nullable=True)

    setor_anterior_id = Column(UUID(as_uuid=False), ForeignKey("setores.id"), nullable=True)
    setor_novo_id = Column(UUID(as_uuid=False), ForeignKey("setores.id"), nullable=True)

    filial_anterior_id = Column(UUID(as_uuid=False), ForeignKey("filiais.id"), nullable=True)
    filial_nova_id = Column(UUID(as_uuid=False), ForeignKey("filiais.id"), nullable=True)

    data = Column(DateTime(timezone=True), server_default=func.now())
    realizado_por_id = Column(UUID(as_uuid=False), ForeignKey("usuarios_sistema.id"), nullable=True)
    observacao = Column(Text)

    ativo = relationship("Ativo", back_populates="movimentacoes")


# ---------------------------------------------------------------------------
# Checklist de serviços (catálogo)
# ---------------------------------------------------------------------------

class ServicoCatalogo(Base):
    __tablename__ = "servicos_catalogo"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    nome = Column(String(120), nullable=False, unique=True)
    ativo = Column(Boolean, default=True)


os_servicos = Table(
    "os_servicos",
    Base.metadata,
    Column("ordem_servico_id", UUID(as_uuid=False), ForeignKey("ordens_servico.id"), primary_key=True),
    Column("servico_id", UUID(as_uuid=False), ForeignKey("servicos_catalogo.id"), primary_key=True),
)


# ---------------------------------------------------------------------------
# Ordem de Serviço
# ---------------------------------------------------------------------------

class OrdemServico(Base):
    __tablename__ = "ordens_servico"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    numero = Column(Integer, unique=True, autoincrement=True)
    ativo_id = Column(UUID(as_uuid=False), ForeignKey("ativos.id"), nullable=False)

    # snapshot de responsável/usuário atual no momento da abertura (auditável)
    responsavel_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)
    usuario_atual_id = Column(UUID(as_uuid=False), ForeignKey("pessoas.id"), nullable=True)

    tecnico_id = Column(UUID(as_uuid=False), ForeignKey("usuarios_sistema.id"), nullable=True)

    data_recebimento = Column(DateTime(timezone=True), server_default=func.now())
    data_conclusao = Column(DateTime(timezone=True), nullable=True)

    condicao_recebimento = Column(Text)
    problema_relatado = Column(Text)
    diagnostico = Column(Text)
    servicos_executados_obs = Column(Text)
    observacoes = Column(Text)

    status = Column(Enum(StatusOS), nullable=False, default=StatusOS.aberta)

    criado_em = Column(DateTime(timezone=True), server_default=func.now())
    atualizado_em = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    ativo = relationship("Ativo", back_populates="ordens_servico")
    responsavel = relationship("Pessoa", foreign_keys=[responsavel_id])
    usuario_atual = relationship("Pessoa", foreign_keys=[usuario_atual_id])
    tecnico = relationship("UsuarioSistema")
    servicos = relationship("ServicoCatalogo", secondary=os_servicos)
    anexos = relationship("OrdemServicoAnexo", back_populates="ordem_servico", order_by="OrdemServicoAnexo.criado_em")


# ---------------------------------------------------------------------------
# Anexos (imagens) de uma Ordem de Serviço
# ---------------------------------------------------------------------------

class OrdemServicoAnexo(Base):
    __tablename__ = "ordens_servico_anexos"
    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    ordem_servico_id = Column(UUID(as_uuid=False), ForeignKey("ordens_servico.id"), nullable=False)
    nome_arquivo = Column(String(255), nullable=False)
    content_type = Column(String(100), nullable=False)
    tamanho_bytes = Column(Integer, nullable=False)
    # Armazenado como base64 no próprio banco - funciona em qualquer ambiente
    # de deploy (Vercel/Render/etc) sem depender de disco persistente.
    conteudo_base64 = Column(Text, nullable=False)
    criado_em = Column(DateTime(timezone=True), server_default=func.now())

    ordem_servico = relationship("OrdemServico", back_populates="anexos")
