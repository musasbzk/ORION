import type { Metadata } from "next";
import { VerifyEmailPanel } from "@/components/auth/verify-email-panel";

export const metadata: Metadata = { title: "Confirmar e-mail" };
export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;
  const email = typeof params.email === "string" ? params.email : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em]">
          Confirmação de e-mail
        </h1>
        <p className="text-[13px] leading-5 text-muted">
          A conta só é liberada depois que o endereço é confirmado.
        </p>
      </div>

      <VerifyEmailPanel token={token} email={email} />
    </div>
  );
}
