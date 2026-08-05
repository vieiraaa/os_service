"""
Importador da planilha atual -> Sistema de Gestão de Ativos de TI
--------------------------------------------------------------------
Lê um arquivo Excel (.xlsx) com uma aba de Ativos e, opcionalmente, uma aba
de Movimentações, e importa os dados para o banco do sistema, criando
automaticamente Filiais/Locais/Setores/Pessoas que ainda não existirem.

COMO USAR
---------
1. Instale as dependências (uma vez só):
     pip install -r requirements-import.txt --break-system-packages

2. Ajuste o arquivo mapeamento_colunas.json para bater com os nomes de
   coluna EXATOS da sua planilha (veja os comentários dentro do arquivo).

3. Rode primeiro em modo de simulação (não grava nada no banco):
     python importar_planilha.py "C:/caminho/Planilha.xlsx"

   Revise o resumo impresso no terminal: quantos ativos seriam criados/
   atualizados, quantas movimentações, e a lista de avisos (linhas puladas,
   tipos não reconhecidos, etc).

4. Quando o resumo estiver correto, rode de novo com --commit para gravar:
     python importar_planilha.py "C:/caminho/Planilha.xlsx" --commit

O script é seguro para rodar mais de uma vez: ativos são identificados pelo
patrimônio (se já existir, ele é ATUALIZADO, não duplicado). Pessoas são
identificadas por login (se houver) ou nome.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import unicodedata
from pathlib import Path

import pandas as pd

# Garante que "app" seja importável independente de onde o script é chamado
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import func  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.database import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Ativo, Pessoa, Filial, Local, Setor, Movimentacao,
    TipoAtivo, StatusAtivo, TipoMovimentacao,
)

# ---------------------------------------------------------------------------
# Normalização / mapeamento de valores de texto para os enums do sistema
# ---------------------------------------------------------------------------

def normalizar(texto) -> str:
    if texto is None:
        return ""
    texto = str(texto).strip()
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    return texto.lower()


def limpar(valor):
    """Converte célula vazia/NaN em None; caso contrário retorna string limpa.
    Trata números inteiros lidos como float pelo pandas (ex: patrimônio 3201
    vindo como 3201.0) para não virar '3201.0' na hora de comparar/gravar."""
    if valor is None:
        return None
    try:
        if pd.isna(valor):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(valor, float):
        if valor.is_integer():
            return str(int(valor))
        return str(valor)
    texto = str(valor).strip()
    return texto or None


MAPA_TIPO_ATIVO = {
    "desktop": TipoAtivo.desktop, "computador": TipoAtivo.desktop, "pc": TipoAtivo.desktop,
    "cpu": TipoAtivo.desktop,
    "notebook": TipoAtivo.notebook, "laptop": TipoAtivo.notebook, "note": TipoAtivo.notebook,
    "celular": TipoAtivo.celular, "smartphone": TipoAtivo.celular, "telefone": TipoAtivo.celular,
    "tablet": TipoAtivo.tablet,
    "headset": TipoAtivo.headset, "fone": TipoAtivo.headset,
    "impressora": TipoAtivo.impressora,
    "monitor": TipoAtivo.monitor,
    "componente": TipoAtivo.componente, "peca": TipoAtivo.componente,
    "camera": TipoAtivo.camera,
    "transformador": TipoAtivo.transformador,
}

MAPA_STATUS_ATIVO = {
    "em uso": StatusAtivo.em_uso, "uso": StatusAtivo.em_uso, "ativo": StatusAtivo.em_uso,
    "estoque": StatusAtivo.estoque, "disponivel": StatusAtivo.estoque,
    "manutencao": StatusAtivo.manutencao, "em manutencao": StatusAtivo.manutencao,
    "emprestado": StatusAtivo.emprestado, "emprestimo": StatusAtivo.emprestado,
    "baixado": StatusAtivo.baixado, "baixa": StatusAtivo.baixado, "descartado": StatusAtivo.baixado,
    "extraviado": StatusAtivo.extraviado, "perdido": StatusAtivo.extraviado, "roubado": StatusAtivo.extraviado,
}

MAPA_TIPO_MOVIMENTACAO = {
    "troca de responsavel": TipoMovimentacao.troca_responsavel,
    "novo responsavel": TipoMovimentacao.troca_responsavel,
    "troca de usuario": TipoMovimentacao.troca_usuario_atual,
    "troca de usuario atual": TipoMovimentacao.troca_usuario_atual,
    "troca de setor": TipoMovimentacao.troca_setor,
    "troca de local": TipoMovimentacao.troca_local,
    "troca de filial": TipoMovimentacao.troca_filial,
    "envio para manutencao": TipoMovimentacao.envio_manutencao,
    "manutencao": TipoMovimentacao.envio_manutencao,
    "envio para estoque": TipoMovimentacao.envio_estoque,
    "devolucao ao estoque": TipoMovimentacao.devolucao_estoque,
    "devolucao": TipoMovimentacao.devolucao_estoque,
    "transferencia": TipoMovimentacao.transferencia_unidade,
    "transferencia de unidade": TipoMovimentacao.transferencia_unidade,
    "baixa": TipoMovimentacao.baixa,
}


def mapear_enum(valor: str, mapa: dict, avisos: list, contexto: str, padrao):
    chave = normalizar(valor)
    if not chave:
        return padrao
    if chave in mapa:
        return mapa[chave]
    avisos.append(f"{contexto}: valor '{valor}' não reconhecido, usando padrão ({padrao}).")
    return padrao


# ---------------------------------------------------------------------------
# Get-or-create de entidades auxiliares
# ---------------------------------------------------------------------------

def get_or_create_filial(db: Session, cache: dict, nome: str):
    if not nome:
        return None
    chave = normalizar(nome)
    if chave in cache:
        return cache[chave]
    filial = db.query(Filial).filter(func.lower(Filial.nome) == nome.lower()).first()
    if not filial:
        filial = Filial(nome=nome.strip())
        db.add(filial)
        db.flush()
    cache[chave] = filial
    return filial


def get_or_create_local(db: Session, cache: dict, nome: str, filial: Filial | None):
    if not nome:
        return None
    chave = normalizar(nome)
    if chave in cache:
        return cache[chave]
    local = db.query(Local).filter(func.lower(Local.nome) == nome.lower()).first()
    if not local:
        local = Local(nome=nome.strip(), filial_id=filial.id if filial else None)
        db.add(local)
        db.flush()
    cache[chave] = local
    return local


def get_or_create_setor(db: Session, cache: dict, nome: str):
    if not nome:
        return None
    chave = normalizar(nome)
    if chave in cache:
        return cache[chave]
    setor = db.query(Setor).filter(func.lower(Setor.nome) == nome.lower()).first()
    if not setor:
        setor = Setor(nome=nome.strip())
        db.add(setor)
        db.flush()
    cache[chave] = setor
    return setor


def get_or_create_pessoa(db: Session, cache: dict, nome: str, login: str | None):
    if not nome and not login:
        return None
    chave = normalizar(login or nome)
    if chave in cache:
        return cache[chave]
    pessoa = None
    if login:
        pessoa = db.query(Pessoa).filter(func.lower(Pessoa.login) == login.lower()).first()
    if not pessoa and nome:
        pessoa = db.query(Pessoa).filter(func.lower(Pessoa.nome) == nome.lower()).first()
    if not pessoa:
        pessoa = Pessoa(
            nome=nome or login,
            login=login,
            conta_compartilhada="." in (login or "") and not nome,
        )
        db.add(pessoa)
        db.flush()
    cache[chave] = pessoa
    return pessoa


def parse_data(valor):
    if valor is None or (isinstance(valor, float) and pd.isna(valor)):
        return None
    if isinstance(valor, pd.Timestamp):
        return valor.to_pydatetime()
    try:
        return pd.to_datetime(valor, dayfirst=True, errors="coerce").to_pydatetime()
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Importação de Ativos
# ---------------------------------------------------------------------------

def importar_ativos(db: Session, caminho_planilha: Path, config: dict, caches: dict, stats: dict, avisos: list):
    cfg = config.get("planilha_ativos")
    if not cfg:
        avisos.append("Configuração 'planilha_ativos' ausente no mapeamento - pulando.")
        return

    try:
        df = pd.read_excel(caminho_planilha, sheet_name=cfg["aba"])
    except ValueError:
        avisos.append(f"Aba '{cfg['aba']}' não encontrada na planilha - pulando ativos.")
        return

    col = cfg["colunas"]

    def valor(row, chave_interna):
        nome_coluna = col.get(chave_interna)
        if not nome_coluna or nome_coluna not in row:
            return None
        return limpar(row[nome_coluna])

    for i, row in df.iterrows():
        linha_num = i + 2  # +2 = cabeçalho + índice 0-based
        patrimonio = valor(row, "patrimonio")
        if not patrimonio:
            avisos.append(f"Ativos linha {linha_num}: sem patrimônio - linha ignorada.")
            continue

        tipo_bruto = valor(row, "tipo")
        tipo = mapear_enum(tipo_bruto, MAPA_TIPO_ATIVO, avisos, f"Ativos linha {linha_num} (tipo)", TipoAtivo.outro)

        status_bruto = valor(row, "status")
        status = mapear_enum(status_bruto, MAPA_STATUS_ATIVO, avisos, f"Ativos linha {linha_num} (status)", StatusAtivo.em_uso)

        filial = get_or_create_filial(db, caches["filiais"], valor(row, "filial"))
        local = get_or_create_local(db, caches["locais"], valor(row, "local"), filial)
        setor = get_or_create_setor(db, caches["setores"], valor(row, "setor"))
        responsavel = get_or_create_pessoa(db, caches["pessoas"], valor(row, "responsavel_nome"), valor(row, "responsavel_login"))
        usuario_atual = get_or_create_pessoa(db, caches["pessoas"], valor(row, "usuario_atual_nome"), valor(row, "usuario_atual_login"))

        ativo = db.query(Ativo).filter(Ativo.patrimonio == patrimonio).first()
        criando = ativo is None
        if criando:
            ativo = Ativo(patrimonio=patrimonio)
            db.add(ativo)

        ativo.tipo = tipo
        ativo.status = status
        ativo.fabricante = valor(row, "fabricante")
        ativo.modelo = valor(row, "modelo")
        ativo.numero_serie = valor(row, "numero_serie")
        ativo.processador = valor(row, "processador")
        ativo.memoria_ram = valor(row, "memoria_ram")
        ativo.armazenamento = valor(row, "armazenamento")
        ativo.sistema_operacional = valor(row, "sistema_operacional")
        ativo.observacoes = valor(row, "observacoes")
        ativo.filial_id = filial.id if filial else None
        ativo.local_id = local.id if local else None
        ativo.setor_id = setor.id if setor else None
        ativo.responsavel_id = responsavel.id if responsavel else None
        ativo.usuario_atual_id = usuario_atual.id if usuario_atual else None

        data_aquisicao = parse_data(valor(row, "data_aquisicao"))
        if data_aquisicao:
            ativo.data_aquisicao = data_aquisicao.date()
        data_entrada = parse_data(valor(row, "data_entrada"))
        if data_entrada:
            ativo.data_entrada = data_entrada.date()

        db.flush()
        stats["ativos_criados" if criando else "ativos_atualizados"] += 1


# ---------------------------------------------------------------------------
# Importação de Movimentações (histórico)
# ---------------------------------------------------------------------------

def importar_movimentacoes(db: Session, caminho_planilha: Path, config: dict, caches: dict, stats: dict, avisos: list):
    cfg = config.get("planilha_movimentacoes")
    if not cfg:
        avisos.append("Configuração 'planilha_movimentacoes' ausente no mapeamento - pulando.")
        return

    try:
        df = pd.read_excel(caminho_planilha, sheet_name=cfg["aba"])
    except ValueError:
        avisos.append(f"Aba '{cfg['aba']}' não encontrada na planilha - pulando movimentações.")
        return

    col = cfg["colunas"]

    def valor(row, chave_interna):
        nome_coluna = col.get(chave_interna)
        if not nome_coluna or nome_coluna not in row:
            return None
        return limpar(row[nome_coluna])

    # Ordena por data para preservar a ordem cronológica real no histórico
    df["_data_parseada"] = df.apply(lambda r: parse_data(valor(r, "data")), axis=1)
    df = df.sort_values("_data_parseada", na_position="last")

    for i, row in df.iterrows():
        linha_num = i + 2
        patrimonio = valor(row, "patrimonio")
        if not patrimonio:
            avisos.append(f"Movimentações linha {linha_num}: sem patrimônio - linha ignorada.")
            continue

        ativo = db.query(Ativo).filter(Ativo.patrimonio == patrimonio).first()
        if not ativo:
            avisos.append(f"Movimentações linha {linha_num}: patrimônio '{patrimonio}' não encontrado entre os ativos importados - linha ignorada.")
            continue

        responsavel_anterior = get_or_create_pessoa(db, caches["pessoas"], valor(row, "responsavel_anterior"), None)
        responsavel_novo = get_or_create_pessoa(db, caches["pessoas"], valor(row, "responsavel_novo"), None)
        usuario_anterior = get_or_create_pessoa(db, caches["pessoas"], valor(row, "usuario_anterior"), None)
        usuario_novo = get_or_create_pessoa(db, caches["pessoas"], valor(row, "usuario_novo"), None)
        local_anterior = get_or_create_local(db, caches["locais"], valor(row, "local_anterior"), None)
        local_novo = get_or_create_local(db, caches["locais"], valor(row, "local_novo"), None)
        setor_anterior = get_or_create_setor(db, caches["setores"], valor(row, "setor_anterior"))
        setor_novo = get_or_create_setor(db, caches["setores"], valor(row, "setor_novo"))
        filial_anterior = get_or_create_filial(db, caches["filiais"], valor(row, "filial_anterior"))
        filial_nova = get_or_create_filial(db, caches["filiais"], valor(row, "filial_nova"))

        tipo_bruto = valor(row, "tipo")
        tipo = None
        chave = normalizar(tipo_bruto) if tipo_bruto else ""
        if chave in MAPA_TIPO_MOVIMENTACAO:
            tipo = MAPA_TIPO_MOVIMENTACAO[chave]
        else:
            # Heurística: infere o tipo pelo par anterior/novo preenchido
            if responsavel_novo:
                tipo = TipoMovimentacao.troca_responsavel
            elif usuario_novo:
                tipo = TipoMovimentacao.troca_usuario_atual
            elif local_novo:
                tipo = TipoMovimentacao.troca_local
            elif setor_novo:
                tipo = TipoMovimentacao.troca_setor
            elif filial_nova:
                tipo = TipoMovimentacao.troca_filial
            else:
                tipo = TipoMovimentacao.atualizacao_inventario
            if tipo_bruto:
                avisos.append(f"Movimentações linha {linha_num}: tipo '{tipo_bruto}' não reconhecido, inferido como '{tipo.value}'.")

        data = parse_data(valor(row, "data"))

        ids_novos = dict(
            responsavel_anterior_id=responsavel_anterior.id if responsavel_anterior else None,
            responsavel_novo_id=responsavel_novo.id if responsavel_novo else None,
            usuario_anterior_id=usuario_anterior.id if usuario_anterior else None,
            usuario_novo_id=usuario_novo.id if usuario_novo else None,
            local_anterior_id=local_anterior.id if local_anterior else None,
            local_novo_id=local_novo.id if local_novo else None,
            setor_anterior_id=setor_anterior.id if setor_anterior else None,
            setor_novo_id=setor_novo.id if setor_novo else None,
            filial_anterior_id=filial_anterior.id if filial_anterior else None,
            filial_nova_id=filial_nova.id if filial_nova else None,
        )

        # Evita duplicar a mesma movimentação se o script for rodado mais de
        # uma vez sobre a mesma planilha (idempotência)
        ja_existe = False
        for candidata in db.query(Movimentacao).filter(
            Movimentacao.ativo_id == ativo.id, Movimentacao.tipo == tipo
        ):
            mesma_data = (
                (data is None and candidata.data is None)
                or (data is not None and candidata.data is not None and candidata.data.date() == data.date())
            )
            mesmos_ids = all(getattr(candidata, campo) == valor_id for campo, valor_id in ids_novos.items())
            if mesma_data and mesmos_ids:
                ja_existe = True
                break

        if ja_existe:
            stats["movimentacoes_ja_existiam"] += 1
            continue

        mov = Movimentacao(
            ativo_id=ativo.id,
            tipo=tipo,
            observacao=valor(row, "observacao") or "Importado da planilha",
            **ids_novos,
        )
        if data:
            mov.data = data  # sobrescreve o server_default (data real do histórico)

        db.add(mov)
        db.flush()
        stats["movimentacoes_criadas"] += 1


# ---------------------------------------------------------------------------
# Execução principal
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Importa a planilha atual de ativos para o sistema.")
    parser.add_argument("planilha", type=str, help="Caminho do arquivo .xlsx")
    parser.add_argument(
        "--mapeamento", type=str, default=str(Path(__file__).parent / "mapeamento_colunas.json"),
        help="Caminho do arquivo de mapeamento de colunas (padrão: mapeamento_colunas.json ao lado deste script)",
    )
    parser.add_argument(
        "--commit", action="store_true",
        help="Grava de fato no banco. Sem esta flag, roda em modo de simulação (dry-run).",
    )
    args = parser.parse_args()

    caminho_planilha = Path(args.planilha)
    if not caminho_planilha.exists():
        print(f"Arquivo não encontrado: {caminho_planilha}")
        sys.exit(1)

    with open(args.mapeamento, encoding="utf-8") as f:
        config = json.load(f)

    db = SessionLocal()
    caches = {"filiais": {}, "locais": {}, "setores": {}, "pessoas": {}}
    stats = {"ativos_criados": 0, "ativos_atualizados": 0, "movimentacoes_criadas": 0, "movimentacoes_ja_existiam": 0}
    avisos: list[str] = []

    try:
        importar_ativos(db, caminho_planilha, config, caches, stats, avisos)
        importar_movimentacoes(db, caminho_planilha, config, caches, stats, avisos)

        print("\n=== Resumo da importação ===")
        print(f"Ativos criados:          {stats['ativos_criados']}")
        print(f"Ativos atualizados:      {stats['ativos_atualizados']}")
        print(f"Movimentações criadas:   {stats['movimentacoes_criadas']}")
        print(f"Movimentações já existentes (ignoradas): {stats['movimentacoes_ja_existiam']}")
        print(f"Filiais/Locais/Setores/Pessoas criados nesta execução: "
              f"{len(caches['filiais'])}/{len(caches['locais'])}/{len(caches['setores'])}/{len(caches['pessoas'])} (inclui já existentes reaproveitados)")

        if avisos:
            print(f"\n=== Avisos ({len(avisos)}) ===")
            for a in avisos:
                print(f"- {a}")

        if args.commit:
            db.commit()
            print("\n✅ Alterações GRAVADAS no banco.")
        else:
            db.rollback()
            print("\n⚠️  Modo simulação (dry-run): nada foi gravado. Rode novamente com --commit para gravar de verdade.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
