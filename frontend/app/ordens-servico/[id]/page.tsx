"use client";

import { useEffect, useState } from "react";
import useSWR, { mutate } from "swr";
import { useParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { OrdemServico, Ativo, ServicoCatalogo, StatusOS } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { AssetTag, StatusBadge } from "@/components/badges";

const fetcher = (url: string) => api.get<any>(url);

const STATUS_OPCOES: { value: StatusOS; label: string }[] = [
  { value: "aberta", label: "Aberta" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "aguardando_peca", label: "Aguardando peça" },
  { value: "concluida", label: "Concluída" },
  { value: "cancelada", label: "Cancelada" },
];

export default function OsDetalhePage() {
  const pronto = useRequireAuth();
  const params = useParams();
  const id = params.id as string;

  const { data: os } = useSWR<OrdemServico>(pronto ? `/ordens-servico/${id}` : null, fetcher);
  const { data: ativo } = useSWR<Ativo>(pronto && os ? `/ativos/${os.ativo_id}` : null, fetcher);
  const { data: servicosCatalogo } = useSWR<ServicoCatalogo[]>(pronto ? "/servicos-catalogo" : null, fetcher);

  const [diagnostico, setDiagnostico] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [status, setStatus] = useState<StatusOS>("aberta");
  const [servicoIds, setServicoIds] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    if (os) {
      setDiagnostico(os.diagnostico || "");
      setObservacoes(os.observacoes || "");
      setStatus(os.status);
      setServicoIds(os.servicos.map((s) => s.id));
    }
  }, [os]);

  function toggleServico(sid: string) {
    setServicoIds((atual) => (atual.includes(sid) ? atual.filter((s) => s !== sid) : [...atual, sid]));
  }

  async function salvar() {
    setSalvando(true);
    setErro(null);
    setSalvo(false);
    try {
      await api.patch(`/ordens-servico/${id}`, {
        diagnostico: diagnostico || undefined,
        observacoes: observacoes || undefined,
        status,
        servico_ids: servicoIds,
      });
      await mutate(`/ordens-servico/${id}`);
      setSalvo(true);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  if (!pronto) return null;
  if (!os || !ativo) return <p className="text-sm text-muted">Carregando...</p>;

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6 flex items-start justify-between">
        <div>
          <p className="label">Ordem de Serviço</p>
          <h1 className="font-display text-2xl font-semibold text-ink">#{String(os.numero).padStart(4, "0")}</h1>
          <div className="mt-2 flex items-center gap-2">
            <AssetTag patrimonio={ativo.patrimonio} />
            <StatusBadge status={os.status} />
          </div>
        </div>
        <a className="btn-secondary" href={api.fileUrl(`/documentos/ordem-servico/${os.id}`)} target="_blank">
          Gerar PDF
        </a>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-4">
        <div className="card p-4">
          <p className="label">Responsável (na abertura)</p>
          <p className="text-sm text-ink">{ativo.responsavel?.nome || "—"}</p>
        </div>
        <div className="card p-4">
          <p className="label">Usuário atual (na abertura)</p>
          <p className="text-sm text-ink">{ativo.usuario_atual?.nome || "—"}</p>
        </div>
      </div>

      <div className="card mb-6 space-y-4 p-5">
        <div>
          <p className="label">Condição de recebimento</p>
          <p className="text-sm text-ink">{os.condicao_recebimento || "—"}</p>
        </div>
        <div>
          <p className="label">Problema relatado</p>
          <p className="text-sm text-ink">{os.problema_relatado || "—"}</p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          salvar();
        }}
        className="card space-y-5 p-5"
      >
        <h2 className="font-display text-sm font-semibold text-ink">Atendimento técnico</h2>

        <div>
          <label className="label">Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as StatusOS)}>
            {STATUS_OPCOES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>

        <div>
          <label className="label">Diagnóstico</label>
          <textarea className="input min-h-[80px]" value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} />
        </div>

        <div>
          <label className="label">Serviços executados</label>
          <div className="grid grid-cols-2 gap-2 rounded-md border border-line p-3 sm:grid-cols-3">
            {servicosCatalogo?.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={servicoIds.includes(s.id)} onChange={() => toggleServico(s.id)} />
                {s.nome}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Observações</label>
          <textarea className="input min-h-[70px]" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
        </div>

        {erro && <p className="text-sm text-alert-red">{erro}</p>}
        {salvo && <p className="text-sm text-alert-green">Alterações salvas.</p>}

        <div className="flex justify-end">
          <button type="submit" disabled={salvando} className="btn-primary">
            {salvando ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </div>
  );
}
