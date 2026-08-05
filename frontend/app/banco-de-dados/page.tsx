"use client";

import { useEffect, useState } from "react";
import useSWR, { mutate } from "swr";
import { api, ApiError } from "@/lib/api";
import { TabelaInfo, TabelaSchema, ColunaSchema } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

const fetcher = (url: string) => api.get<any>(url);

const TEXTAREA_HINTS = ["observacao", "observacoes", "diagnostico", "problema", "condicao"];

function ehTextarea(nome: string) {
  return TEXTAREA_HINTS.some((h) => nome.toLowerCase().includes(h));
}

function formatarValorCelula(valor: any) {
  if (valor === null || valor === undefined || valor === "") return "—";
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  return String(valor);
}

function CampoFormulario({
  coluna, valor, onChange,
}: {
  coluna: ColunaSchema;
  valor: any;
  onChange: (v: any) => void;
}) {
  if (coluna.tipo === "enum") {
    return (
      <select className="input" value={valor ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {coluna.opcoes?.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (coluna.tipo === "boolean") {
    return (
      <select
        className="input"
        value={valor === true ? "true" : valor === false ? "false" : ""}
        onChange={(e) => onChange(e.target.value === "" ? null : e.target.value === "true")}
      >
        <option value="">—</option>
        <option value="true">Sim</option>
        <option value="false">Não</option>
      </select>
    );
  }
  if (coluna.tipo === "date") {
    return (
      <input type="date" className="input" value={valor ? String(valor).slice(0, 10) : ""} onChange={(e) => onChange(e.target.value)} />
    );
  }
  if (coluna.tipo === "datetime") {
    return (
      <input
        type="datetime-local"
        className="input"
        value={valor ? String(valor).slice(0, 16) : ""}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  if (coluna.tipo === "integer" || coluna.tipo === "float") {
    return (
      <input
        type="number"
        className="input"
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      />
    );
  }
  if (ehTextarea(coluna.nome)) {
    return <textarea className="input min-h-[70px]" value={valor ?? ""} onChange={(e) => onChange(e.target.value)} />;
  }
  return <input type="text" className="input" value={valor ?? ""} onChange={(e) => onChange(e.target.value)} />;
}

export default function BancoDeDadosPage() {
  const pronto = useRequireAuth();
  const { data: tabelas, error: erroTabelas, isLoading: carregandoTabelas } = useSWR<TabelaInfo[]>(pronto ? "/admin/tabelas" : null, fetcher);

  const [tabelaAtiva, setTabelaAtiva] = useState<string>("");
  const [linhaEditando, setLinhaEditando] = useState<Record<string, any> | null>(null);
  const [criandoNova, setCriandoNova] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!tabelaAtiva && tabelas && tabelas.length > 0) setTabelaAtiva(tabelas[0].nome);
  }, [tabelas, tabelaAtiva]);

  const { data: schema } = useSWR<TabelaSchema>(
    pronto && tabelaAtiva ? `/admin/tabelas/${tabelaAtiva}/schema` : null, fetcher
  );
  const { data: linhas, error: erroLinhas } = useSWR<Record<string, any>[]>(
    pronto && tabelaAtiva ? `/admin/tabelas/${tabelaAtiva}` : null, fetcher
  );

  function iniciarEdicao(linha: Record<string, any>) {
    setLinhaEditando({ ...linha });
    setCriandoNova(false);
    setErro(null);
  }

  function iniciarCriacao() {
    if (!schema) return;
    const vazio: Record<string, any> = {};
    for (const col of schema.colunas) {
      if (!col.somente_leitura) vazio[col.nome] = null;
    }
    setLinhaEditando(vazio);
    setCriandoNova(true);
    setErro(null);
  }

  function cancelarEdicao() {
    setLinhaEditando(null);
    setCriandoNova(false);
    setErro(null);
  }

  async function salvar() {
    if (!schema || !linhaEditando) return;
    setSalvando(true);
    setErro(null);
    try {
      const payload: Record<string, any> = {};
      for (const col of schema.colunas) {
        if (col.somente_leitura) continue;
        payload[col.nome] = linhaEditando[col.nome];
      }
      if (criandoNova) {
        await api.post(`/admin/tabelas/${tabelaAtiva}`, payload);
      } else {
        await api.patch(`/admin/tabelas/${tabelaAtiva}/${linhaEditando.id}`, payload);
      }
      await mutate(`/admin/tabelas/${tabelaAtiva}`);
      cancelarEdicao();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao salvar registro");
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(id: string) {
    if (!confirm("Excluir este registro? Essa ação não pode ser desfeita.")) return;
    try {
      await api.del(`/admin/tabelas/${tabelaAtiva}/${id}`);
      await mutate(`/admin/tabelas/${tabelaAtiva}`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao excluir registro");
    }
  }

  if (!pronto) return null;

  if (erroTabelas) {
    const status = erroTabelas instanceof ApiError ? erroTabelas.status : null;
    return (
      <div className="mx-auto max-w-2xl">
        <header className="mb-6">
          <h1 className="font-display text-2xl font-semibold text-ink">Banco de Dados</h1>
        </header>
        <div className="card border-alert-red/30 bg-alert-redLight p-6 text-sm text-alert-red">
          {status === 403 ? (
            "Este painel é restrito a usuários com perfil administrador."
          ) : status === 401 ? (
            "Sessão expirada. Faça login novamente."
          ) : status === 404 ? (
            "Endpoint /admin/tabelas não encontrado no backend. Confirme se o arquivo app/routers/admin_db.py foi adicionado e registrado em app/main.py (app.include_router(admin_db.router))."
          ) : (
            <>
              Não foi possível carregar as tabelas ({erroTabelas instanceof ApiError ? `HTTP ${erroTabelas.status}: ${erroTabelas.message}` : "erro de rede/CORS — confira NEXT_PUBLIC_API_URL e CORS_ORIGINS"}).
            </>
          )}
        </div>
      </div>
    );
  }

  if (carregandoTabelas || (!tabelas && pronto)) {
    return <p className="mx-auto max-w-6xl text-sm text-muted">Carregando tabelas...</p>;
  }

  if (tabelas && tabelas.length === 0) {
    return <p className="mx-auto max-w-6xl text-sm text-muted">Nenhuma tabela exposta neste painel.</p>;
  }

  const colunasVisiveis = schema?.colunas.slice(0, 8) || [];

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink">Banco de Dados</h1>
        <p className="text-sm text-muted">
          Acesso direto às tabelas do sistema. Use com cuidado — este painel não aplica as
          regras de negócio das telas normais (ex: não gera Movimentação automaticamente).
        </p>
      </header>

      <div className="mb-4 flex items-center justify-between gap-3">
        <select className="input max-w-xs" value={tabelaAtiva} onChange={(e) => { setTabelaAtiva(e.target.value); cancelarEdicao(); }}>
          {tabelas?.map((t) => <option key={t.nome} value={t.nome}>{t.label}</option>)}
        </select>
        <button className="btn-primary" onClick={iniciarCriacao} disabled={!schema}>
          + Nova linha
        </button>
      </div>

      {linhaEditando && schema && (
        <div className="card mb-6 space-y-4 p-5">
          <h2 className="font-display text-sm font-semibold text-ink">
            {criandoNova ? `Nova linha em ${schema.label}` : `Editando registro em ${schema.label}`}
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {schema.colunas.map((col) => (
              <div key={col.nome} className={ehTextarea(col.nome) ? "col-span-2 md:col-span-3" : ""}>
                <label className="label">
                  {col.nome}
                  {col.somente_leitura && <span className="ml-1 text-muted">(auto)</span>}
                </label>
                {col.somente_leitura ? (
                  <p className="truncate rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs text-muted">
                    {formatarValorCelula(linhaEditando[col.nome])}
                  </p>
                ) : (
                  <CampoFormulario
                    coluna={col}
                    valor={linhaEditando[col.nome]}
                    onChange={(v) => setLinhaEditando((atual) => ({ ...(atual as any), [col.nome]: v }))}
                  />
                )}
              </div>
            ))}
          </div>

          {erro && <p className="text-sm text-alert-red">{erro}</p>}

          <div className="flex justify-end gap-3">
            <button className="btn-secondary" onClick={cancelarEdicao}>Cancelar</button>
            <button className="btn-primary" onClick={salvar} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      )}

      {erroLinhas && (
        <p className="mb-4 text-sm text-alert-red">
          Não foi possível carregar os registros de "{tabelaAtiva}"
          {erroLinhas instanceof ApiError ? ` (HTTP ${erroLinhas.status}: ${erroLinhas.message})` : ""}.
        </p>
      )}
      {!linhas && !erroLinhas && tabelaAtiva && (
        <p className="mb-4 text-sm text-muted">Carregando registros...</p>
      )}

      {linhas && schema && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                {colunasVisiveis.map((c) => <th key={c.nome} className="whitespace-nowrap px-3 py-2 font-medium">{c.nome}</th>)}
                <th className="px-3 py-2 font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {linhas.map((linha) => (
                <tr key={linha.id} className="hover:bg-canvas">
                  {colunasVisiveis.map((c) => (
                    <td key={c.nome} className="max-w-[180px] truncate whitespace-nowrap px-3 py-2 text-ink">
                      {formatarValorCelula(linha[c.nome])}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-3 py-2">
                    <button className="mr-3 text-tag hover:underline" onClick={() => iniciarEdicao(linha)}>Editar</button>
                    <button className="text-alert-red hover:underline" onClick={() => excluir(linha.id)}>Excluir</button>
                  </td>
                </tr>
              ))}
              {linhas.length === 0 && (
                <tr>
                  <td colSpan={colunasVisiveis.length + 1} className="px-3 py-8 text-center text-sm text-muted">
                    Nenhum registro nesta tabela.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {schema.colunas.length > 8 && (
            <p className="border-t border-line px-3 py-2 text-xs text-muted">
              Mostrando as primeiras 8 colunas na tabela. Clique em "Editar" para ver e alterar todos os campos.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
