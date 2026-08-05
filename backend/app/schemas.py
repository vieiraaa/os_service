from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, EmailStr

from app.models import TipoAtivo, StatusAtivo, TipoMovimentacao, StatusOS, PerfilUsuario


# ---------------------------------------------------------------------------
# Organização
# ---------------------------------------------------------------------------

class FilialBase(BaseModel):
    nome: str
    codigo: Optional[str] = None


class FilialCreate(FilialBase):
    pass


class FilialOut(FilialBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    ativo: bool


class LocalBase(BaseModel):
    nome: str
    filial_id: Optional[str] = None


class LocalCreate(LocalBase):
    pass


class LocalOut(LocalBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    ativo: bool


class SetorBase(BaseModel):
    nome: str


class SetorCreate(SetorBase):
    pass


class SetorOut(SetorBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    ativo: bool


# ---------------------------------------------------------------------------
# Pessoas
# ---------------------------------------------------------------------------

class PessoaBase(BaseModel):
    nome: str
    login: Optional[str] = None
    email: Optional[str] = None
    setor_id: Optional[str] = None
    filial_id: Optional[str] = None
    conta_compartilhada: bool = False


class PessoaCreate(PessoaBase):
    pass


class PessoaOut(PessoaBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    ativo: bool


# ---------------------------------------------------------------------------
# Usuários do sistema / Auth
# ---------------------------------------------------------------------------

class UsuarioSistemaCreate(BaseModel):
    nome: str
    email: EmailStr
    senha: str
    perfil: PerfilUsuario = PerfilUsuario.visualizador


class UsuarioSistemaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    nome: str
    email: str
    perfil: PerfilUsuario
    ativo: bool


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    email: EmailStr
    senha: str


# ---------------------------------------------------------------------------
# Ativo
# ---------------------------------------------------------------------------

class AtivoBase(BaseModel):
    patrimonio: str
    tipo: TipoAtivo
    status: StatusAtivo = StatusAtivo.em_uso
    responsavel_id: Optional[str] = None
    usuario_atual_id: Optional[str] = None
    filial_id: Optional[str] = None
    local_id: Optional[str] = None
    setor_id: Optional[str] = None
    data_aquisicao: Optional[date] = None
    data_entrada: Optional[date] = None
    data_baixa: Optional[date] = None
    observacoes: Optional[str] = None

    fabricante: Optional[str] = None
    modelo: Optional[str] = None
    numero_serie: Optional[str] = None
    processador: Optional[str] = None
    memoria_ram: Optional[str] = None
    armazenamento: Optional[str] = None
    tipo_armazenamento: Optional[str] = None
    sistema_operacional: Optional[str] = None
    versao_windows: Optional[str] = None
    build_windows: Optional[str] = None
    licenca: Optional[str] = None
    nome_computador: Optional[str] = None
    ip_address: Optional[str] = None
    mac_address: Optional[str] = None
    tpm: Optional[bool] = None
    secure_boot: Optional[bool] = None
    antivirus: Optional[str] = None


class AtivoCreate(AtivoBase):
    pass


class AtivoUpdate(BaseModel):
    """Todos os campos opcionais - usado em PATCH.
    IMPORTANTE: responsavel_id e usuario_atual_id são propositalmente
    campos independentes; alterar um nunca deve alterar o outro."""
    tipo: Optional[TipoAtivo] = None
    status: Optional[StatusAtivo] = None
    responsavel_id: Optional[str] = None
    usuario_atual_id: Optional[str] = None
    filial_id: Optional[str] = None
    local_id: Optional[str] = None
    setor_id: Optional[str] = None
    data_aquisicao: Optional[date] = None
    data_entrada: Optional[date] = None
    data_baixa: Optional[date] = None
    observacoes: Optional[str] = None
    fabricante: Optional[str] = None
    modelo: Optional[str] = None
    numero_serie: Optional[str] = None
    processador: Optional[str] = None
    memoria_ram: Optional[str] = None
    armazenamento: Optional[str] = None
    tipo_armazenamento: Optional[str] = None
    sistema_operacional: Optional[str] = None
    versao_windows: Optional[str] = None
    build_windows: Optional[str] = None
    licenca: Optional[str] = None
    nome_computador: Optional[str] = None
    ip_address: Optional[str] = None
    mac_address: Optional[str] = None
    tpm: Optional[bool] = None
    secure_boot: Optional[bool] = None
    antivirus: Optional[str] = None
    observacao_movimentacao: Optional[str] = None  # texto livre p/ registrar no histórico


class AtivoOut(AtivoBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    data_ultima_coleta: Optional[datetime] = None
    responsavel: Optional[PessoaOut] = None
    usuario_atual: Optional[PessoaOut] = None
    filial: Optional[FilialOut] = None
    local: Optional[LocalOut] = None
    setor: Optional[SetorOut] = None
    criado_em: datetime
    atualizado_em: datetime


# ---------------------------------------------------------------------------
# Inventário (payload enviado pelo agente PowerShell)
# ---------------------------------------------------------------------------

class InventarioPayload(BaseModel):
    patrimonio: str
    fabricante: Optional[str] = None
    modelo: Optional[str] = None
    numero_serie: Optional[str] = None
    processador: Optional[str] = None
    memoria_ram: Optional[str] = None
    armazenamento: Optional[str] = None
    tipo_armazenamento: Optional[str] = None
    sistema_operacional: Optional[str] = None
    versao_windows: Optional[str] = None
    build_windows: Optional[str] = None
    nome_computador: Optional[str] = None
    ip_address: Optional[str] = None
    mac_address: Optional[str] = None
    tpm: Optional[bool] = None
    secure_boot: Optional[bool] = None
    antivirus: Optional[str] = None
    usuario_atual_login: Optional[str] = None  # login do usuário logado no Windows
    usuario_atual_nome: Optional[str] = None


# ---------------------------------------------------------------------------
# Movimentação
# ---------------------------------------------------------------------------

class MovimentacaoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    ativo_id: str
    tipo: TipoMovimentacao
    responsavel_anterior_id: Optional[str] = None
    responsavel_novo_id: Optional[str] = None
    usuario_anterior_id: Optional[str] = None
    usuario_novo_id: Optional[str] = None
    local_anterior_id: Optional[str] = None
    local_novo_id: Optional[str] = None
    setor_anterior_id: Optional[str] = None
    setor_novo_id: Optional[str] = None
    filial_anterior_id: Optional[str] = None
    filial_nova_id: Optional[str] = None
    data: datetime
    observacao: Optional[str] = None


class MovimentacaoCreate(BaseModel):
    ativo_id: str
    tipo: TipoMovimentacao
    responsavel_novo_id: Optional[str] = None
    usuario_novo_id: Optional[str] = None
    local_novo_id: Optional[str] = None
    setor_novo_id: Optional[str] = None
    filial_nova_id: Optional[str] = None
    observacao: Optional[str] = None


# ---------------------------------------------------------------------------
# Ordem de Serviço
# ---------------------------------------------------------------------------

class ServicoCatalogoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    nome: str
    ativo: bool


class ServicoCatalogoCreate(BaseModel):
    nome: str


class OrdemServicoCreate(BaseModel):
    ativo_id: str
    tecnico_id: Optional[str] = None
    condicao_recebimento: Optional[str] = None
    problema_relatado: Optional[str] = None
    servico_ids: List[str] = []


class OrdemServicoUpdate(BaseModel):
    tecnico_id: Optional[str] = None
    condicao_recebimento: Optional[str] = None
    problema_relatado: Optional[str] = None
    diagnostico: Optional[str] = None
    servicos_executados_obs: Optional[str] = None
    observacoes: Optional[str] = None
    status: Optional[StatusOS] = None
    servico_ids: Optional[List[str]] = None


class OrdemServicoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    numero: int
    ativo_id: str
    responsavel_id: Optional[str] = None
    usuario_atual_id: Optional[str] = None
    tecnico_id: Optional[str] = None
    data_recebimento: datetime
    data_conclusao: Optional[datetime] = None
    condicao_recebimento: Optional[str] = None
    problema_relatado: Optional[str] = None
    diagnostico: Optional[str] = None
    servicos_executados_obs: Optional[str] = None
    observacoes: Optional[str] = None
    status: StatusOS
    servicos: List[ServicoCatalogoOut] = []


class AnexoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    ordem_servico_id: str
    nome_arquivo: str
    content_type: str
    tamanho_bytes: int
    criado_em: datetime
