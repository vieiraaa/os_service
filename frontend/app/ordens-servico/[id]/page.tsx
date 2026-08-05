"use client";

import { useEffect, useState } from "react";
import useSWR, { mutate } from "swr";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { OrdemServico, Ativo, Pessoa, Filial, Local, Setor, ServicoCatalogo, StatusOS, TipoAtivo, StatusAtivo, Anexo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { AssetTag, StatusBadge } from "@/components/badges";

const fetcher = (url: string) => api.get<any>(url);

const STATUS_OS_OPCOES: { value: StatusOS; label: string }[] = [
  { value: "aberta", label: "Aberta" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "aguardando_peca", label: "Aguardando peça" },
  { value: "concluida", label: "Concluída" },
  { value: "cancelada", label: "Cancelada" },
];

const TIPOS: { value: TipoAtivo; label: string }[] = [
  { value: "desktop", label: "Desktop" }, { value: "notebook", label: "Notebook" },
  { value: "celular", label: "Celular" }, { value: "tablet", label: "Tablet" },
  { value: "headset", label: "Headset" }, { value: "impressora", label: "Impressora" },
  { value: "monitor", label: "Monitor" }, { value: "componente", label: "Componente" },
  { value: "camera", label: "Câmera" }, { value: "transformador", label: "Transformador" },
  { value: "outro", label: "Outro" },
];

const STATUS_ATIVO_OPCOES: { value: StatusAtivo; label: string }[] = [
  { value: "em_uso", label: "Em uso" }, { value: "estoque", label: "Estoque" },
  { value: "manutencao", label: "Manutenção" }, { value: "emprestado", label: "Emprestado" },
  { value: "baixado", label: "Baixado" }, { value: "extraviado", label: "Extraviado" },
];

function Campo({ label, children, span }: { label: string; children: React.ReactNode; span?: boolean }) {
  return (
    <div className={span ? "col-span-2 md:col-span-3" : ""}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function formatarTamanho(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function OsDetalhePage() {
  const pronto = useRequireAuth();
  const params = useParams();
  const id = params.id as string;

  const { data: os } = useSWR<OrdemServico>(pronto ? `/ordens-servico/${id}` : null, fetcher);
  const { data: ativo } = useSWR<Ativo>(pronto && os ? `/ativos/${os.ativo_id}` : null, fetcher);
  const { data: servicosCatalogo } = useSWR<ServicoCatalogo[]>(pronto ? "/servicos-catalogo" : null, fetcher);
  const { data: pessoas } = useSWR<Pessoa[]>(pronto ? "/pessoas" : null, fetcher);
  const { data: filiais } = useSWR<Filial[]>(pronto ? "/filiais" : null, fetcher);
  const { data: locais } = useSWR<Local[]>(pronto ? "/locais" : null, fetcher);
  const { data: setores } = useSWR<Setor[]>(pronto ? "/setores" : null, fetcher);
  const { data: anexos } = useSWR<Anexo[]>(pronto ? `/ordens-servico/${id}/anexos` : null, fetcher);

  const [condicaoRecebimento, setCondicaoRecebimento] = useState("");
  const [problemaRelatado, setProblemaRelatado] = useState("");
  const [diagnostico, setDiagnostico] = useState("");
  const [observacoesOs, setObservacoesOs] = useState("");
  const [status, setStatus] = useState<StatusOS>("aberta");
  const [servicoIds, setServicoIds] = useState<string[]>([]);

  const [ativoForm, setAtivoForm] = useState<Record<string, any> | null>(null);

  const [salvando, setSalvando] = useState(false);
  const [enviandoAnexo, setEnviandoAnexo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    if (os) {
      setCondicaoRecebimento(os.condicao_recebimento || "");
      setProblemaRelatado(os.problema_relatado || "");
      setDiagnostico(os.diagnostico || "");
      setObservacoesOs(os.observacoes || "");
      setStatus(os.status);
      setServicoIds(os.servicos.map((s) => s.id));
    }
  }, [os]);

  useEffect(() => {
    if (ativo && !ativoForm) {
      setAtivoForm({
        tipo: ativo.tipo, status: ativo.status,
        responsavel_id: ativo.responsavel_id || "", usuario_atual_id: ativo.usuario_atual_id || "",
        filial_id: ativo.filial_id || "", local_id: ativo.local_id || "", setor_id: ativo.setor_id || "",
        fabricante: ativo.fabricante || "", modelo: ativo.modelo || "", numero_serie: ativo.numero_serie || "",
        processador: ativo.processador || "", memoria_ram: ativo.memoria_ram || "", armazenamento: ativo.armazenamento || "",
        sistema_operacional: ativo.sistema_operacional || "", versao_windows: ativo.versao_windows || "",
        ip_address: ativo.ip_address || "", mac_address: ativo.mac_address || "",
        observacoes: ativo.observacoes || "",
      });
    }
  }, [ativo, ativoForm]);

  function toggleServico(sid: string) {
    setServicoIds((atual) => (atual.includes(sid) ? atual.filter((s) => s !== sid) : [...atual, sid]));
  }

  function atualizarAtivoForm(campo: string, valor: string) {
    setAtivoForm((f) => (f ? { ...f, [campo]: valor } : f));
  }

  async function handleUploadAnexo(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setEnviandoAnexo(true);
    setErro(null);
    try {
      await api.upload(`/ordens-servico/${id}/anexos`, arquivo);
      await mutate(`/ordens-servico/${id}/anexos`);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao enviar a imagem");
    } finally {
      setEnviandoAnexo(false);
      e.target.value = "";
    }
  }

  async function excluirAnexo(anexoId: string) {
    if (!confirm("Remover esta imagem?")) return;
    try {
      await api.del(`/ordens-servico/anexos/${anexoId}`);
      await mutate(`/ordens-servico/${id}/anexos`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao excluir a imagem");
    }
  }

  async function salvar() {
    if (!ativo || !ativoForm) return;
    setSalvando(true);
    setErro(null);
    setSalvo(false);
    try {
      await api.patch(`/ativos/${ativo.id}`, {
        tipo: ativoForm.tipo,
        status: ativoForm.status,
        responsavel_id: ativoForm.responsavel_id || null,
        usuario_atual_id: ativoForm.usuario_atual_id || null,
        filial_id: ativoForm.filial_id || null,
        local_id: ativoForm.local_id || null,
        setor_id: ativoForm.setor_id || null,
        fabricante: ativoForm.fabricante || null,
        modelo: ativoForm.modelo || null,
        numero_serie: ativoForm.numero_serie || null,
        processador: ativoForm.processador || null,
        memoria_ram: ativoForm.memoria_ram || null,
        armazenamento: ativoForm.armazenamento || null,
        sistema_operacional: ativoForm.sistema_operacional || null,
        versao_windows: ativoForm.versao_windows || null,
        ip_address: ativoForm.ip_address || null,
        mac_address: ativoForm.mac_address || null,
        observacoes: ativoForm.observacoes || null,
        observacao_movimentacao: "Atualizado durante a OS",
      });

      await api.patch(`/ordens-servico/${id}`, {
        condicao_recebimento: condicaoRecebimento || undefined,
        problema_relatado: problemaRelatado || undefined,
        diagnostico: diagnostico || undefined,
        observacoes: observacoesOs || undefined,
        status,
        servico_ids: servicoIds,
      });

      await mutate(`/ordens-servico/${id}`);
      await mutate(`/ativos/${ativo.id}`);
      setSalvo(true);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  if (!pronto) return null;
  if (!os || !ativo || !ativoForm) return <p className="text-sm text-muted">Carregando...</p>;

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6 flex items-start justify-between">
        <div>
          <p className="label">Ordem de Serviço</p>
          <h1 className="font-display text-2xl font-semibold text-ink">#{String(os.numero).padStart(4, "0")}</h1>
          <div className="mt-2 flex items-center gap-2">
            <AssetTag patrimonio={ativo.patrimonio} />
            <StatusBadge status={status} />
          </div>
        </div>
        <a className="btn-secondary" href={api.fileUrl(`/documentos/ordem-servico/${os.id}`)} target="_blank">
          Gerar PDF
        </a>
      </header>

      <div className="card mb-6 space-y-4 p-5">
        <h2 className="font-display text-sm font-semibold text-ink">Recebimento</h2>
        <Campo label="Condição de recebimento">
          <textarea className="input min-h-[70px]" value={condicaoRecebimento} onChange={(e) => setCondicaoRecebimento(e.target.value)} />
        </Campo>
        <Campo label="Problema relatado">
          <textarea className="input min-h-[70px]" value={problemaRelatado} onChange={(e) => setProblemaRelatado(e.target.value)} />
        </Campo>
      </div>

      <div className="card mb-6 space-y-4 p-5">
        <h2 className="font-display text-sm font-semibold text-ink">Dados do equipamento</h2>
        <p className="text-xs text-muted">
          Aproveite para completar ou corrigir os dados do patrimônio <strong>{ativo.patrimonio}</strong> enquanto ele está em atendimento.
        </p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <Campo label="Tipo">
            <select className="input" value={ativoForm.tipo} onChange={(e) => atualizarAtivoForm("tipo", e.target.value)}>
              {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Campo>
          <Campo label="Status do ativo">
            <select className="input" value={ativoForm.status} onChange={(e) => atualizarAtivoForm("status", e.target.value)}>
              {STATUS_ATIVO_OPCOES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </Campo>
          <Campo label="Responsável">
            <select className="input" value={ativoForm.responsavel_id} onChange={(e) => atualizarAtivoForm("responsavel_id", e.target.value)}>
              <option value="">—</option>
              {pessoas?.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </Campo>
          <Campo label="Usuário atual">
            <select className="input" value={ativoForm.usuario_atual_id} onChange={(e) => atualizarAtivoForm("usuario_atual_id", e.target.value)}>
              <option value="">—</option>
              {pessoas?.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </Campo>
          <Campo label="Filial">
            <select className="input" value={ativoForm.filial_id} onChange={(e) => atualizarAtivoForm("filial_id", e.target.value)}>
              <option value="">—</option>
              {filiais?.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </Campo>
          <Campo label="Local">
            <select className="input" value={ativoForm.local_id} onChange={(e) => atualizarAtivoForm("local_id", e.target.value)}>
              <option value="">—</option>
              {locais?.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
            </select>
          </Campo>
          <Campo label="Setor">
            <select className="input" value={ativoForm.setor_id} onChange={(e) => atualizarAtivoForm("setor_id", e.target.value)}>
              <option value="">—</option>
              {setores?.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </Campo>
          <Campo label="Fabricante">
            <input className="input" value={ativoForm.fabricante} onChange={(e) => atualizarAtivoForm("fabricante", e.target.value)} />
          </Campo>
          <Campo label="Modelo">
            <input className="input" value={ativoForm.modelo} onChange={(e) => atualizarAtivoForm("modelo", e.target.value)} />
          </Campo>
          <Campo label="Número de série">
            <input className="input" value={ativoForm.numero_serie} onChange={(e) => atualizarAtivoForm("numero_serie", e.target.value)} />
          </Campo>
          <Campo label="Processador">
            <input className="input" value={ativoForm.processador} onChange={(e) => atualizarAtivoForm("processador", e.target.value)} />
          </Campo>
          <Campo label="Memória RAM">
            <input className="input" value={ativoForm.memoria_ram} onChange={(e) => atualizarAtivoForm("memoria_ram", e.target.value)} />
          </Campo>
          <Campo label="Armazenamento">
            <input className="input" value={ativoForm.armazenamento} onChange={(e) => atualizarAtivoForm("armazenamento", e.target.value)} />
          </Campo>
          <Campo label="Sistema operacional">
            <input className="input" value={ativoForm.sistema_operacional} onChange={(e) => atualizarAtivoForm("sistema_operacional", e.target.value)} />
          </Campo>
          <Campo label="Versão do Windows">
            <input className="input" value={ativoForm.versao_windows} onChange={(e) => atualizarAtivoForm("versao_windows", e.target.value)} />
          </Campo>
          <Campo label="IP">
            <input className="input" value={ativoForm.ip_address} onChange={(e) => atualizarAtivoForm("ip_address", e.target.value)} />
          </Campo>
          <Campo label="MAC Address">
            <input className="input" value={ativoForm.mac_address} onChange={(e) => atualizarAtivoForm("mac_address", e.target.value)} />
          </Campo>
          <Campo label="Observações do equipamento" span>
            <textarea className="input min-h-[60px]" value={ativoForm.observacoes} onChange={(e) => atualizarAtivoForm("observacoes", e.target.value)} />
          </Campo>
        </div>
        <p className="text-xs text-muted">
          Dica: se você estiver no computador do equipamento agora, rode o agente de inventário e
          esses campos técnicos são preenchidos automaticamente pela API.
        </p>
      </div>

      <div className="card mb-6 space-y-5 p-5">
        <h2 className="font-display text-sm font-semibold text-ink">Atendimento técnico</h2>

        <Campo label="Status da OS">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as StatusOS)}>
            {STATUS_OS_OPCOES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </Campo>

        <Campo label="Diagnóstico">
          <textarea className="input min-h-[80px]" value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} />
        </Campo>

        <Campo label="Serviços executados">
          <div className="grid grid-cols-2 gap-2 rounded-md border border-line p-3 sm:grid-cols-3">
            {servicosCatalogo?.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={servicoIds.includes(s.id)} onChange={() => toggleServico(s.id)} />
                {s.nome}
              </label>
            ))}
          </div>
        </Campo>

        <Campo label="Observações da OS">
          <textarea className="input min-h-[70px]" value={observacoesOs} onChange={(e) => setObservacoesOs(e.target.value)} />
        </Campo>
      </div>

      <div className="card mb-6 space-y-4 p-5">
        <h2 className="font-display text-sm font-semibold text-ink">Fotos anexadas</h2>

        {anexos && anexos.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {anexos.map((a) => (
              <div key={a.id} className="group relative overflow-hidden rounded-md border border-line">
                <a href={api.fileUrl(`/ordens-servico/anexos/${a.id}/arquivo`)} target="_blank">
                  <img
                    src={api.fileUrl(`/ordens-servico/anexos/${a.id}/arquivo`)}
                    alt={a.nome_arquivo}
                    className="h-24 w-full object-cover"
                  />
                </a>
                <div className="flex items-center justify-between bg-canvas px-2 py-1 text-[11px] text-muted">
                  <span>{formatarTamanho(a.tamanho_bytes)}</span>
                  <button onClick={() => excluirAnexo(a.id)} className="text-alert-red hover:underline">
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="btn-secondary inline-flex cursor-pointer">
            {enviandoAnexo ? "Enviando..." : "+ Anexar imagem"}
            <input type="file" accept="image/*" className="hidden" onChange={handleUploadAnexo} disabled={enviandoAnexo} />
          </label>
          <p className="mt-1 text-xs text-muted">JPG, PNG ou WEBP, até 8 MB.</p>
        </div>
      </div>

      {erro && <p className="mb-3 text-sm text-alert-red">{erro}</p>}
      {salvo && <p className="mb-3 text-sm text-alert-green">Alterações salvas.</p>}

      <div className="flex justify-end pb-10">
        <button onClick={salvar} disabled={salvando} className="btn-primary">
          {salvando ? "Salvando..." : "Salvar alterações"}
        </button>
      </div>
    </div>
  );
}
