import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { redirectIfAuthenticated } from "@/modules/auth/page-guard";

export const metadata: Metadata = { title: "Definir nova senha" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  await redirectIfAuthenticated();
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em]">
          Definir nova senha
        </h1>
        <p className="text-[13px] leading-5 text-muted">
          O link é de uso único e expira em 60 minutos.
        </p>
      </div>

      <ResetPasswordForm token={token} />
    </div>
  );
}
