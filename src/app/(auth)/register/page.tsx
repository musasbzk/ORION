import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { redirectIfAuthenticated } from "@/modules/auth/page-guard";

export const metadata: Metadata = { title: "Criar conta" };
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  await redirectIfAuthenticated();

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em]">Criar conta</h1>
        <p className="text-[13px] leading-5 text-muted">
          Plano gratuito nesta fase: créditos iniciais, marca d’água e limite diário.
        </p>
      </div>

      <RegisterForm />
    </div>
  );
}
