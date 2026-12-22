import Link from "next/link";
import {
  Building2,
  CreditCard,
  Fingerprint,
  Gauge,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

const foundations = [
  {
    icon: Building2,
    title: "Organizações desde o primeiro dia",
    text: "Cada conta nasce com um workspace próprio. Dados de organizações diferentes nunca se cruzam: o isolamento é aplicado no servidor, nunca no navegador.",
  },
  {
    icon: KeyRound,
    title: "Acesso com sessão de verdade",
    text: "Cadastro, confirmação de e-mail, login, recuperação e troca de senha. Sessões podem ser encerradas individualmente ou em massa.",
  },
  {
    icon: Fingerprint,
    title: "Papéis e permissões no servidor",
    text: "Owner, admin, membro e leitor com 31 permissões explícitas. Toda rota protegida verifica o papel antes de executar qualquer ação.",
  },
  {
    icon: Gauge,
    title: "Créditos por geração",
    text: "O custo é estimado antes de gerar. As tarefas reservam créditos e registram o consumo no histórico.",
  },
  {
    icon: ShieldCheck,
    title: "Trilha de auditoria",
    text: "Entradas, saídas, confirmações e redefinições registradas com ator, organização, IP e horário.",
  },
  {
    icon: Layers,
    title: "Portável por decisão",
    text: "Next.js, TypeScript e Postgres. Em desenvolvimento roda sem Docker; em produção, com Postgres gerenciado e o mesmo schema.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-5">
          <Brand />
          <nav className="flex items-center gap-2">
            <ThemeToggle className="mr-1 hidden sm:inline-flex" />
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-[10px] px-3 text-[13px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              Entrar
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center rounded-[10px] bg-accent px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#1a1917]"
            >
              Criar conta
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto w-full max-w-6xl px-5 pt-16 pb-14 sm:pt-24">
          <div className="max-w-2xl">
            <Badge tone="accent">
              <Sparkles size={12} aria-hidden />
              Plataforma de criação com IA
            </Badge>

            <h1 className="mt-5 text-[34px] leading-[42px] font-semibold tracking-[-0.03em] sm:text-[44px] sm:leading-[52px]">
              Crie imagens, vídeos e campanhas em um só estúdio.
            </h1>

            <p className="mt-5 max-w-xl text-[15px] leading-6 text-muted">
              Organize projetos, personagens e fluxos de produção. Veja o custo em créditos
              antes de cada geração. A criação com IA depende da configuração de provedores.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex h-11 items-center rounded-[10px] bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#1a1917]"
              >
                Criar conta gratuita
              </Link>
              <Link
                href="/login"
                className="inline-flex h-11 items-center rounded-[10px] border border-line bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
              >
                Já tenho conta
              </Link>
            </div>

            <p className="mt-4 text-[12px] leading-4 text-muted">
              Comece com uma conta gratuita. Algumas ferramentas dependem de provedores ativos.
            </p>
          </div>
        </section>

        <section className="border-y border-line bg-surface-2/50">
          <div className="mx-auto w-full max-w-6xl px-5 py-14">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">
                  O que já funciona hoje
                </h2>
                <p className="mt-1 text-[13px] leading-5 text-muted">
                  Recursos disponíveis na aplicação, sujeitos à configuração das integrações.
                </p>
              </div>
              <Badge tone="success">Plataforma em evolução</Badge>
            </div>

            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {foundations.map((item) => (
                <li
                  key={item.title}
                  className="rounded-[14px] border border-line bg-surface p-5 shadow-[var(--shadow-1)]"
                >
                  <span className="grid size-9 place-items-center rounded-[10px] bg-accent-soft text-accent-hover dark:text-accent">
                    <item.icon size={18} aria-hidden />
                  </span>
                  <h3 className="mt-4 text-[15px] font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-5 text-muted">{item.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-14">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-[16px] border border-line bg-surface p-6 shadow-[var(--shadow-1)]">
              <h2 className="text-[19px] leading-6 font-semibold">Uma base para trabalhar em equipe</h2>
              <p className="mt-2 text-[13px] leading-5 text-muted">
                Cada organização tem seu próprio espaço, papéis de acesso e histórico de uso.
                A plataforma reúne o Studio, personagens, editor, workflows e recursos comerciais.
              </p>
              <ul className="mt-4 space-y-2 text-[13px] leading-5">
                {[
                  "Senhas com scrypt e parâmetros documentados (ADR), nunca em texto puro.",
                  "Sessão em cookie httpOnly + SameSite Lax, revogável no servidor.",
                  "Respostas de erro padronizadas, sem vazar existência de conta.",
                  "Migrations versionadas, incluindo políticas de RLS como defesa extra.",
                ].map((line) => (
                  <li key={line} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                    <span className="text-muted">{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[16px] border border-line bg-surface p-6 shadow-[var(--shadow-1)]">
              <div className="flex items-center gap-2 text-muted">
                <CreditCard size={16} aria-hidden />
                <span className="text-[12px] font-medium tracking-wide uppercase">Recursos da plataforma</span>
              </div>

              <dl className="mt-4 space-y-3 text-[13px] leading-5">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted">Autenticação e contas</dt>
                  <dd className="text-right font-medium text-success">Completo</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted">Organizações e papéis</dt>
                  <dd className="text-right font-medium text-success">Completo</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted">Geração de imagem/vídeo</dt>
                  <dd className="text-right font-medium text-success">Requer provedor de IA</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-muted">Assinatura e pagamento</dt>
                  <dd className="text-right font-medium text-muted">Requer gateway configurado</dd>
                </div>
              </dl>

              <p className="mt-5 rounded-[10px] border border-line bg-surface-2 px-3 py-2.5 text-[12px] leading-4 text-muted">
                Para operar com usuários externos, configure banco, e-mail, armazenamento,
                provedores de IA e pagamentos no ambiente de produção.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-6 sm:flex-row sm:items-center sm:justify-between">
          <Brand />
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-muted">
            <Link href="/privacidade" className="hover:text-ink">
              Privacidade
            </Link>
            <Link href="/login" className="hover:text-ink">
              Entrar
            </Link>
            <span>© {new Date().getFullYear()} — codinome interno ORION</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
