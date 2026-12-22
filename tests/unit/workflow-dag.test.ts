import { describe, expect, it } from "vitest";
import {
  validateDAG,
  validateWorkflowStructure,
  type WorkflowNode,
  type WorkflowEdge,
} from "@/modules/workflow/service";

const makeNode = (overrides: Partial<WorkflowNode> = {}): WorkflowNode => ({
  id: "node-1",
  type: "generate_image",
  position: { x: 0, y: 0 },
  config: {},
  inputHandles: ["input"],
  outputHandles: ["output"],
  ...overrides,
});

const makeEdge = (overrides: Partial<WorkflowEdge> = {}): WorkflowEdge => ({
  id: "edge-1",
  sourceNodeId: "node-1",
  sourceHandle: "output",
  targetNodeId: "node-2",
  targetHandle: "input",
  ...overrides,
});

describe("validação de DAG do Workflow Builder", () => {
  it("aceita um DAG válido linear", () => {
    const nodes = [
      makeNode({ id: "a" }),
      makeNode({ id: "b" }),
      makeNode({ id: "c" }),
    ];
    const edges = [
      makeEdge({ id: "e1", sourceNodeId: "a", targetNodeId: "b" }),
      makeEdge({ id: "e2", sourceNodeId: "b", targetNodeId: "c" }),
    ];

    const result = validateDAG(nodes, edges);
    expect(result.valid).toBe(true);
    expect(result.topologicalOrder).toEqual(["a", "b", "c"]);
  });

  it("aceita um DAG com fork/join (paralelo)", () => {
    const nodes = [
      makeNode({ id: "start" }),
      makeNode({ id: "parallel1" }),
      makeNode({ id: "parallel2" }),
      makeNode({ id: "end" }),
    ];
    const edges = [
      makeEdge({ id: "e1", sourceNodeId: "start", targetNodeId: "parallel1" }),
      makeEdge({ id: "e2", sourceNodeId: "start", targetNodeId: "parallel2" }),
      makeEdge({ id: "e3", sourceNodeId: "parallel1", targetNodeId: "end" }),
      makeEdge({ id: "e4", sourceNodeId: "parallel2", targetNodeId: "end" }),
    ];

    const result = validateDAG(nodes, edges);
    expect(result.valid).toBe(true);
    expect(result.topologicalOrder).toBeDefined();
    if (result.topologicalOrder) {
      expect(result.topologicalOrder).toContain("start");
      expect(result.topologicalOrder).toContain("end");
      expect(result.topologicalOrder.indexOf("start")).toBeLessThan(result.topologicalOrder.indexOf("end"));
    }
  });

  it("rejeita ciclos simples (A -> B -> A)", () => {
    const nodes = [makeNode({ id: "a" }), makeNode({ id: "b" })];
    const edges = [
      makeEdge({ id: "e1", sourceNodeId: "a", targetNodeId: "b" }),
      makeEdge({ id: "e2", sourceNodeId: "b", targetNodeId: "a" }),
    ];

    const result = validateDAG(nodes, edges);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("ciclos");
  });

  it("rejeita ciclos complexos (A -> B -> C -> A)", () => {
    const nodes = [makeNode({ id: "a" }), makeNode({ id: "b" }), makeNode({ id: "c" })];
    const edges = [
      makeEdge({ id: "e1", sourceNodeId: "a", targetNodeId: "b" }),
      makeEdge({ id: "e2", sourceNodeId: "b", targetNodeId: "c" }),
      makeEdge({ id: "e3", sourceNodeId: "c", targetNodeId: "a" }),
    ];

    const result = validateDAG(nodes, edges);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("ciclos");
  });

  it("rejeita edge para node inexistente", () => {
    const nodes = [makeNode({ id: "a" })];
    const edges = [makeEdge({ id: "e1", sourceNodeId: "a", targetNodeId: "ghost" })];

    const result = validateDAG(nodes, edges);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("inexistente");
  });

  it("valida estrutura: node sem id é rejeitado", () => {
    const nodes = [{ ...makeNode({ id: "" }) }];
    const edges: WorkflowEdge[] = [];

    const result = validateWorkflowStructure({ nodes, edges });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Node sem id ou type");
  });

  it("valida estrutura: edge com handle inexistente é rejeitado", () => {
    const nodes = [
      makeNode({ id: "a", outputHandles: ["out"] }),
      makeNode({ id: "b", inputHandles: ["in"] }),
    ];
    const edges = [makeEdge({ id: "e1", sourceNodeId: "a", sourceHandle: "nonexistent", targetNodeId: "b", targetHandle: "in" })];

    const result = validateWorkflowStructure({ nodes, edges });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("sourceHandle");
  });

  it("valida estrutura: edge para node inexistente é rejeitado", () => {
    const nodes = [makeNode({ id: "a" })];
    const edges = [makeEdge({ id: "e1", sourceNodeId: "a", targetNodeId: "ghost" })];

    const result = validateWorkflowStructure({ nodes, edges });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("targetNodeId");
  });

  it("aceita estrutura válida com handles corretos", () => {
    const nodes = [
      makeNode({ id: "a", outputHandles: ["out"] }),
      makeNode({ id: "b", inputHandles: ["in"] }),
    ];
    const edges = [makeEdge({ id: "e1", sourceNodeId: "a", sourceHandle: "out", targetNodeId: "b", targetHandle: "in" })];

    const result = validateWorkflowStructure({ nodes, edges });
    expect(result.valid).toBe(true);
  });
});