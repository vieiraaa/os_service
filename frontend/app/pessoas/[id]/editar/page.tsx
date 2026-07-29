"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { api, ApiError } from "@/lib/api";
import { Pessoa, Filial, Setor } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

const fetcher = (url: string) => api.get<any>(url);

export default function EditarPessoaPage() {
  const pronto = useRequireAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const { data: pessoa } = useSWR<Pessoa>(pronto ? `/pessoas/${id}` : null, fetcher);
  const { data: filiais } = useSWR<Filial[]>(pronto ? "/filiais" : null, fetcher);
  const { data: setores } = useSWR<Setor[]>(pronto ? "/setores" : null, fetcher);

  const [form, setForm] = useState<{
    nome: string; login: string; email: string; filial_id: string; setor_id: string; conta_compartilhada: boolean;
  } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (pessoa && !form) {
      setForm({
        nome: pessoa.nome,
        login: pessoa.login || "",
        email: pessoa.email || "",
        filial_id: pessoa.filial_id || "",
        setor_id: pessoa.setor_id || "",
        conta_compartilhada: pessoa.conta_compartilhada,
      });
    }
  }, [pessoa, form]);

  if (!pronto) return null;
  if (!pessoa || !form) return <p className="text-sm text-muted">Carregando...</p>;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setErro(null);
    setSalvando(true);
    try {
      await api.patch(`/pessoas/${id}`, {
        nome: form.nome,
        login: form.login || null,
        email: form.email || null,
        filial_id: form.filial_id || null,
        setor_id: form.setor_id || null,
        conta_compartilhada: form.conta_compartilhada,
      });
      router.push("/pessoas");
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Editar pessoa</h1>
      </header>

      <form onSubmit={handleSubmit} className="card space-y-4 p-6">
        <div>
          <label className="label">Nome *</label>
          <input className="input" required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        </div>
        <div>
          <label className="label">Login</label>
          <input className="input font-mono" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
        </div>
        <div>
          <label className="label">E-mail</label>
          <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Filial</label>
            <select className="input" value={form.filial_id} onChange={(e) => setForm({ ...form, filial_id: e.target.value })}>
              <option value="">Nenhuma</option>
              {filiais?.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Setor</label>
            <select className="input" value={form.setor_id} onChange={(e) => setForm({ ...form, setor_id: e.target.value })}>
              <option value="">Nenhum</option>
              {setores?.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.conta_compartilhada}
            onChange={(e) => setForm({ ...form, conta_compartilhada: e.target.checked })}
          />
          É uma conta compartilhada/setorial
        </label>

        {erro && <p className="text-sm text-alert-red">{erro}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <a href="/pessoas" className="btn-secondary">Cancelar</a>
          <button type="submit" disabled={salvando} className="btn-primary">
            {salvando ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </div>
  );
}
