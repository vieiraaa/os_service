"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import useSWR from "swr";
import { api, clearToken, getToken } from "@/lib/api";
import { UsuarioSistema } from "@/lib/types";

const fetcher = (url: string) => api.get<UsuarioSistema>(url);

const NAV = [
  { href: "/", label: "Dashboard", icon: "▤" },
  { href: "/ativos", label: "Ativos", icon: "▣" },
  { href: "/ordens-servico", label: "Ordens de Serviço", icon: "◈" },
  { href: "/pessoas", label: "Pessoas", icon: "◔" },
  { href: "/configuracoes", label: "Configurações", icon: "⚙" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: usuario } = useSWR(getToken() ? "/auth/me" : null, fetcher);

  const nav = usuario?.perfil === "administrador"
    ? [...NAV, { href: "/banco-de-dados", label: "Banco de Dados", icon: "▥" }]
    : NAV;

  return (
    <aside className="sticky top-0 flex h-screen w-60 flex-none flex-col justify-between bg-ink text-white/80">
      <div>
        <div className="flex items-center gap-2 px-5 py-6">
          <div className="asset-tag border-white/20 bg-white/10 text-tag-light !text-black">
            O.S. - Service
          </div>
        </div>
        <p className="px-5 pb-4 font-display text-sm font-semibold tracking-wide text-white">
          Gestão de Ativos
        </p>
        <nav className="mt-2 flex flex-col gap-0.5 px-3">
          {nav.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                  active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="text-tag-light/80">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="border-t border-white/10 p-3">
        <button
          onClick={() => {
            clearToken();
            router.push("/login");
          }}
          className="w-full rounded-md px-3 py-2 text-left text-sm text-white/60 hover:bg-white/5 hover:text-white"
        >
          Sair
        </button>
      </div>
    </aside>
  );
}
