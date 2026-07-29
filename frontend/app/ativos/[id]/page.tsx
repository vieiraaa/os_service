"use client";

import useSWR from "swr";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { Ativo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { AssetTag, StatusBadge } from "@/components/badges";

const fetcher = (url: string) => api.get<any>(url);

const TIPO_LABELS: Record<string, string> = {
  desktop: "Desktop", notebook: "Notebook", celular: "Celular", tablet: "Tablet",
  headset: "Headset", impressora: "Impressora", monitor: "Monitor", componente: "Componente",
  camera: "Câmera", transformador: "Transformador", outro: "Outro",
};

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className="text-sm text-ink">{value || <span className="text-muted">—</span>}</p>
    </div>
  );
}

export default function AtivoDetalhePage() {
  const pronto = useRequireAuth();
  const params = useParams();
  const id = params.id as string;

  const { data: ativo, error } = useSWR<Ativo>(pronto ? `/ativos/${id}` : null, fetcher);
  const { data: historico } = useSWR<any[]>(pronto ? `/ativos/${id}/historico` : null, fetcher);

  if (!pronto) return null;
  if (error) return <p className="text-sm text-alert-red">Ativo não encontrado.</p>;
  if (!ativo) return <p className="text-sm text-muted">Carregando...</p>;

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-start justify-between">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <AssetTag patrimonio={ativo.patrimonio} />
            <StatusBadge status={ativo.status} />
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            {TIPO_LABELS[ativo.tipo] || ativo.tipo} {ativo.modelo ? `· ${ativo.modelo}` : ""}
          </h1>
          <p className="text-sm text-muted">{ativo.fabricante} {ativo.numero_serie && `· S/N ${ativo.numero_serie}`}</p>
        </div>
        <div className="flex gap-2">
          <a className="btn-secondary" href={`/ativos/${ativo.id}/editar`}>
            Editar
          </a>
          <a className="btn-secondary" href={`/ordens-servico/nova?ativo_id=${ativo.id}`}>
            Abrir OS
          </a>
          <a className="btn-secondary" href={api.fileUrl(`/documentos/termo-responsabilidade/${ativo.id}`)} target="_blank">
            Termo de responsabilidade
          </a>
        </div>
      </header>

      {/* Regra de ouro: Responsável e Usuário atual lado a lado, sempre distintos */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="card border-tag/20 p-5">
          <p className="label">Responsável pelo ativo</p>
          <p className="mt-1 font-display text-lg font-semibold text-ink">
            {ativo.responsavel?.nome || <span className="text-alert-red">Não definido</span>}
          </p>
          {ativo.responsavel?.login && <p className="font-mono text-xs text-muted">{ativo.responsavel.login}</p>}
          <p className="mt-2 text-xs text-muted">Controle patrimonial/administrativo</p>
        </div>
        <div className="card p-5">
          <p className="label">Usuário atual do equipamento</p>
          <p className="mt-1 font-display text-lg font-semibold text-ink">
            {ativo.usuario_atual?.nome || <span className="text-muted">Não definido</span>}
          </p>
          {ativo.usuario_atual?.login && <p className="font-mono text-xs text-muted">{ativo.usuario_atual.login}</p>}
          <p className="mt-2 text-xs text-muted">Conta atualmente logada — pode ser coletada automaticamente</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="card p-5 md:col-span-2">
          <h2 className="mb-4 font-display text-sm font-semibold text-ink">Especificações técnicas</h2>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Processador" value={ativo.processador} />
            <Field label="Memória RAM" value={ativo.memoria_ram} />
            <Field label="Armazenamento" value={ativo.armazenamento} />
            <Field label="Sistema operacional" value={ativo.sistema_operacional} />
            <Field label="Versão do Windows" value={ativo.versao_windows} />
            <Field label="Nome do computador" value={(ativo as any).nome_computador} />
            <Field label="IP" value={ativo.ip_address} />
            <Field label="MAC Address" value={ativo.mac_address} />
            <Field
              label="Última coleta de inventário"
              value={ativo.data_ultima_coleta ? new Date(ativo.data_ultima_coleta).toLocaleString("pt-BR") : null}
            />
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 font-display text-sm font-semibold text-ink">Localização</h2>
          <div className="space-y-4">
            <Field label="Filial" value={ativo.filial?.nome} />
            <Field label="Setor" value={ativo.setor?.nome} />
            <Field label="Local" value={ativo.local?.nome} />
          </div>
        </div>
      </div>

      <div className="mt-6 card p-5">
        <h2 className="mb-4 font-display text-sm font-semibold text-ink">Histórico do ativo</h2>
        <ol className="space-y-4 border-l border-line pl-4">
          {historico && historico.length > 0 ? (
            historico.map((ev) => (
              <li key={ev.id} className="relative">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-tag" />
                <p className="text-xs text-muted">{new Date(ev.data).toLocaleString("pt-BR")}</p>
                <p className="text-sm font-medium text-ink">{ev.detalhe?.replaceAll("_", " ")}</p>
                {ev.observacao && <p className="text-sm text-muted">{ev.observacao}</p>}
              </li>
            ))
          ) : (
            <p className="text-sm text-muted">Sem eventos registrados ainda.</p>
          )}
        </ol>
      </div>
    </div>
  );
}
