export type TipoAtivo =
  | "desktop" | "notebook" | "celular" | "tablet" | "headset"
  | "impressora" | "monitor" | "componente" | "camera" | "transformador" | "outro";

export type StatusAtivo =
  | "em_uso" | "estoque" | "manutencao" | "emprestado" | "baixado" | "extraviado";

export type StatusOS = "aberta" | "em_andamento" | "aguardando_peca" | "concluida" | "cancelada";

export interface Pessoa {
  id: string;
  nome: string;
  login?: string | null;
  email?: string | null;
  setor_id?: string | null;
  filial_id?: string | null;
  conta_compartilhada: boolean;
  ativo: boolean;
}

export interface Filial { id: string; nome: string; codigo?: string | null; ativo: boolean; }
export interface Local { id: string; nome: string; filial_id?: string | null; ativo: boolean; }
export interface Setor { id: string; nome: string; ativo: boolean; }

export interface Ativo {
  id: string;
  patrimonio: string;
  tipo: TipoAtivo;
  status: StatusAtivo;
  responsavel_id?: string | null;
  usuario_atual_id?: string | null;
  filial_id?: string | null;
  local_id?: string | null;
  setor_id?: string | null;
  responsavel?: Pessoa | null;
  usuario_atual?: Pessoa | null;
  filial?: Filial | null;
  local?: Local | null;
  setor?: Setor | null;
  fabricante?: string | null;
  modelo?: string | null;
  numero_serie?: string | null;
  processador?: string | null;
  memoria_ram?: string | null;
  armazenamento?: string | null;
  sistema_operacional?: string | null;
  versao_windows?: string | null;
  ip_address?: string | null;
  mac_address?: string | null;
  data_ultima_coleta?: string | null;
  observacoes?: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface ServicoCatalogo { id: string; nome: string; ativo: boolean; }

export interface OrdemServico {
  id: string;
  numero: number;
  ativo_id: string;
  responsavel_id?: string | null;
  usuario_atual_id?: string | null;
  tecnico_id?: string | null;
  data_recebimento: string;
  data_conclusao?: string | null;
  condicao_recebimento?: string | null;
  problema_relatado?: string | null;
  diagnostico?: string | null;
  observacoes?: string | null;
  status: StatusOS;
  servicos: ServicoCatalogo[];
}

export interface Anexo {
  id: string;
  ordem_servico_id: string;
  nome_arquivo: string;
  content_type: string;
  tamanho_bytes: number;
  criado_em: string;
}

export interface DashboardResumo {
  total_ativos: number;
  ativos_por_categoria: Record<string, number>;
  em_manutencao: number;
  em_estoque: number;
  os_abertas: number;
  os_em_andamento: number;
  os_concluidas: number;
  equipamentos_sem_responsavel: number;
  equipamentos_sem_usuario_atual: number;
  equipamentos_sem_inventario_atualizado: number;
  movimentacoes_recentes: { id: string; ativo_id: string; tipo: string; data: string }[];
}

export interface UsuarioSistema {
  id: string;
  nome: string;
  email: string;
  perfil: "administrador" | "tecnico" | "gestor_ativos" | "visualizador";
  ativo: boolean;
}

export interface TabelaInfo {
  nome: string;
  label: string;
}

export interface ColunaSchema {
  nome: string;
  tipo: "string" | "integer" | "float" | "boolean" | "enum" | "date" | "datetime";
  nullable: boolean;
  primary_key: boolean;
  somente_leitura: boolean;
  opcoes?: string[];
}

export interface TabelaSchema {
  tabela: string;
  label: string;
  colunas: ColunaSchema[];
}
