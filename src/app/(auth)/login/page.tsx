import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { redirectIfAuthenticated } from "@/modules/auth/page-guard";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  await redirectIfAuthenticated();
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em]">Entrar</h1>
        <p className="text-[13px] leading-5 text-muted">
          Acesse o workspace da sua organização.
        </p>
      </div>

      <LoginForm nextEmail={email} />

      <p className="text-center text-[12px] leading-4 text-muted">
        Ao entrar, você concorda com o tratamento de dados descrito na{" "}
        <Link href="/privacidade" className="underline underline-offset-2 hover:text-ink">
          política de privacidade
        </Link>
        .
      </p>
    </div>
  );
}
