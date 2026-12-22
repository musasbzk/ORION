import { requirePageSession } from "@/modules/auth/page-guard";
import Link from "next/link";

export const metadata = { title: "Página não encontrada" };
export const dynamic = "force-dynamic";

export default async function NotFound() {
  await requirePageSession();
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4 text-center px-4">
      <h1 className="text-[56px] font-bold tracking-tight text-muted">404</h1>
      <p className="text-[19px] leading-7 text-ink max-w-md">
        A página que você procura não existe ou foi movida.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-[10px] bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover transition-colors">
          Voltar ao Painel
        </Link>
        <Link href="/" className="inline-flex items-center gap-2 rounded-[10px] border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-2 transition-colors">
          Ir para o Início
        </Link>
      </div>
    </div>
  );
}
