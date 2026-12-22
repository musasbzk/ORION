import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  workflows,
  workflowExecutions,
  workflowNodeLogs,
  workflowTemplates,
  type Workflow,
  type NewWorkflow,
  type WorkflowExecution,
  type NewWorkflowExecution,
  type WorkflowNodeLog,
  type NewWorkflowNodeLog,
  type WorkflowTemplate,
  type NewWorkflowTemplate,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import { createAITask, estimateTaskCost } from "@/modules/ai/service";

/* ------------------------------------------------------------------ */
/* Tipos de node suportados e suas configurações                      */
/* ------------------------------------------------------------------ */

export type WorkflowNodeType =
  | "generate_image"
  | "generate_video"
  | "upscale_image"
  | "upscale_video"
  | "inpaint"
  | "lipsync"
  | "tts"
  | "motion_control"
  | "editor"
  | "condition"
  | "parallel"
  | "delay"
  | "webhook"
  | "set_variable";

export interface WorkflowNodeConfig {
  // Configuração específica do tipo de node
  [key: string]: unknown;
}

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  position: { x: number; y: number };
  config: WorkflowNodeConfig;
  inputHandles: string[];
  outputHandles: string[];
}

export interface WorkflowEdge {
  id: string;
  sourceNodeId: string;
  sourceHandle: string;
  targetNodeId: string;
  targetHandle: string;
}

export interface WorkflowDefinition {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/* ------------------------------------------------------------------ */
/* Validação do DAG                                                    */
/* ------------------------------------------------------------------ */

/**
 * Valida se o grafo é um DAG (sem ciclos) usando Kahn's algorithm.
 * Retorna erro se houver ciclo.
 */
export function validateDAG(nodes: WorkflowNode[], edges: WorkflowEdge[]): {
  valid: boolean;
  error?: string;
  topologicalOrder?: string[];
} {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  // Inicializa
  for (const node of nodes) {
    adj.set(node.id, []);
    inDegree.set(node.id, 0);
  }

  // Constrói grafo
  for (const edge of edges) {
    const source = nodeMap.get(edge.sourceNodeId);
    const target = nodeMap.get(edge.targetNodeId);
    if (!source || !target) {
      return { valid: false, error: `Edge referencia node inexistente: ${edge.sourceNodeId} -> ${edge.targetNodeId}` };
    }
    adj.get(edge.sourceNodeId)!.push(edge.targetNodeId);
    inDegree.set(edge.targetNodeId, (inDegree.get(edge.targetNodeId) ?? 0) + 1);
  }

  // Kahn's algorithm
  const queue: string[] = [];
  for (const [nodeId, degree] of inDegree) {
    if (degree === 0) queue.push(nodeId);
  }

  const topologicalOrder: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    topologicalOrder.push(current);
    for (const neighbor of adj.get(current) ?? []) {
      const newDegree = (inDegree.get(neighbor) ?? 0) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) queue.push(neighbor);
    }
  }

  if (topologicalOrder.length !== nodes.length) {
    return { valid: false, error: "O workflow contém ciclos. Remova as dependências circulares." };
  }

  return { valid: true, topologicalOrder };
}

/**
 * Valida a estrutura do workflow (nodes, edges, handles).
 */
export function validateWorkflowStructure(def: WorkflowDefinition): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const nodeIds = new Set(def.nodes.map((n) => n.id));
  const handleIds = new Map<string, { inputs: Set<string>; outputs: Set<string> }>();

  for (const node of def.nodes) {
    if (!node.id || !node.type) {
      errors.push("Node sem id ou type");
      continue;
    }
    const inputs = new Set(node.inputHandles);
    const outputs = new Set(node.outputHandles);
    handleIds.set(node.id, { inputs, outputs });
  }

  for (const edge of def.edges) {
    if (!nodeIds.has(edge.sourceNodeId)) {
      errors.push(`Edge ${edge.id}: sourceNodeId ${edge.sourceNodeId} não existe`);
    }
    if (!nodeIds.has(edge.targetNodeId)) {
      errors.push(`Edge ${edge.id}: targetNodeId ${edge.targetNodeId} não existe`);
    }
    const sourceOutputs = handleIds.get(edge.sourceNodeId)?.outputs;
    const targetInputs = handleIds.get(edge.targetNodeId)?.inputs;
    if (sourceOutputs && !sourceOutputs.has(edge.sourceHandle)) {
      errors.push(`Edge ${edge.id}: sourceHandle ${edge.sourceHandle} não existe no node ${edge.sourceNodeId}`);
    }
    if (targetInputs && !targetInputs.has(edge.targetHandle)) {
      errors.push(`Edge ${edge.id}: targetHandle ${edge.targetHandle} não existe no node ${edge.targetNodeId}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/* ------------------------------------------------------------------ */
/* Estimativa de custo                                                 */
/* ------------------------------------------------------------------ */

/**
 * Estima o custo de um workflow somando a estimativa de cada node.
 * Não debita créditos - apenas calcula.
 */
export async function estimateWorkflowCost(
  db: Database,
  definition: WorkflowDefinition,
  inputs: Record<string, unknown> = {},
): Promise<{ totalCredits: number; nodeEstimates: Record<string, number>; warnings: string[] }> {
  const warnings: string[] = [];
  const nodeEstimates: Record<string, number> = {};
  let totalCredits = 0;

  for (const node of definition.nodes) {
    try {
      const estimate = await estimateNodeCost(db, node, inputs);
      nodeEstimates[node.id] = estimate.credits;
      totalCredits += estimate.credits;
      if (estimate.warning) warnings.push(estimate.warning);
    } catch (error) {
      warnings.push(`Node ${node.id} (${node.type}): não foi possível estimar custo - ${error instanceof Error ? error.message : String(error)}`);
      nodeEstimates[node.id] = 0;
    }
  }

  return { totalCredits, nodeEstimates, warnings };
}

async function estimateNodeCost(
  db: Database,
  node: WorkflowNode,
  inputs: Record<string, unknown>,
): Promise<{ credits: number; warning?: string }> {
  const mapping = nodeTypeToProvider(node.type);
  if (!mapping) {
    return { credits: 0, warning: `Tipo de node ${node.type} não mapeado para provedor` };
  }

  const params = resolveNodeParams(node, inputs);
  const result = await estimateTaskCost(db, mapping.provider, mapping.model, mapping.operation, params);
  return { credits: result.estimatedCredits };
}

function nodeTypeToProvider(type: WorkflowNodeType): { provider: string; model: string; operation: string } | null {
  const map: Record<WorkflowNodeType, { provider: string; model: string; operation: string }> = {
    generate_image: { provider: "fal", model: "fal-ai/flux-pro", operation: "generate" },
    generate_video: { provider: "fal", model: "fal-ai/veo2", operation: "video_generate" },
    upscale_image: { provider: "fal", model: "fal-ai/upscaler", operation: "upscale" },
    upscale_video: { provider: "fal", model: "fal-ai/topaz/upscale/video", operation: "video_upscale" },
    inpaint: { provider: "fal", model: "fal-ai/flux-pro/v1/fill", operation: "edit" },
    lipsync: { provider: "fal", model: "fal-ai/sync-lipsync", operation: "video_generate" },
    tts: { provider: "fal", model: "fal-ai/playht/tts/v3", operation: "tts" },
    motion_control: { provider: "fal", model: "fal-ai/kling-video/v1.6/standard/motion-control", operation: "video_generate" },
    editor: { provider: "fal", model: "fal-ai/flux-pro/v1/fill", operation: "edit" },
    condition: { provider: "internal", model: "condition", operation: "evaluate" },
    parallel: { provider: "internal", model: "parallel", operation: "fork_join" },
    delay: { provider: "internal", model: "delay", operation: "wait" },
    webhook: { provider: "internal", model: "webhook", operation: "http" },
    set_variable: { provider: "internal", model: "variable", operation: "set" },
  };
  return map[type] ?? null;
}

function resolveNodeParams(node: WorkflowNode, inputs: Record<string, unknown>): Record<string, unknown> {
  const params = { ...node.config };
  const resolved: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") {
      resolved[key] = value.replace(/\{\{(\w+)\}\}/g, (_, varName) => {
        const val = inputs[varName];
        return val !== undefined ? String(val) : `{{${varName}}}`;
      });
    } else {
      resolved[key] = value;
    }
  }

  return resolved;
}

/* ------------------------------------------------------------------ */
/* CRUD de Workflows                                                   */
/* ------------------------------------------------------------------ */

export interface WorkflowContext {
  organizationId: string;
  userId: string;
  ip?: string | null;
}

export async function createWorkflow(
  db: Database,
  context: WorkflowContext,
  input: {
    name: string;
    description?: string | null;
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
    inputSchema?: Record<string, unknown>;
  },
): Promise<Workflow> {
  const structValidation = validateWorkflowStructure({ nodes: input.nodes, edges: input.edges });
  if (!structValidation.valid) {
    throw new AppError("VALIDATION_ERROR", structValidation.errors.join("; "));
  }

  const dagValidation = validateDAG(input.nodes, input.edges);
  if (!dagValidation.valid) {
    throw new AppError("VALIDATION_ERROR", dagValidation.error!);
  }

  const costEstimate = await estimateWorkflowCost(db, { nodes: input.nodes, edges: input.edges }, input.inputSchema ?? {});

  const workflow: NewWorkflow = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    name: input.name,
    description: input.description ?? null,
    nodes: input.nodes as any,
    edges: input.edges as any,
    inputSchema: input.inputSchema ?? {},
    estimatedCredits: costEstimate.totalCredits,
    version: 1,
    status: "draft",
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(workflows).values(workflow);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.workflowCreated,
    entityType: "workflow",
    entityId: workflow.id,
    metadata: { name: input.name, nodeCount: input.nodes.length, estimatedCredits: costEstimate.totalCredits },
    ip: context.ip ?? null,
  });

  logger.info("workflow.created", { workflowId: workflow.id, organizationId: context.organizationId });

  return workflow as Workflow;
}

export async function listWorkflows(
  db: Database,
  organizationId: string,
  options: { status?: Workflow["status"]; limit?: number; offset?: number } = {},
): Promise<{ workflows: Workflow[]; total: number }> {
  const { status, limit = 20, offset = 0 } = options;

  const conditions = [eq(workflows.organizationId, organizationId), isNull(workflows.deletedAt)];
  if (status) conditions.push(eq(workflows.status, status));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(workflows)
      .where(and(...conditions))
      .orderBy(desc(workflows.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(workflows)
      .where(and(...conditions)),
  ]);

  return { workflows: rows as Workflow[], total: totalResult[0]?.count ?? 0 };
}

export async function getWorkflow(
  db: Database,
  organizationId: string,
  workflowId: string,
): Promise<Workflow> {
  const rows = await db
    .select()
    .from(workflows)
    .where(and(eq(workflows.id, workflowId), eq(workflows.organizationId, organizationId), isNull(workflows.deletedAt)))
    .limit(1);

  const workflow = rows[0];
  if (!workflow) throw new AppError("NOT_FOUND", "Workflow não encontrado");
  return workflow as Workflow;
}

export async function updateWorkflow(
  db: Database,
  context: WorkflowContext,
  workflowId: string,
  input: {
    name?: string;
    description?: string | null;
    nodes?: WorkflowNode[];
    edges?: WorkflowEdge[];
    inputSchema?: Record<string, unknown>;
    status?: Workflow["status"];
  },
): Promise<Workflow> {
  const current = await getWorkflow(db, context.organizationId, workflowId);

  let estimatedCredits: number | undefined;
  if (input.nodes || input.edges) {
    const nodes = input.nodes ?? (current.nodes as unknown as WorkflowNode[]);
    const edges = input.edges ?? (current.edges as unknown as WorkflowEdge[]);

    const structValidation = validateWorkflowStructure({ nodes, edges });
    if (!structValidation.valid) {
      throw new AppError("VALIDATION_ERROR", structValidation.errors.join("; "));
    }

    const dagValidation = validateDAG(nodes, edges);
    if (!dagValidation.valid) {
      throw new AppError("VALIDATION_ERROR", dagValidation.error!);
    }

    const costEstimate = await estimateWorkflowCost(db, { nodes, edges }, current.inputSchema as Record<string, unknown>);
    estimatedCredits = costEstimate.totalCredits;
  }

  await db
    .update(workflows)
    .set({
      ...input,
      estimatedCredits,
      nodes: input.nodes as any,
      edges: input.edges as any,
      inputSchema: input.inputSchema as any,
      updatedAt: new Date(),
      version: sql`${workflows.version} + 1`,
    })
    .where(and(eq(workflows.id, workflowId), eq(workflows.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.workflowUpdated,
    entityType: "workflow",
    entityId: workflowId,
    metadata: { changes: Object.keys(input) },
    ip: context.ip ?? null,
  });

  return getWorkflow(db, context.organizationId, workflowId);
}

export async function deleteWorkflow(
  db: Database,
  context: WorkflowContext,
  workflowId: string,
): Promise<void> {
  await getWorkflow(db, context.organizationId, workflowId);

  await db
    .update(workflows)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(workflows.id, workflowId), eq(workflows.organizationId, context.organizationId)));

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.workflowDeleted,
    entityType: "workflow",
    entityId: workflowId,
    metadata: {},
    ip: context.ip ?? null,
  });
}

/* ------------------------------------------------------------------ */
/* Execução de Workflows                                               */
/* ------------------------------------------------------------------ */

export interface ExecuteWorkflowInput {
  workflowId: string;
  inputs: Record<string, unknown>;
}

export interface WorkflowExecutionResult {
  executionId: string;
  status: WorkflowExecution["status"];
  totalCreditsReserved: number;
}

export async function executeWorkflow(
  db: Database,
  context: WorkflowContext,
  input: ExecuteWorkflowInput,
): Promise<WorkflowExecutionResult> {
  const workflow = await getWorkflow(db, context.organizationId, input.workflowId);
  if (workflow.status !== "active") {
    throw new AppError("VALIDATION_ERROR", "Workflow deve estar com status 'active' para ser executado");
  }

  const nodes = workflow.nodes as unknown as WorkflowNode[];
  const edges = workflow.edges as unknown as WorkflowEdge[];
  const costEstimate = await estimateWorkflowCost(db, { nodes, edges }, input.inputs);

  const { getCreditBalance } = await import("@/modules/billing/credits");
  const balance = await getCreditBalance(db, context.organizationId);
  if (balance.balance < costEstimate.totalCredits) {
    throw new AppError("INSUFFICIENT_CREDITS", `Créditos insuficientes. Saldo: ${balance.balance}, Necessário: ${costEstimate.totalCredits}`);
  }

  const execution: NewWorkflowExecution = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    workflowId: workflow.id,
    workflowVersion: workflow.version,
    nodesSnapshot: workflow.nodes as any,
    edgesSnapshot: workflow.edges as any,
    inputs: input.inputs,
    nodeStates: {},
    status: "pending",
    totalCreditsReserved: costEstimate.totalCredits,
    totalCreditsUsed: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await db.insert(workflowExecutions).values(execution);

  const idempotencyKey = `workflow_execution:${execution.id}`;
  const debitResult = await (await import("@/modules/billing/credits")).debitCredits(db, {
    organizationId: context.organizationId,
    type: "purchase",
    amount: costEstimate.totalCredits,
    description: `Reserva: Execução workflow ${workflow.name}`,
    referenceId: execution.id,
    referenceType: "workflow_execution",
    idempotencyKey,
    actorUserId: context.userId,
    ip: context.ip ?? null,
    metadata: { workflowId: workflow.id, workflowName: workflow.name },
  });

  if (!debitResult.success) {
    await db.delete(workflowExecutions).where(eq(workflowExecutions.id, execution.id));
    throw new AppError("INSUFFICIENT_CREDITS", debitResult.error ?? "Falha ao reservar créditos");
  }

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.workflowExecuted,
    entityType: "workflow_execution",
    entityId: execution.id,
    metadata: { workflowId: workflow.id, workflowName: workflow.name, inputs: input.inputs, estimatedCredits: costEstimate.totalCredits },
    ip: context.ip ?? null,
  });

  await db
    .update(workflowExecutions)
    .set({ status: "running", startedAt: new Date(), updatedAt: new Date() })
    .where(eq(workflowExecutions.id, execution.id));

  return {
    executionId: execution.id,
    status: "running",
    totalCreditsReserved: costEstimate.totalCredits,
  };
}

export async function getWorkflowExecution(
  db: Database,
  organizationId: string,
  executionId: string,
): Promise<WorkflowExecution | null> {
  const rows = await db
    .select()
    .from(workflowExecutions)
    .where(and(eq(workflowExecutions.id, executionId), eq(workflowExecutions.organizationId, organizationId)))
    .limit(1);

  return (rows[0] as WorkflowExecution) ?? null;
}

export async function listWorkflowExecutions(
  db: Database,
  organizationId: string,
  options: { workflowId?: string; status?: WorkflowExecution["status"]; limit?: number; offset?: number } = {},
): Promise<{ executions: WorkflowExecution[]; total: number }> {
  const { workflowId, status, limit = 20, offset = 0 } = options;

  const conditions = [eq(workflowExecutions.organizationId, organizationId)];
  if (workflowId) conditions.push(eq(workflowExecutions.workflowId, workflowId));
  if (status) conditions.push(eq(workflowExecutions.status, status));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(workflowExecutions)
      .where(and(...conditions))
      .orderBy(desc(workflowExecutions.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(workflowExecutions)
      .where(and(...conditions)),
  ]);

  return { executions: rows as WorkflowExecution[], total: totalResult[0]?.count ?? 0 };
}

/* ------------------------------------------------------------------ */
/* Logs de Nodes                                                       */
/* ------------------------------------------------------------------ */

export async function addWorkflowNodeLog(
  db: Database,
  organizationId: string,
  executionId: string,
  nodeId: string,
  nodeType: string,
  level: "info" | "warn" | "error" | "debug",
  message: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await db.insert(workflowNodeLogs).values({
    id: newId(),
    organizationId,
    executionId,
    nodeId,
    nodeType,
    level,
    message,
    metadata,
    createdAt: new Date(),
  } as NewWorkflowNodeLog);
}

export async function getWorkflowNodeLogs(
  db: Database,
  organizationId: string,
  executionId: string,
  options: { nodeId?: string; limit?: number; offset?: number } = {},
): Promise<WorkflowNodeLog[]> {
  const { nodeId, limit = 100, offset = 0 } = options;

  const conditions = [eq(workflowNodeLogs.organizationId, organizationId), eq(workflowNodeLogs.executionId, executionId)];
  if (nodeId) conditions.push(eq(workflowNodeLogs.nodeId, nodeId));

  return db
    .select()
    .from(workflowNodeLogs)
    .where(and(...conditions))
    .orderBy(desc(workflowNodeLogs.createdAt))
    .limit(limit)
    .offset(offset);
}

/* ------------------------------------------------------------------ */
/* Templates de Workflow                                               */
/* ------------------------------------------------------------------ */

export async function createWorkflowTemplate(
  db: Database,
  context: WorkflowContext,
  input: {
    name: string;
    description?: string | null;
    category?: string | null;
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
    inputSchema: Record<string, unknown>;
    isPublic?: boolean;
  },
): Promise<WorkflowTemplate> {
  const structValidation = validateWorkflowStructure({ nodes: input.nodes, edges: input.edges });
  if (!structValidation.valid) {
    throw new AppError("VALIDATION_ERROR", structValidation.errors.join("; "));
  }

  const dagValidation = validateDAG(input.nodes, input.edges);
  if (!dagValidation.valid) {
    throw new AppError("VALIDATION_ERROR", dagValidation.error!);
  }

  const costEstimate = await estimateWorkflowCost(db, { nodes: input.nodes, edges: input.edges }, input.inputSchema);

  const template: NewWorkflowTemplate = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    name: input.name,
    description: input.description ?? null,
    category: input.category ?? null,
    nodes: input.nodes as any,
    edges: input.edges as any,
    inputSchema: input.inputSchema,
    estimatedCredits: costEstimate.totalCredits,
    isPublic: input.isPublic ?? false,
    usageCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(workflowTemplates).values(template);

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.workflowTemplateCreated,
    entityType: "workflow_template",
    entityId: template.id,
    metadata: { name: input.name, category: input.category },
    ip: context.ip ?? null,
  });

  return template as WorkflowTemplate;
}

export async function listWorkflowTemplates(
  db: Database,
  organizationId: string,
  options: { category?: string; isPublic?: boolean; limit?: number; offset?: number } = {},
): Promise<{ templates: WorkflowTemplate[]; total: number }> {
  const { category, isPublic, limit = 20, offset = 0 } = options;

  const conditions = [eq(workflowTemplates.organizationId, organizationId), isNull(workflowTemplates.deletedAt)];
  if (category) conditions.push(eq(workflowTemplates.category, category));
  if (isPublic !== undefined) conditions.push(eq(workflowTemplates.isPublic, isPublic));

  const [rows, totalResult] = await Promise.all([
    db
      .select()
      .from(workflowTemplates)
      .where(and(...conditions))
      .orderBy(desc(workflowTemplates.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(workflowTemplates)
      .where(and(...conditions)),
  ]);

  return { templates: rows as WorkflowTemplate[], total: totalResult[0]?.count ?? 0 };
}

export async function getWorkflowTemplate(
  db: Database,
  organizationId: string,
  templateId: string,
): Promise<WorkflowTemplate | null> {
  const rows = await db
    .select()
    .from(workflowTemplates)
    .where(and(eq(workflowTemplates.id, templateId), eq(workflowTemplates.organizationId, organizationId), isNull(workflowTemplates.deletedAt)))
    .limit(1);

  return (rows[0] as WorkflowTemplate) ?? null;
}