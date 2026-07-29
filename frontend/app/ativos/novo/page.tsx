"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { api, ApiError } from "@/lib/api";
import { Pessoa, Filial, Local, Setor, TipoAtivo, StatusAtivo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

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

// Campos de hardware só fazem sentido para ativos "informatizados"
const TIPOS_COM_HARDWARE: TipoAtivo[] = ["desktop", "notebook", "tablet", "celular"];

export default function NovoAtivoPage() {
  const pronto = useRequireAuth();
  const router = useRouter();

  const { data: pessoas } = useSWR<Pessoa[]>(pronto ? "/pessoas" : null, fetcher);
  const { data: filiais } = useSWR<Filial[]>(pronto ? "/filiais" : null, fetcher);
  const { data: locais } = useSWR<Local[]>(pronto ? "/locais" : null, fetcher);
  const { data: setores } = useSWR<Setor[]>(pronto ? "/setores" : null, fetcher);

  const [form, setForm] = useState({
    patrimonio: "",
    tipo: "desktop" as TipoAtivo,
    status: "em_uso" as StatusAtivo,
    responsavel_id: "",
    usuario_atual_id: "",
    filial_id: "",
    local_id: "",
    setor_id: "",
    fabricante: "",
    modelo: "",
    numero_serie: "",
    processador: "",
    memoria_ram: "",
    armazenamento: "",
    observacoes: "",
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  function update<K extends keyof typeof form>(campo: K, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  const mostrarHardware = TIPOS_COM_HARDWARE.includes(form.tipo);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      // Envia apenas os campos preenchidos (evita mandar string vazia como FK)
      const payload: Record<string, unknown> = { patrimonio: form.patrimonio, tipo: form.tipo, status: form.status };
      const opcionais: (keyof typeof form)[] = [
        "responsavel_id", "usuario_atual_id", "filial_id", "local_id", "setor_id",
        "fabricante", "modelo", "numero_serie", "processador", "memoria_ram",
        "armazenamento", "observacoes",
      ];
      for (const campo of opcionais) {
        if (form[campo]) payload[campo] = form[campo];
      }

      const ativo = await api.post<{ id: string }>("/ativos", payload);
      router.push(`/ativos/${ativo.id}`);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar o ativo");
    } finally {
      setSalvando(false);
    }
  }

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Novo ativo</h1>
        <p className="text-sm text-muted">Cadastre um equipamento no sistema</p>
      </header>

      <form onSubmit={handleSubmit} className="card space-y-6 p-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Patrimônio *</label>
            <input
              className="input"
              required
              value={form.patrimonio}
              onChange={(e) => update("patrimonio", e.target.value)}
              placeholder="3201"
            />
          </div>
          <div>
            <label className="label">Tipo *</label>
            <select className="input" value={form.tipo} onChange={(e) => update("tipo", e.target.value)}>
              {TIPOS.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => update("status", e.target.value)}>
              {STATUS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Regra de ouro: dois campos independentes, lado a lado, nunca combinados */}
        <div className="grid grid-cols-2 gap-4 rounded-md border border-tag/20 bg-tag-light/40 p-4">
          <div>
            <label className="label">Responsável pelo ativo</label>
            <select
              className="input"
              value={form.responsavel_id}
              onChange={(e) => update("responsavel_id", e.target.value)}
            >
              <option value="">Selecione...</option>
              {pessoas?.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}{p.login ? ` (${p.login})` : ""}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">Controle patrimonial/administrativo</p>
          </div>
          <div>
            <label className="label">Usuário atual</label>
            <select
              className="input"
              value={form.usuario_atual_id}
              onChange={(e) => update("usuario_atual_id", e.target.value)}
            >
              <option value="">Selecione...</option>
              {pessoas?.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}{p.login ? ` (${p.login})` : ""}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">Quem está usando o equipamento agora</p>
          </div>
        </div>
        {!pessoas?.length && (
          <p className="text-xs text-muted">
            Nenhuma pessoa cadastrada ainda. <a href="/pessoas/nova" className="text-tag hover:underline">Cadastre uma pessoa</a> antes, se necessário.
          </p>
        )}

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="label">Filial</label>
            <select className="input" value={form.filial_id} onChange={(e) => update("filial_id", e.target.value)}>
              <option value="">Selecione...</option>
              {filiais?.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Local</label>
            <select className="input" value={form.local_id} onChange={(e) => update("local_id", e.target.value)}>
              <option value="">Selecione...</option>
              {locais?.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Setor</label>
            <select className="input" value={form.setor_id} onChange={(e) => update("setor_id", e.target.value)}>
              <option value="">Selecione...</option>
              {setores?.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
        </div>
        {(!filiais?.length || !locais?.length || !setores?.length) && (
          <p className="text-xs text-muted">
            Faltam filiais, locais ou setores cadastrados? <a href="/configuracoes" className="text-tag hover:underline">Cadastre em Configurações</a>.
          </p>
        )}

        <div>
          <label className="label">Fabricante / Modelo</label>
          <div className="grid grid-cols-2 gap-4">
            <input className="input" value={form.fabricante} onChange={(e) => update("fabricante", e.target.value)} placeholder="Lenovo" />
            <input className="input" value={form.modelo} onChange={(e) => update("modelo", e.target.value)} placeholder="ThinkCentre Neo 50s" />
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
              <input className="input" value={form.memoria_ram} onChange={(e) => update("memoria_ram", e.target.value)} placeholder="8 GB" />
            </div>
            <div>
              <label className="label">Armazenamento</label>
              <input className="input" value={form.armazenamento} onChange={(e) => update("armazenamento", e.target.value)} placeholder="256 GB SSD" />
            </div>
            <p className="col-span-3 text-xs text-muted">
              Esses dados também podem ser preenchidos automaticamente depois pelo agente de inventário.
            </p>
          </div>
        )}

        <div>
          <label className="label">Observações</label>
          <textarea
            className="input min-h-[80px]"
            value={form.observacoes}
            onChange={(e) => update("observacoes", e.target.value)}
          />
        </div>

        {erro && <p className="text-sm text-alert-red">{erro}</p>}

        <div className="flex justify-end gap-3">
          <a href="/ativos" className="btn-secondary">Cancelar</a>
          <button type="submit" disabled={salvando} className="btn-primary">
            {salvando ? "Salvando..." : "Cadastrar ativo"}
          </button>
        </div>
      </form>
    </div>
  );
}
