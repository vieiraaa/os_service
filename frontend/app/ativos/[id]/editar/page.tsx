"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { api, ApiError } from "@/lib/api";
import { Ativo, Pessoa, Filial, Local, Setor, TipoAtivo, StatusAtivo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { AssetTag } from "@/components/badges";

const fetcher = (url: string) => api.get<any>(url);

const TIPOS: { value: TipoAtivo; label: string }[] = [
  { value: "desktop", label: "Desktop" },
  { value: "notebook", label: "Notebook" },
  { value: "celular", label: "Celular" },
  { value: "tablet", label: "Tablet" },
  { value: "headset", label: "Headset" },
  { value: "impressora", label: "Impressora" },
  { value: "monitor", label: "Monitor" },
  { value: "componente", label: "Componente" },
  { value: "camera", label: "Câmera" },
  { value: "transformador", label: "Transformador" },
  { value: "outro", label: "Outro" },
];

const STATUS: { value: StatusAtivo; label: string }[] = [
  { value: "em_uso", label: "Em uso" },
  { value: "estoque", label: "Estoque" },
  { value: "manutencao", label: "Manutenção" },
  { value: "emprestado", label: "Emprestado" },
  { value: "baixado", label: "Baixado" },
  { value: "extraviado", label: "Extraviado" },
];

const TIPOS_COM_HARDWARE: TipoAtivo[] = ["desktop", "notebook", "tablet", "celular"];

type FormState = {
  tipo: TipoAtivo;
  status: StatusAtivo;
  responsavel_id: string;
  usuario_atual_id: string;
  filial_id: string;
  local_id: string;
  setor_id: string;
  fabricante: string;
  modelo: string;
  numero_serie: string;
  processador: string;
  memoria_ram: string;
  armazenamento: string;
  observacoes: string;
  observacao_movimentacao: string;
};

export default function EditarAtivoPage() {
  const pronto = useRequireAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const { data: ativo } = useSWR<Ativo>(pronto ? `/ativos/${id}` : null, fetcher);
  const { data: pessoas } = useSWR<Pessoa[]>(pronto ? "/pessoas" : null, fetcher);
  const { data: filiais } = useSWR<Filial[]>(pronto ? "/filiais" : null, fetcher);
  const { data: locais } = useSWR<Local[]>(pronto ? "/locais" : null, fetcher);
  const { data: setores } = useSWR<Setor[]>(pronto ? "/setores" : null, fetcher);

  const [form, setForm] = useState<FormState | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (ativo && !form) {
      setForm({
        tipo: ativo.tipo,
        status: ativo.status,
        responsavel_id: ativo.responsavel_id || "",
        usuario_atual_id: ativo.usuario_atual_id || "",
        filial_id: ativo.filial_id || "",
        local_id: ativo.local_id || "",
        setor_id: ativo.setor_id || "",
        fabricante: ativo.fabricante || "",
        modelo: ativo.modelo || "",
        numero_serie: ativo.numero_serie || "",
        processador: ativo.processador || "",
        memoria_ram: ativo.memoria_ram || "",
        armazenamento: ativo.armazenamento || "",
        observacoes: ativo.observacoes || "",
        observacao_movimentacao: "",
      });
    }
  }, [ativo, form]);

  function update<K extends keyof FormState>(campo: K, valor: string) {
    setForm((f) => (f ? { ...f, [campo]: valor } : f));
  }

  if (!pronto) return null;
  if (!ativo || !form) return <p className="text-sm text-muted">Carregando...</p>;

  const mostrarHardware = TIPOS_COM_HARDWARE.includes(form.tipo);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setErro(null);
    setSalvando(true);
    try {
      const payload: Record<string, unknown> = {
        tipo: form.tipo,
        status: form.status,
        // campos abaixo vão como null quando limpos, para permitir remover um vínculo
        responsavel_id: form.responsavel_id || null,
        usuario_atual_id: form.usuario_atual_id || null,
        filial_id: form.filial_id || null,
        local_id: form.local_id || null,
        setor_id: form.setor_id || null,
        fabricante: form.fabricante || null,
        modelo: form.modelo || null,
        numero_serie: form.numero_serie || null,
        processador: form.processador || null,
        memoria_ram: form.memoria_ram || null,
        armazenamento: form.armazenamento || null,
        observacoes: form.observacoes || null,
      };
      if (form.observacao_movimentacao) {
        payload.observacao_movimentacao = form.observacao_movimentacao;
      }
      await api.patch(`/ativos/${id}`, payload);
      router.push(`/ativos/${id}`);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar as alterações");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6 flex items-center gap-3">
        <AssetTag patrimonio={ativo.patrimonio} />
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Editar ativo</h1>
          <p className="text-sm text-muted">O patrimônio não pode ser alterado por aqui.</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="card space-y-6 p-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Tipo</label>
            <select className="input" value={form.tipo} onChange={(e) => update("tipo", e.target.value)}>
              {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => update("status", e.target.value)}>
              {STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 rounded-md border border-tag/20 bg-tag-light/40 p-4">
          <div>
            <label className="label">Responsável pelo ativo</label>
            <select className="input" value={form.responsavel_id} onChange={(e) => update("responsavel_id", e.target.value)}>
              <option value="">Nenhum</option>
              {pessoas?.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.login ? ` (${p.login})` : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Usuário atual</label>
            <select className="input" value={form.usuario_atual_id} onChange={(e) => update("usuario_atual_id", e.target.value)}>
              <option value="">Nenhum</option>
              {pessoas?.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.login ? ` (${p.login})` : ""}</option>)}
            </select>
          </div>
          <p className="col-span-2 text-xs text-muted">
            Alterar qualquer um destes dois campos gera automaticamente um registro no histórico do ativo.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label">Filial</label>
            <select className="input" value={form.filial_id} onChange={(e) => update("filial_id", e.target.value)}>
              <option value="">Nenhuma</option>
              {filiais?.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Local</label>
            <select className="input" value={form.local_id} onChange={(e) => update("local_id", e.target.value)}>
              <option value="">Nenhum</option>
              {locais?.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Setor</label>
            <select className="input" value={form.setor_id} onChange={(e) => update("setor_id", e.target.value)}>
              <option value="">Nenhum</option>
              {setores?.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Fabricante</label>
            <input className="input" value={form.fabricante} onChange={(e) => update("fabricante", e.target.value)} />
          </div>
          <div>
            <label className="label">Modelo</label>
            <input className="input" value={form.modelo} onChange={(e) => update("modelo", e.target.value)} />
          </div>
        </div>

        <div>
          <label className="label">Número de série</label>
          <input className="input" value={form.numero_serie} onChange={(e) => update("numero_serie", e.target.value)} />
        </div>

        {mostrarHardware && (
          <div className="grid grid-cols-3 gap-4 rounded-md border border-line bg-canvas p-4">
            <div>
              <label className="label">Processador</label>
              <input className="input" value={form.processador} onChange={(e) => update("processador", e.target.value)} />
            </div>
            <div>
              <label className="label">Memória RAM</label>
              <input className="input" value={form.memoria_ram} onChange={(e) => update("memoria_ram", e.target.value)} />
            </div>
            <div>
              <label className="label">Armazenamento</label>
              <input className="input" value={form.armazenamento} onChange={(e) => update("armazenamento", e.target.value)} />
            </div>
          </div>
        )}

        <div>
          <label className="label">Observações</label>
          <textarea className="input min-h-[80px]" value={form.observacoes} onChange={(e) => update("observacoes", e.target.value)} />
        </div>

        <div>
          <label className="label">Motivo da alteração (opcional)</label>
          <input
            className="input"
            placeholder="Ex: devolvido ao estoque após troca de equipamento"
            value={form.observacao_movimentacao}
            onChange={(e) => update("observacao_movimentacao", e.target.value)}
          />
          <p className="mt-1 text-xs text-muted">Fica registrado no histórico junto com a mudança.</p>
        </div>

        {erro && <p className="text-sm text-alert-red">{erro}</p>}

        <div className="flex justify-end gap-3">
          <a href={`/ativos/${id}`} className="btn-secondary">Cancelar</a>
          <button type="submit" disabled={salvando} className="btn-primary">
            {salvando ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </div>
  );
}
