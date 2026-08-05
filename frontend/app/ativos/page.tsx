"use client";

import useSWR from "swr";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { Ativo } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { AssetTag, StatusBadge } from "@/components/badges";

const fetcher = (url: string) => api.get<Ativo[]>(url);

const TIPO_LABELS: Record<string, string> = {
  desktop: "Desktop", notebook: "Notebook", celular: "Celular", tablet: "Tablet",
  headset: "Headset", impressora: "Impressora", monitor: "Monitor", componente: "Componente",
  camera: "Câmera", transformador: "Transformador", outro: "Outro",
};

export default function AtivosPage() {
  const pronto = useRequireAuth();
  const [busca, setBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");
  const [filtroFilial, setFiltroFilial] = useState("");
  const [filtroLocal, setFiltroLocal] = useState("");
  const [filtrosTabela, setFiltrosTabela] = useState({
    patrimonio: "",
    responsavel: "",
    usuario: "",
    local: "",
    filial: "",
  });
  const { data, error, isLoading } = useSWR(
    pronto ? "/ativos" : null,
    fetcher
  );

const ativosFiltrados = useMemo(() => {
  if (!data) return [];

  const texto = busca.toLowerCase();

  return data.filter((ativo) => {

    const buscaGeral =
      !texto ||
      [
        ativo.patrimonio,
        ativo.tipo,
        ativo.status,
        ativo.fabricante,
        ativo.modelo,
        ativo.numero_serie,
        ativo.responsavel?.nome,
        ativo.usuario_atual?.nome,
        ativo.local?.nome,
        ativo.filial?.nome,
      ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(texto);


    const tipoOk =
      !filtroTipo ||
      ativo.tipo === filtroTipo;


    const statusOk =
      !filtroStatus ||
      ativo.status === filtroStatus;


    const filialOk =
      !filtroFilial ||
      ativo.filial?.nome === filtroFilial;


    const localOk =
      !filtroLocal ||
      ativo.local?.nome === filtroLocal;

    return (
      buscaGeral &&
      tipoOk &&
      statusOk &&
      filialOk &&
      localOk
    );
    
  });

}, [
  data,
  busca,
  filtroTipo,
  filtroStatus,
  filtroFilial,
  filtroLocal
]);

  if (!pronto) return null;

  return (
    <div className="mx-auto max-w-6xl">
      
      <header className="mb-6">

          {/* TÍTULO + BOTÃO */}
          <div className="mb-5 flex items-start justify-between">

            <div>
              <h1 className="font-display text-2xl font-semibold text-ink">
                Ativos
              </h1>

              <p className="text-sm text-muted">
                Equipamentos e demais ativos de TI cadastrados
              </p>
            </div>


            <Link
              href="/ativos/novo"
              className="btn-primary whitespace-nowrap"
            >
              + Novo ativo
            </Link>

          </div>



          {/* FILTROS */}
          <div className="card p-4">


            {/* BUSCA */}
            <div className="mb-4">

              <input
                className="input w-full"
                placeholder="🔎 Buscar patrimônio, serial, usuário, modelo..."
                value={busca}
                onChange={(e)=>setBusca(e.target.value)}
              />

            </div>



            {/* LINHA DE FILTROS */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">


              {/* TIPO */}
              <select
                className="input"
                value={filtroTipo}
                onChange={(e)=>setFiltroTipo(e.target.value)}
              >

                <option value="">
                  Todos os tipos
                </option>


                {Object.entries(TIPO_LABELS).map(([key,label])=>(

                  <option key={key} value={key}>
                    {label}
                  </option>

                ))}

              </select>





              {/* STATUS */}
              <select
                className="input"
                value={filtroStatus}
                onChange={(e)=>setFiltroStatus(e.target.value)}
              >

                <option value="">
                  Todos os status
                </option>

                <option value="em_uso">
                  Em uso
                </option>

                <option value="disponivel">
                  Disponível
                </option>

                <option value="manutencao">
                  Manutenção
                </option>

                <option value="baixado">
                  Baixado
                </option>

              </select>





              {/* FILIAL */}
              <select
                className="input"
                value={filtroFilial}
                onChange={(e)=>setFiltroFilial(e.target.value)}
              >

                <option value="">
                  Todas as filiais
                </option>


                {[...new Set(
                  data
                  ?.map(a=>a.filial?.nome)
                  .filter(Boolean)
                )]
                .map((f)=>(

                  <option key={f} value={f}>
                    {f}
                  </option>

                ))}


              </select>





              {/* LOCAL */}
              <select
                className="input"
                value={filtroLocal}
                onChange={(e)=>setFiltroLocal(e.target.value)}
              >

                <option value="">
                  Todos os locais
                </option>


                {[...new Set(
                  data
                  ?.map(a=>a.local?.nome)
                  .filter(Boolean)
                )]
                .map((l)=>(

                  <option key={l} value={l}>
                    {l}
                  </option>

                ))}


              </select>


            </div>




            {/* RODAPÉ DOS FILTROS */}
            <div className="mt-4 flex items-center justify-between">

              <span className="text-xs text-muted">
                {ativosFiltrados.length} ativos encontrados
              </span>


              {(busca || filtroTipo || filtroStatus || filtroFilial || filtroLocal) && (

                <button
                  className="text-xs text-muted hover:text-ink"
                  onClick={()=>{
                    setBusca("");
                    setFiltroTipo("");
                    setFiltroStatus("");
                    setFiltroFilial("");
                    setFiltroLocal("");
                  }}
                >
                  Limpar filtros
                </button>

              )}

            </div>


          </div>


        </header>

      {isLoading && <p className="text-sm text-muted">Carregando...</p>}
      {error && <p className="text-sm text-alert-red">Não foi possível carregar os ativos.</p>}

      {data && (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Patrimônio</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Responsável</th>
                <th className="px-4 py-3 font-medium">Usuário atual</th>
                <th className="px-4 py-3 font-medium">Local</th>
                <th className="px-4 py-3 font-medium">Filial</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ativosFiltrados.map((ativo) => (
                <tr key={ativo.id} className="hover:bg-canvas">
                  <td className="px-4 py-3">
                    <Link href={`/ativos/${ativo.id}`}>
                      <AssetTag patrimonio={ativo.patrimonio} />
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink">{TIPO_LABELS[ativo.tipo] || ativo.tipo}</td>
                  <td className="px-4 py-3 text-ink">{ativo.responsavel?.nome || <span className="text-alert-red">—</span>}</td>
                  <td className="px-4 py-3 text-ink">{ativo.usuario_atual?.nome || <span className="text-muted">—</span>}</td>
                  <td className="px-4 py-3 text-muted">{ativo.local?.nome || "—"}</td>
                  <td className="px-4 py-3 text-muted">{ativo.filial?.nome || "—"}</td>
                  <td className="px-4 py-3"><StatusBadge status={ativo.status} /></td>
                </tr>
              ))}
              {ativosFiltrados.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
                    Nenhum ativo encontrado.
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
