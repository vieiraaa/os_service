"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { api, ApiError } from "@/lib/api";
import { Filial, Setor } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

const fetcher = (url: string) => api.get<any>(url);

export default function NovaPessoaPage() {
  const pronto = useRequireAuth();
  const router = useRouter();

  const { data: filiais } = useSWR<Filial[]>(pronto ? "/filiais" : null, fetcher);
  const { data: setores } = useSWR<Setor[]>(pronto ? "/setores" : null, fetcher);

  const [form, setForm] = useState({
    nome: "",
    login: "",
    email: "",
    filial_id: "",
    setor_id: "",
    conta_compartilhada: false,
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      const payload: Record<string, unknown> = {
        nome: form.nome,
        conta_compartilhada: form.conta_compartilhada,
      };
      if (form.login) payload.login = form.login;
      if (form.email) payload.email = form.email;
      if (form.filial_id) payload.filial_id = form.filial_id;
      if (form.setor_id) payload.setor_id = form.setor_id;

      await api.post("/pessoas", payload);
      router.push("/pessoas");
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-lg">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Nova pessoa</h1>
        <p className="text-sm text-muted">
          Pode ser uma pessoa física (responsável, técnico) ou uma conta setorial/compartilhada
          (ex: <span className="font-mono">estoque.matriz</span>) usada como usuário atual.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="card space-y-4 p-6">
        <div>
          <label className="label">Nome *</label>
          <input
            className="input"
            required
            value={form.nome}
            onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
            placeholder="Derick Clayton ou Estoque Matriz"
          />
        </div>
        <div>
          <label className="label">Login</label>
          <input
            className="input font-mono"
            value={form.login}
            onChange={(e) => setForm((f) => ({ ...f, login: e.target.value }))}
            placeholder="derick.clayton"
          />
        </div>
        <div>
          <label className="label">E-mail</label>
          <input
            type="email"
            className="input"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Filial</label>
            <select className="input" value={form.filial_id} onChange={(e) => setForm((f) => ({ ...f, filial_id: e.target.value }))}>
              <option value="">Selecione...</option>
              {filiais?.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Setor</label>
            <select className="input" value={form.setor_id} onChange={(e) => setForm((f) => ({ ...f, setor_id: e.target.value }))}>
              <option value="">Selecione...</option>
              {setores?.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.conta_compartilhada}
            onChange={(e) => setForm((f) => ({ ...f, conta_compartilhada: e.target.checked }))}
          />
          É uma conta compartilhada/setorial (não uma pessoa física)
        </label>

        {erro && <p className="text-sm text-alert-red">{erro}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <a href="/pessoas" className="btn-secondary">Cancelar</a>
          <button type="submit" disabled={salvando} className="btn-primary">
            {salvando ? "Salvando..." : "Cadastrar pessoa"}
          </button>
        </div>
      </form>
    </div>
  );
}
