"use client";

import useSWR from "swr";
import { useState } from "react";
import { api } from "@/lib/api";
import { Pessoa } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

const fetcher = (url: string) => api.get<Pessoa[]>(url);

export default function PessoasPage() {
  const pronto = useRequireAuth();
  const [busca, setBusca] = useState("");
  const query = busca ? `/pessoas?busca=${encodeURIComponent(busca)}` : "/pessoas";
  const { data, error, isLoading } = useSWR(pronto ? query : null, fetcher);

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Pessoas</h1>
          <p className="text-sm text-muted">
            Responsáveis, usuários atuais (incluindo contas setoriais) e técnicos
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            className="input max-w-xs"
            placeholder="Buscar por nome ou login..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <a href="/pessoas/nova" className="btn-primary whitespace-nowrap">+ Nova pessoa</a>
        </div>
      </header>

      {isLoading && <p className="text-sm text-muted">Carregando...</p>}
      {error && <p className="text-sm text-alert-red">Não foi possível carregar as pessoas.</p>}

      {data && (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Nome</th>
                <th className="px-4 py-3 font-medium">Login</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">E-mail</th>
                <th className="px-4 py-3 font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((p) => (
                <tr key={p.id} className="hover:bg-canvas">
                  <td className="px-4 py-3 font-medium text-ink">{p.nome}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{p.login || "—"}</td>
                  <td className="px-4 py-3 text-muted">
                    {p.conta_compartilhada ? "Conta compartilhada" : "Pessoa"}
                  </td>
                  <td className="px-4 py-3 text-muted">{p.email || "—"}</td>
                  <td className="px-4 py-3">
                    <a href={`/pessoas/${p.id}/editar`} className="text-tag hover:underline">Editar</a>
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted">
                    Nenhuma pessoa encontrada.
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
