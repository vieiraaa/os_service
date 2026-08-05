"use client";

import useSWR from "swr";
import { api } from "@/lib/api";
import { OrdemServico } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { StatusBadge } from "@/components/badges";

const fetcher = (url: string) => api.get<OrdemServico[]>(url);

export default function OrdensServicoPage() {
  const pronto = useRequireAuth();
  const { data, error, isLoading } = useSWR(pronto ? "/ordens-servico" : null, fetcher);

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Ordens de Serviço</h1>
          <p className="text-sm text-muted">Manutenções, formatações e atendimentos técnicos</p>
        </div>
        <a href="/ordens-servico/nova" className="btn-primary whitespace-nowrap">+ Abrir OS</a>
      </header>

      {isLoading && <p className="text-sm text-muted">Carregando...</p>}
      {error && <p className="text-sm text-alert-red">Não foi possível carregar as OS.</p>}

      {data && (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Nº</th>
                <th className="px-4 py-3 font-medium">Problema relatado</th>
                <th className="px-4 py-3 font-medium">Recebida em</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((os) => (
                <tr key={os.id} className="hover:bg-canvas">
                  <td className="px-4 py-3 font-mono text-ink">#{String(os.numero).padStart(4, "0")}</td>
                  <td className="px-4 py-3 text-ink">{os.problema_relatado || "—"}</td>
                  <td className="px-4 py-3 text-muted">{new Date(os.data_recebimento).toLocaleDateString("pt-BR")}</td>
                  <td className="px-4 py-3"><StatusBadge status={os.status} /></td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <a href={`/ordens-servico/${os.id}`} className="mr-3 text-tag hover:underline">Editar</a>
                    <a
                      className="text-tag hover:underline"
                      href={api.fileUrl(`/documentos/ordem-servico/${os.id}`)}
                      target="_blank"
                    >
                      PDF
                    </a>
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted">
                    Nenhuma OS registrada.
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
