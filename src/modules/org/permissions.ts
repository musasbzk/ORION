/** Catálogo único de permissões. Fonte de verdade para RBAC (ver docs/SEGURANCA.md). */

export const PERMISSIONS = {
  orgRead: "org:read",
  orgUpdate: "org:update",
  orgDelete: "org:delete",
  memberRead: "member:read",
  memberInvite: "member:invite",
  memberRemove: "member:remove",
  memberRole: "member:role",
  billingRead: "billing:read",
  billingManage: "billing:manage",
  creditRead: "credit:read",
  creditGrant: "credit:grant",
  projectCreate: "project:create",
  projectRead: "project:read",
  projectUpdate: "project:update",
  projectDelete: "project:delete",
  assetCreate: "asset:create",
  assetRead: "asset:read",
  assetUpdate: "asset:update",
  assetDelete: "asset:delete",
  characterCreate: "character:create",
  characterRead: "character:read",
  characterUpdate: "character:update",
  characterDelete: "character:delete",
  templateCreate: "template:create",
  templateRead: "template:read",
  templateUpdate: "template:update",
  templateDelete: "template:delete",
  workflowCreate: "workflow:create",
  workflowRead: "workflow:read",
  workflowUpdate: "workflow:update",
  workflowDelete: "workflow:delete",
  workflowExecute: "workflow:execute",
  taskCreate: "task:create",
  taskRead: "task:read",
  taskCancel: "task:cancel",
  productCreate: "product:create",
  productRead: "product:read",
  productUpdate: "product:update",
  productDelete: "product:delete",
  campaignCreate: "campaign:create",
  campaignRead: "campaign:read",
  campaignUpdate: "campaign:update",
  campaignDelete: "campaign:delete",
  adTemplateCreate: "ad_template:create",
  adTemplateRead: "ad_template:read",
  adTemplateUpdate: "ad_template:update",
  adTemplateDelete: "ad_template:delete",
  minedProductCreate: "mined_product:create",
  minedProductRead: "mined_product:read",
  minedProductUpdate: "mined_product:update",
  minedProductDelete: "mined_product:delete",
  commercialAssetCreate: "commercial_asset:create",
  commercialAssetRead: "commercial_asset:read",
  commercialAssetUpdate: "commercial_asset:update",
  adminAccess: "admin:access",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionKey[] = Object.values(PERMISSIONS);

export const PERMISSION_DESCRIPTIONS: Record<PermissionKey, string> = {
  "org:read": "Ver dados da organização",
  "org:update": "Editar dados da organização",
  "org:delete": "Excluir a organização",
  "member:read": "Ver membros",
  "member:invite": "Convidar membros",
  "member:remove": "Remover membros",
  "member:role": "Alterar papéis de membros",
  "billing:read": "Ver assinatura e faturas",
  "billing:manage": "Gerenciar assinatura e pagamentos",
  "credit:read": "Ver saldo e extrato de créditos",
  "credit:grant": "Conceder ou remover créditos",
  "project:create": "Criar projetos",
  "project:read": "Ver projetos",
  "project:update": "Editar projetos",
  "project:delete": "Excluir projetos",
  "asset:create": "Enviar e gerar arquivos",
  "asset:read": "Ver e baixar arquivos",
  "asset:update": "Editar metadados de arquivos",
  "asset:delete": "Excluir arquivos",
  "character:create": "Criar personagens",
  "character:read": "Ver personagens",
  "character:update": "Editar personagens",
  "character:delete": "Excluir personagens",
  "template:create": "Criar templates do Studio",
  "template:read": "Ver templates do Studio",
  "template:update": "Editar templates do Studio",
  "template:delete": "Excluir templates do Studio",
  "workflow:create": "Criar workflows",
  "workflow:read": "Ver workflows",
  "workflow:update": "Editar workflows",
  "workflow:delete": "Excluir workflows",
  "workflow:execute": "Executar workflows",
  "task:create": "Iniciar gerações",
  "task:read": "Ver tarefas",
  "task:cancel": "Cancelar tarefas",
  "product:create": "Criar produtos",
  "product:read": "Ver produtos",
  "product:update": "Editar produtos",
  "product:delete": "Excluir produtos",
  "campaign:create": "Criar campanhas",
  "campaign:read": "Ver campanhas",
  "campaign:update": "Editar campanhas",
  "campaign:delete": "Excluir campanhas",
  "ad_template:create": "Criar templates de anúncio",
  "ad_template:read": "Ver templates de anúncio",
  "ad_template:update": "Editar templates de anúncio",
  "ad_template:delete": "Excluir templates de anúncio",
  "mined_product:create": "Criar produtos minerados",
  "mined_product:read": "Ver produtos minerados",
  "mined_product:update": "Editar produtos minerados",
  "mined_product:delete": "Excluir produtos minerados",
  "commercial_asset:create": "Criar assets comerciais",
  "commercial_asset:read": "Ver assets comerciais",
  "commercial_asset:update": "Editar assets comerciais",
  "admin:access": "Acessar o painel administrativo",
};

export const ROLE_KEYS = ["owner", "admin", "member", "viewer"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

const READ_ONLY: PermissionKey[] = [
  PERMISSIONS.orgRead,
  PERMISSIONS.memberRead,
  PERMISSIONS.projectRead,
  PERMISSIONS.assetRead,
  PERMISSIONS.characterRead,
  PERMISSIONS.templateRead,
  PERMISSIONS.workflowRead,
  PERMISSIONS.creditRead,
  PERMISSIONS.taskRead,
  PERMISSIONS.productRead,
  PERMISSIONS.campaignRead,
  PERMISSIONS.adTemplateRead,
  PERMISSIONS.minedProductRead,
  PERMISSIONS.commercialAssetRead,
];

const MEMBER: PermissionKey[] = [
  ...READ_ONLY,
  PERMISSIONS.projectCreate,
  PERMISSIONS.projectUpdate,
  PERMISSIONS.assetCreate,
  PERMISSIONS.assetUpdate,
  PERMISSIONS.characterCreate,
  PERMISSIONS.characterUpdate,
  PERMISSIONS.templateCreate,
  PERMISSIONS.templateUpdate,
  PERMISSIONS.workflowCreate,
  PERMISSIONS.workflowUpdate,
  PERMISSIONS.workflowExecute,
  PERMISSIONS.taskCreate,
  PERMISSIONS.taskCancel,
  PERMISSIONS.productCreate,
  PERMISSIONS.productUpdate,
  PERMISSIONS.campaignCreate,
  PERMISSIONS.campaignUpdate,
  PERMISSIONS.adTemplateCreate,
  PERMISSIONS.adTemplateUpdate,
  PERMISSIONS.minedProductCreate,
  PERMISSIONS.minedProductUpdate,
  PERMISSIONS.commercialAssetCreate,
  PERMISSIONS.commercialAssetUpdate,
];

const ADMIN: PermissionKey[] = [
  ...MEMBER,
  PERMISSIONS.orgUpdate,
  PERMISSIONS.memberInvite,
  PERMISSIONS.memberRemove,
  PERMISSIONS.billingRead,
  PERMISSIONS.billingManage,
  PERMISSIONS.creditGrant,
  PERMISSIONS.projectDelete,
  PERMISSIONS.assetDelete,
  PERMISSIONS.characterDelete,
  PERMISSIONS.templateDelete,
  PERMISSIONS.workflowDelete,
  PERMISSIONS.productDelete,
  PERMISSIONS.campaignDelete,
  PERMISSIONS.adTemplateDelete,
  PERMISSIONS.minedProductDelete,
];

export const ROLE_DEFINITIONS: Record<
  RoleKey,
  { name: string; permissions: PermissionKey[] }
> = {
  owner: { name: "Proprietário", permissions: ALL_PERMISSIONS },
  admin: { name: "Administrador", permissions: ADMIN },
  member: { name: "Membro", permissions: MEMBER },
  viewer: { name: "Visualizador", permissions: READ_ONLY },
};

export function permissionsForRole(roleKey: string): PermissionKey[] {
  if (!isRoleKey(roleKey)) return [];
  return ROLE_DEFINITIONS[roleKey].permissions;
}

export function isRoleKey(value: string): value is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(value);
}

export function can(roleKey: string, permission: PermissionKey): boolean {
  return permissionsForRole(roleKey).includes(permission);
}

/** Papel mínimo necessário para cada permissão (usado em telas de administração). */
export function highestRoleFor(permission: PermissionKey): RoleKey | null {
  for (const role of ["owner", "admin", "member", "viewer"] as RoleKey[]) {
    if (can(role, permission)) return role;
  }
  return null;
}
