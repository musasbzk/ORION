/**
 * Monitoramento e observabilidade (métricas, logs estruturados, alertas).
 * Preparado para integração com Prometheus, Grafana, DataDog, etc.
 */

import { logger } from "@/lib/logger";

/* ------------------------------------------------------------------ */
/* Métricas                                                           */
/* ------------------------------------------------------------------ */

export type MetricType = "counter" | "gauge" | "histogram" | "summary";

export interface Metric {
  name: string;
  type: MetricType;
  value: number;
  labels: Record<string, string>;
  timestamp: number;
}

const metricsBuffer: Metric[] = [];
const MAX_BUFFER_SIZE = 10_000;

let metricsInterval: ReturnType<typeof setInterval> | null = null;
const FLUSH_INTERVAL_MS = 30_000; // 30 segundos

/**
 * Incrementa um contador.
 */
export function metricsIncrement(name: string, value = 1, labels: Record<string, string> = {}): void {
  recordMetric({ name, type: "counter", value, labels, timestamp: Date.now() });
}

/**
 * Define valor de um gauge.
 */
export function metricsGauge(name: string, value: number, labels: Record<string, string> = {}): void {
  recordMetric({ name, type: "gauge", value, labels, timestamp: Date.now() });
}

/**
 * Registra valor em histograma (para latências, tamanhos, etc).
 */
export function metricsHistogram(name: string, value: number, labels: Record<string, string> = {}): void {
  recordMetric({ name, type: "histogram", value, labels, timestamp: Date.now() });
}

/**
 * Registra métrica no buffer.
 */
function recordMetric(metric: Metric): void {
  metricsBuffer.push(metric);
  if (metricsBuffer.length > MAX_BUFFER_SIZE) {
    metricsBuffer.shift();
  }
}

/**
 * Inicia flush periódico das métricas.
 */
export function startMetricsCollection(): void {
  if (metricsInterval) return;
  
  metricsInterval = setInterval(() => {
    flushMetrics();
  }, FLUSH_INTERVAL_MS);
  
  logger.info("metrics.collection_started", { intervalMs: FLUSH_INTERVAL_MS });
}

/**
 * Para coleta de métricas.
 */
export function stopMetricsCollection(): void {
  if (metricsInterval) {
    clearInterval(metricsInterval);
    metricsInterval = null;
    logger.info("metrics.collection_stopped");
  }
}

/**
 * Flush das métricas (envia para backend de monitoramento).
 */
export async function flushMetrics(): Promise<void> {
  if (metricsBuffer.length === 0) return;
  
  const metrics = metricsBuffer.splice(0, metricsBuffer.length);
  
  // TODO: Enviar para Prometheus Pushgateway, DataDog, CloudWatch, etc.
  // Por enquanto, apenas loga resumo
  const summary = metrics.reduce((acc, m) => {
    const key = `${m.name}:${m.type}`;
    acc[key] = (acc[key] ?? 0) + m.value;
    return acc;
  }, {} as Record<string, number>);
  
  logger.info("metrics.flushed", { count: metrics.length, summary });
  
  // TODO: Enviar para backend real
  // await sendToPrometheus(metrics);
  // await sendToDataDog(metrics);
}

/**
 * Obtém métricas atuais do buffer (para debug).
 */
export function getBufferedMetrics(): Metric[] {
  return [...metricsBuffer];
}

/* ------------------------------------------------------------------ */
/* Health Checks                                                      */
/* ------------------------------------------------------------------ */

export interface HealthCheck {
  name: string;
  check: () => Promise<{ healthy: boolean; details?: string }>;
  critical: boolean;
}

const healthChecks: HealthCheck[] = [];

/**
 * Registra um health check.
 */
export function registerHealthCheck(check: HealthCheck): void {
  healthChecks.push(check);
}

/**
 * Executa todos os health checks.
 */
export async function runHealthChecks(): Promise<{ healthy: boolean; checks: Array<{ name: string; healthy: boolean; details?: string; critical: boolean }> }> {
  const results = await Promise.all(
    healthChecks.map(async (check) => {
      try {
        const result = await check.check();
        return { name: check.name, healthy: result.healthy, details: result.details, critical: check.critical };
      } catch (err) {
        return { 
          name: check.name, 
          healthy: false, 
          details: err instanceof Error ? err.message : String(err), 
          critical: check.critical 
        };
      }
    })
  );
  
  const healthy = results.every((r) => r.healthy || !r.critical);
  
  return { healthy, checks: results };
}

/* ------------------------------------------------------------------ */
/* Alertas                                                            */
/* ------------------------------------------------------------------ */

export interface Alert {
  id: string;
  name: string;
  severity: "info" | "warning" | "critical";
  message: string;
  labels: Record<string, string>;
  timestamp: number;
  resolved: boolean;
  resolvedAt?: number;
}

const activeAlerts = new Map<string, Alert>();
const ALERT_COOLDOWN_MS = 5 * 60 * 1000; // 5 min

/**
 * Dispara um alerta.
 */
export function triggerAlert(
  name: string,
  severity: Alert["severity"],
  message: string,
  labels: Record<string, string> = {},
): void {
  const alertKey = `${name}:${JSON.stringify(labels)}`;
  const existing = activeAlerts.get(alertKey);
  
  // Verifica cooldown
  if (existing && !existing.resolved && Date.now() - existing.timestamp < ALERT_COOLDOWN_MS) {
    return;
  }
  
  const alert: Alert = {
    id: crypto.randomUUID(),
    name,
    severity,
    message,
    labels,
    timestamp: Date.now(),
    resolved: false,
  };
  
  activeAlerts.set(alertKey, alert);
  
  logger.warn("alert.triggered", { alert });
  
  // TODO: Enviar para PagerDuty, Slack, Email, etc.
  // await sendToPagerDuty(alert);
  // await sendToSlack(alert);
}

/**
 * Resolve um alerta.
 */
export function resolveAlert(name: string, labels: Record<string, string> = {}): void {
  const alertKey = `${name}:${JSON.stringify(labels)}`;
  const existing = activeAlerts.get(alertKey);
  
  if (existing && !existing.resolved) {
    existing.resolved = true;
    existing.resolvedAt = Date.now();
    logger.info("alert.resolved", { alert: existing });
    
    // TODO: Notificar resolução
  }
}

/**
 * Obtém alertas ativos.
 */
export function getActiveAlerts(): Alert[] {
  return Array.from(activeAlerts.values()).filter((a) => !a.resolved);
}

/* ------------------------------------------------------------------ */
/* Tracing (Distributed Tracing)                                      */
/* ------------------------------------------------------------------ */

export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTime: number;
  endTime?: number;
  tags: Record<string, string>;
  events: Array<{ time: number; name: string; attributes?: Record<string, string> }>;
}

const spans = new Map<string, Span>();

/**
 * Inicia um span.
 */
export function startSpan(name: string, parentSpanId?: string, tags: Record<string, string> = {}): Span {
  const span: Span = {
    traceId: parentSpanId ? spans.get(parentSpanId)?.traceId ?? crypto.randomUUID() : crypto.randomUUID(),
    spanId: crypto.randomUUID(),
    parentSpanId,
    name,
    startTime: Date.now(),
    tags,
    events: [],
  };
  
  spans.set(span.spanId, span);
  return span;
}

/**
 * Finaliza um span.
 */
export function endSpan(spanId: string, tags: Record<string, string> = {}): void {
  const span = spans.get(spanId);
  if (!span) return;
  
  span.endTime = Date.now();
  span.tags = { ...span.tags, ...tags };
  
  // TODO: Enviar para Jaeger, Zipkin, etc.
  logger.debug("trace.span_completed", { 
    traceId: span.traceId, 
    spanId: span.spanId, 
    duration: span.endTime - span.startTime,
    name: span.name 
  });
  
  spans.delete(spanId);
}

/**
 * Adiciona evento ao span.
 */
export function addSpanEvent(spanId: string, name: string, attributes?: Record<string, string>): void {
  const span = spans.get(spanId);
  if (!span) return;
  
  span.events.push({ time: Date.now(), name, attributes });
}

/* ------------------------------------------------------------------ */
/* Runbooks (procedimentos operacionais)                              */
/* ------------------------------------------------------------------ */

export interface Runbook {
  id: string;
  name: string;
  description: string;
  symptoms: string[];
  steps: Array<{ order: number; action: string; expected: string }>;
  links: Array<{ label: string; url: string }>;
}

const runbooks: Runbook[] = [
  {
    id: "high-error-rate",
    name: "Taxa de erro alta na API",
    description: "Taxa de erro HTTP 5xx acima de 5% por 5 minutos",
    symptoms: ["Aumento de HTTP 500", "Timeouts em provedores de IA", "Erros de banco de dados"],
    steps: [
      { order: 1, action: "Verificar logs de erro recentes em /api/health", expected: "Identificar erro específico" },
      { order: 2, action: "Verificar status dos provedores de IA (FAL, Google, OpenAI)", expected: "Confirmar se provedor está down" },
      { order: 3, action: "Verificar conexão com banco de dados", expected: "Confirmar conectividade" },
      { order: 4, action: "Verificar uso de memória/CPU do container", expected: "Recursos suficientes" },
      { order: 5, action: "Se provedor down: ativar fallback ou notificar usuários", expected: "Mitigação ativa" },
    ],
    links: [
      { label: "Dashboard Grafana", url: "https://grafana.example.com/d/orion-api" },
      { label: "Logs Loki", url: "https://loki.example.com" },
    ],
  },
  {
    id: "credit-exhaustion",
    name: "Esgotamento de créditos de usuários",
    description: "Muitos usuários sem créditos simultaneamente",
    symptoms: ["Aumento de erros INSUFFICIENT_CREDITS", "Reclamações de suporte"],
    steps: [
      { order: 1, action: "Verificar se há problema no sistema de cobrança", expected: "Cobrança funcionando" },
      { order: 2, action: "Verificar se webhooks de pagamento estão processando", expected: "Webhooks OK" },
      { order: 3, action: "Se problema no Stripe/MP: contatar suporte", expected: "Provedor notificado" },
    ],
    links: [
      { label: "Stripe Dashboard", url: "https://dashboard.stripe.com" },
      { label: "Mercado Pago", url: "https://www.mercadopago.com.br/developers/panel" },
    ],
  },
  {
    id: "redis-down",
    name: "Redis indisponível",
    description: "Cache e rate limit em fallback de memória",
    symptoms: ["Logs de 'Redis error'", "Rate limit inconsistente", "Cache miss alto"],
    steps: [
      { order: 1, action: "Verificar conexão Redis (ping)", expected: "Redis responde" },
      { order: 2, action: "Verificar memória do Redis (INFO memory)", expected: "Memória OK" },
      { order: 3, action: "Reiniciar Redis se necessário", expected: "Redis reiniciado" },
      { order: 4, action: "Verificar se aplicação reconecta automaticamente", expected: "Reconexão OK" },
    ],
    links: [
      { label: "Redis Commander", url: "https://redis-commander.example.com" },
    ],
  },
];

export function getRunbooks(): Runbook[] {
  return runbooks;
}

export function getRunbook(id: string): Runbook | undefined {
  return runbooks.find((r) => r.id === id);
}