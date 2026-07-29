"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { api, ApiError } from "@/lib/api";
import { Ativo, ServicoCatalogo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { AssetTag } from "@/components/badges";

const fetcher = (url: string) => api.get<any>(url);

export default function NovaOsPage() {
  const pronto = useRequireAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const ativoIdPreSelecionado = searchParams.get("ativo_id") || "";

  const [busca, setBusca] = useState("");
  const [ativoId, setAtivoId] = useState(ativoIdPreSelecionado);
  const [condicaoRecebimento, setCondicaoRecebimento] = useState("");
  const [problemaRelatado, setProblemaRelatado] = useState("");
  const [servicoIds, setServicoIds] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const query = busca ? `/ativos?busca=${encodeURIComponent(busca)}` : "/ativos";
  const { data: ativos } = useSWR<Ativo[]>(pronto && !ativoIdPreSelecionado ? query : null, fetcher);
  const { data: ativoFixo } = useSWR<Ativo>(pronto && ativoIdPreSelecionado ? `/ativos/${ativoIdPreSelecionado}` : null, fetcher);
  const { data: servicos } = useSWR<ServicoCatalogo[]>(pronto ? "/servicos-catalogo" : null, fetcher);

  useEffect(() => {
    if (ativoIdPreSelecionado) setAtivoId(ativoIdPreSelecionado);
  }, [ativoIdPreSelecionado]);

  function toggleServico(id: string) {
    setServicoIds((atual) => (atual.includes(id) ? atual.filter((s) => s !== id) : [...atual, id]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!ativoId) {
      setErro("Selecione o ativo que está entrando para atendimento.");
      return;
    }
    setSalvando(true);
    try {
      const os = await api.post<{ id: string }>("/ordens-servico", {
        ativo_id: ativoId,
        condicao_recebimento: condicaoRecebimento || undefined,
        problema_relatado: problemaRelatado || undefined,
        servico_ids: servicoIds,
      });
      router.push(`/ordens-servico/${os.id}`);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao abrir a OS");
    } finally {
      setSalvando(false);
    }
  }

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Abrir Ordem de Serviço</h1>
        <p className="text-sm text-muted">
          Ao selecionar o ativo, o responsável e o usuário atual são registrados
          automaticamente na OS (snapshot do momento da abertura).
        </p>
      </header>

      <form onSubmit={handleSubmit} className="card space-y-6 p-6">
        <div>
          <label className="label">Ativo *</label>

          {ativoIdPreSelecionado && ativoFixo ? (
            <div className="flex items-center gap-3 rounded-md border border-line bg-canvas px-3 py-2">
              <AssetTag patrimonio={ativoFixo.patrimonio} />
              <span className="text-sm text-ink">{ativoFixo.modelo || ativoFixo.tipo}</span>
            </div>
          ) : (
            <>
              <input
                className="input mb-2"
                placeholder="Buscar por patrimônio, serial..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
              <select className="input" required value={ativoId} onChange={(e) => setAtivoId(e.target.value)}>
                <option value="">Selecione o ativo...</option>
                {ativos?.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.patrimonio} — {a.modelo || a.tipo} {a.responsavel ? `(resp: ${a.responsavel.nome})` : ""}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        <div>
          <label className="label">Condição de recebimento</label>
          <textarea
            className="input min-h-[70px]"
            placeholder="Ex: equipamento com carregador, sem avarias visíveis..."
            value={condicaoRecebimento}
            onChange={(e) => setCondicaoRecebimento(e.target.value)}
          />
        </div>

        <div>
          <label className="label">Problema relatado</label>
          <textarea
            className="input min-h-[70px]"
            placeholder="Ex: computador lento, travando ao abrir o sistema..."
            value={problemaRelatado}
            onChange={(e) => setProblemaRelatado(e.target.value)}
          />
        </div>

        <div>
          <label className="label">Checklist de serviços (opcional nesta etapa)</label>
          <div className="grid grid-cols-2 gap-2 rounded-md border border-line p-3 sm:grid-cols-3">
            {servicos?.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={servicoIds.includes(s.id)}
                  onChange={() => toggleServico(s.id)}
                />
                {s.nome}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">
            Também pode ser marcado depois, ao finalizar o atendimento.
          </p>
        </div>

        {erro && <p className="text-sm text-alert-red">{erro}</p>}

        <div className="flex justify-end gap-3">
          <a href="/ordens-servico" className="btn-secondary">Cancelar</a>
          <button type="submit" disabled={salvando} className="btn-primary">
            {salvando ? "Abrindo..." : "Abrir OS"}
          </button>
        </div>
      </form>
    </div>
  );
}
