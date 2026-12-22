import { getDb } from "@/db/client";
import { withContext } from "@/db/context";
import { ImageEditor } from "@/components/editor/image-editor";
import type { UploadedAsset } from "@/components/tools/upload-field";
import { getAsset } from "@/modules/ai/service";
import { requirePageSession } from "@/modules/auth/page-guard";
import { requirePermission } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export const metadata = { title: "Editor de imagem" };
export const dynamic = "force-dynamic";

async function loadInitialAsset(
  organizationId: string,
  assetId: string | undefined,
): Promise<UploadedAsset | null> {
  if (!assetId) return null;
  try {
    const db = await getDb();
    const asset = await withContext(db, { organizationId }, (tx) =>
      getAsset(tx, organizationId, assetId),
    );
    if (asset.kind !== "image") return null;
    return {
      id: asset.id,
      url: asset.url,
      kind: asset.kind,
      mimeType: asset.mimeType,
      width: asset.width,
      height: asset.height,
      durationSeconds: asset.durationSeconds,
      fileSizeBytes: asset.fileSizeBytes,
    };
  } catch {
    // Asset inexistente/de outra organização: o editor abre vazio.
    return null;
  }
}

export default async function EditorPage({
  searchParams,
}: {
  searchParams: Promise<{ asset?: string }>;
}) {
  const session = await requirePageSession();
  requirePermission(session, PERMISSIONS.assetCreate);

  const { asset } = await searchParams;
  const initialAsset = await loadInitialAsset(session.organization.id, asset);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Ferramentas</p>
        <h1 className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em]">Editor de imagem</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Operações encadeadas com histórico e comparação antes/depois. Cada versão salva vira um
          ativo real da organização.
        </p>
      </header>

      <ImageEditor initialAsset={initialAsset} />
    </div>
  );
}
