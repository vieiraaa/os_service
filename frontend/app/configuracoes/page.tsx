"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";
import { api, ApiError } from "@/lib/api";
import { Filial, Local, Setor } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

const fetcher = (url: string) => api.get<any>(url);

function Secao<T extends { id: string; nome: string }>({
  titulo, descricao, endpoint, itens, extraCampo,
}: {
  titulo: string;
  descricao: string;
  endpoint: string;
  itens: T[] | undefined;
  extraCampo?: { label: string; opcoes: { id: string; nome: string }[] };
}) {
  const [nome, setNome] = useState("");
  const [extraId, setExtraId] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nomeEdicao, setNomeEdicao] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      const payload: Record<string, unknown> = { nome };
      if (extraCampo && extraId) payload.filial_id = extraId;
      await api.post(endpoint, payload);
      setNome("");
      setExtraId("");
      mutate(endpoint);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  function iniciarEdicao(item: T) {
    setEditandoId(item.id);
    setNomeEdicao(item.nome);
  }

  async function salvarEdicao(item: T) {
    try {
      await api.patch(`${endpoint}/${item.id}`, { nome: nomeEdicao, ...(extraCampo ? { filial_id: (item as any).filial_id } : {}) });
      setEditandoId(null);
      mutate(endpoint);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao salvar");
    }
  }

  async function excluir(item: T) {
    if (!confirm(`Excluir "${item.nome}"?`)) return;
    try {
      await api.del(`${endpoint}/${item.id}`);
      mutate(endpoint);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Não foi possível excluir (pode estar em uso).");
    }
  }

  return (
    <div className="card p-5">
      <h2 className="font-display text-sm font-semibold text-ink">{titulo}</h2>
      <p className="mb-4 text-xs text-muted">{descricao}</p>

      <form onSubmit={handleSubmit} className="mb-4 flex gap-2">
        <input
          className="input"
          placeholder="Nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
        />
        {extraCampo && (
          <select className="input max-w-[160px]" value={extraId} onChange={(e) => setExtraId(e.target.value)}>
            <option value="">{extraCampo.label}</option>
            {extraCampo.opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
          </select>
        )}
        <button type="submit" disabled={salvando} className="btn-primary whitespace-nowrap">
          Adicionar
        </button>
      </form>
      {erro && <p className="mb-2 text-xs text-alert-red">{erro}</p>}

      <ul className="divide-y divide-line">
        {itens?.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-2 py-2 text-sm text-ink">
            {editandoId === item.id ? (
              <>
                <input className="input" value={nomeEdicao} onChange={(e) => setNomeEdicao(e.target.value)} />
                <div className="flex gap-2 whitespace-nowrap">
                  <button className="text-tag hover:underline" onClick={() => salvarEdicao(item)}>Salvar</button>
                  <button className="text-muted hover:underline" onClick={() => setEditandoId(null)}>Cancelar</button>
                </div>
              </>
            ) : (
              <>
                <span>{item.nome}</span>
                <div className="flex gap-3 whitespace-nowrap text-xs">
                  <button className="text-tag hover:underline" onClick={() => iniciarEdicao(item)}>Editar</button>
                  <button className="text-alert-red hover:underline" onClick={() => excluir(item)}>Excluir</button>
                </div>
              </>
            )}
          </li>
        ))}
        {itens?.length === 0 && <li className="py-2 text-sm text-muted">Nenhum registro ainda.</li>}
      </ul>
    </div>
  );
}

export default function ConfiguracoesPage() {
  const pronto = useRequireAuth();
  const { data: filiais } = useSWR<Filial[]>(pronto ? "/filiais" : null, fetcher);
  const { data: locais } = useSWR<Local[]>(pronto ? "/locais" : null, fetcher);
  const { data: setores } = useSWR<Setor[]>(pronto ? "/setores" : null, fetcher);

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Configurações</h1>
        <p className="text-sm text-muted">Filiais, locais e setores usados no cadastro de ativos e pessoas</p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Secao titulo="Filiais" descricao="Ex: Matriz, Filial SP" endpoint="/filiais" itens={filiais} />
        <Secao
          titulo="Locais"
          descricao="Ex: Estoque, Recepção"
          endpoint="/locais"
          itens={locais}
          extraCampo={{ label: "Filial (opcional)", opcoes: filiais || [] }}
        />
        <Secao titulo="Setores" descricao="Ex: TI, Financeiro, Logística" endpoint="/setores" itens={setores} />
      </div>
    </div>
  );
}
