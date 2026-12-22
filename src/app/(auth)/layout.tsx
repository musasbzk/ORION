import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Brand />
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-5 pb-16">
        {children}
      </main>

      <footer className="mx-auto w-full max-w-5xl px-5 pb-6">
        <p className="text-[12px] leading-4 text-muted">
          Ambiente de desenvolvimento — gerações podem consumir saldo do provedor de IA.
        </p>
      </footer>
    </div>
  );
}
