export function AssetTag({ patrimonio }: { patrimonio: string }) {
  return <span className="asset-tag">{patrimonio}</span>;
}

const STATUS_STYLES: Record<string, string> = {
  em_uso: "bg-alert-greenLight text-alert-green",
  estoque: "bg-tag-light text-tag-dark",
  manutencao: "bg-alert-amberLight text-alert-amber",
  emprestado: "bg-alert-amberLight text-alert-amber",
  baixado: "bg-line text-muted",
  extraviado: "bg-alert-redLight text-alert-red",
  aberta: "bg-alert-amberLight text-alert-amber",
  em_andamento: "bg-tag-light text-tag-dark",
  aguardando_peca: "bg-alert-amberLight text-alert-amber",
  concluida: "bg-alert-greenLight text-alert-green",
  cancelada: "bg-line text-muted",
};

const STATUS_LABELS: Record<string, string> = {
  em_uso: "Em uso",
  estoque: "Estoque",
  manutencao: "Manutenção",
  emprestado: "Emprestado",
  baixado: "Baixado",
  extraviado: "Extraviado",
  aberta: "Aberta",
  em_andamento: "Em andamento",
  aguardando_peca: "Aguardando peça",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status] || "bg-line text-muted"}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}
