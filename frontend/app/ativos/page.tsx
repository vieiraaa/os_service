"use client";

import useSWR from "swr";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { Ativo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { AssetTag, StatusBadge } from "@/components/badges";

const fetcher = (url: string) => api.get<Ativo[]>(url);

const TIPO_LABELS: Record<string, string> = {
  desktop: "Desktop", notebook: "Notebook", celular: "Celular", tablet: "Tablet",
  headset: "Headset", impressora: "Impressora", monitor: "Monitor", componente: "Componente",
  camera: "Câmera", transformador: "Transformador", outro: "Outro",
};

export default function AtivosPage() {
  const pronto = useRequireAuth();
  const [busca, setBusca] = useState("");
  const query = busca ? `/ativos?busca=${encodeURIComponent(busca)}` : "/ativos";
  const { data, error, isLoading } = useSWR(pronto ? query : null, fetcher);

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Ativos</h1>
          <p className="text-sm text-muted">Equipamentos e demais ativos de TI cadastrados</p>
        </div>
        <div className="flex items-center gap-3">
          <input
            className="input max-w-xs"
            placeholder="Buscar por patrimônio, serial..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <Link href="/ativos/novo" className="btn-primary whitespace-nowrap">
            + Novo ativo
          </Link>
        </div>
      </header>

      {isLoading && <p className="text-sm text-muted">Carregando...</p>}
      {error && <p className="text-sm text-alert-red">Não foi possível carregar os ativos.</p>}

      {data && (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Patrimônio</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Responsável</th>
                <th className="px-4 py-3 font-medium">Usuário atual</th>
                <th className="px-4 py-3 font-medium">Local</th>
                <th className="px-4 py-3 font-medium">Filial</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((ativo) => (
                <tr key={ativo.id} className="hover:bg-canvas">
                  <td className="px-4 py-3">
                    <Link href={`/ativos/${ativo.id}`}>
                      <AssetTag patrimonio={ativo.patrimonio} />
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink">{TIPO_LABELS[ativo.tipo] || ativo.tipo}</td>
                  <td className="px-4 py-3 text-ink">{ativo.responsavel?.nome || <span className="text-alert-red">—</span>}</td>
                  <td className="px-4 py-3 text-ink">{ativo.usuario_atual?.nome || <span className="text-muted">—</span>}</td>
                  <td className="px-4 py-3 text-muted">{ativo.local?.nome || "—"}</td>
                  <td className="px-4 py-3 text-muted">{ativo.filial?.nome || "—"}</td>
                  <td className="px-4 py-3"><StatusBadge status={ativo.status} /></td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
                    Nenhum ativo encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
