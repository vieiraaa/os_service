"use client";

import useSWR from "swr";
import { api } from "@/lib/api";
import { DashboardResumo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

const fetcher = (url: string) => api.get<DashboardResumo>(url);

const CATEGORIA_LABELS: Record<string, string> = {
  desktop: "Desktops",
  notebook: "Notebooks",
  celular: "Celulares",
  tablet: "Tablets",
  headset: "Headsets",
  impressora: "Impressoras",
  monitor: "Monitores",
  componente: "Componentes",
  camera: "Câmeras",
  transformador: "Transformadores",
  outro: "Outros",
};

function StatCard({ label, value, tone }: { label: string; value: number; tone?: "amber" | "red" | "default" }) {
  const toneClass =
    tone === "amber" ? "text-alert-amber" : tone === "red" ? "text-alert-red" : "text-ink";
  return (
    <div className="card p-5">
      <p className="label">{label}</p>
      <p className={`mt-1 font-display text-3xl font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const pronto = useRequireAuth();
  const { data, error, isLoading } = useSWR(pronto ? "/dashboard/resumo" : null, fetcher);

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Dashboard</h1>
        <p className="text-sm text-muted">Visão geral dos ativos de TI</p>
      </header>

      {isLoading && <p className="text-sm text-muted">Carregando...</p>}
      {error && <p className="text-sm text-alert-red">Não foi possível carregar o dashboard.</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard label="Total de ativos" value={data.total_ativos} />
            <StatCard label="Em manutenção" value={data.em_manutencao} tone="amber" />
            <StatCard label="Em estoque" value={data.em_estoque} />
            <StatCard label="OS abertas" value={data.os_abertas} tone="amber" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard label="OS em andamento" value={data.os_em_andamento} />
            <StatCard label="OS concluídas" value={data.os_concluidas} />
            <StatCard label="Sem responsável" value={data.equipamentos_sem_responsavel} tone="red" />
            <StatCard label="Sem usuário atual" value={data.equipamentos_sem_usuario_atual} tone="red" />
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="card p-5">
              <h2 className="mb-4 font-display text-sm font-semibold text-ink">Ativos por categoria</h2>
              <ul className="space-y-2">
                {Object.entries(data.ativos_por_categoria).map(([cat, qtd]) => (
                  <li key={cat} className="flex items-center justify-between text-sm">
                    <span className="text-muted">{CATEGORIA_LABELS[cat] || cat}</span>
                    <span className="font-medium text-ink">{qtd}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-5">
              <h2 className="mb-4 font-display text-sm font-semibold text-ink">Movimentações recentes</h2>
              <ul className="space-y-3">
                {data.movimentacoes_recentes.length === 0 && (
                  <li className="text-sm text-muted">Nenhuma movimentação registrada.</li>
                )}
                {data.movimentacoes_recentes.map((m) => (
                  <li key={m.id} className="flex items-center justify-between text-sm">
                    <span className="text-ink">{m.tipo.replaceAll("_", " ")}</span>
                    <span className="text-xs text-muted">{new Date(m.data).toLocaleString("pt-BR")}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {data.equipamentos_sem_inventario_atualizado > 0 && (
            <div className="mt-6 card border-alert-amber/30 bg-alert-amberLight p-4 text-sm text-alert-amber">
              {data.equipamentos_sem_inventario_atualizado} equipamento(s) sem inventário atualizado há mais de 90 dias.
            </div>
          )}
        </>
      )}
    </div>
  );
}
