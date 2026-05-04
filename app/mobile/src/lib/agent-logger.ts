import * as Crypto from "expo-crypto";
import { Platform } from "react-native";

import type { Json } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

type AgentLogStatus = "started" | "succeeded" | "failed" | "fallback" | "info";
type IssueSeverity = "warning" | "error" | "fatal";

export type AgentTraceContext = {
  action: string;
  rootSpanId: string;
  source: string;
  traceId: string;
};

type AgentLogEvent = {
  actionKey?: string | null;
  error?: unknown;
  eventName: string;
  fallback?: unknown;
  payload?: unknown;
  parentSpanId?: string | null;
  screenPath?: string | null;
  source: string;
  spanId?: string;
  stage?: string;
  status: AgentLogStatus;
  traceId?: string;
};

type RuntimeIssueEvent = {
  error?: unknown;
  issueType: string;
  message: string;
  payload?: unknown;
  screenPath?: string | null;
  severity?: IssueSeverity;
  source: string;
  title: string;
  traceId?: string | null;
};

const appSessionId = Crypto.randomUUID();
let currentScreenPath = "unknown";
let logChain = Promise.resolve();
let loggingEnabled = false;
let remoteLoggingEnabled = false;
let agentLogSinkDisabled = false;
let runtimeIssueSinkDisabled = false;
let warnedAgentLogSink = false;
let warnedRuntimeIssueSink = false;

function nextId() {
  return Crypto.randomUUID();
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (value == null || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return value.length > 500 ? `${value.slice(0, 497)}...` : value;
  }

  if (value instanceof Error) {
    return serializeError(value);
  }

  if (Array.isArray(value)) {
    if (depth >= 2) {
      return { kind: "array", length: value.length };
    }

    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);

    if (depth >= 2) {
      return { kind: "object", keys: keys.slice(0, 20) };
    }

    return Object.fromEntries(
      keys.slice(0, 30).map((key) => [key, sanitizeValue(record[key], depth + 1)])
    );
  }

  return String(value);
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    const nextError = error as Error & { cause?: unknown; code?: string };
    return {
      code: typeof nextError.code === "string" ? nextError.code : null,
      message: nextError.message,
      name: nextError.name,
      stack: nextError.stack ?? null,
      cause: sanitizeValue(nextError.cause)
    };
  }

  if (typeof error === "string") {
    return {
      code: null,
      message: error,
      name: "Error",
      stack: null,
      cause: null
    };
  }

  return {
    code: null,
    message: "Unknown error",
    name: "UnknownError",
    stack: null,
    cause: sanitizeValue(error)
  };
}

function enqueue(task: () => Promise<void>) {
  if (!remoteLoggingEnabled) {
    return;
  }

  logChain = logChain.catch(() => undefined).then(task);
}

function emitStructuredLog(record: Record<string, unknown>) {
  try {
    console.log(JSON.stringify(record));
  } catch {
    console.log("agent_log_unserializable");
  }
}

function isPermissionError(message: string) {
  const normalized = message.toLowerCase();
  return normalized.includes("permission denied") || normalized.includes("insufficient privilege") || normalized.includes("42501");
}

function disableSink(kind: "agent_log" | "runtime_issue", message: string) {
  if (!isPermissionError(message)) {
    return;
  }

  if (kind === "agent_log") {
    agentLogSinkDisabled = true;
  } else {
    runtimeIssueSinkDisabled = true;
  }
}

function buildSinkFailureContext(kind: "agent_log" | "runtime_issue", message: string, event: AgentLogEvent | RuntimeIssueEvent): Record<string, unknown> {
  return sanitizeValue({
    kind,
    message,
    permissionDenied: isPermissionError(message),
    sessionId: appSessionId,
    screenPath: currentScreenPath,
    event
  }) as Record<string, unknown>;
}

export function setAgentLoggingEnabled(enabled: boolean) {
  loggingEnabled = enabled;
  remoteLoggingEnabled = enabled && !__DEV__;
  if (enabled) {
    agentLogSinkDisabled = false;
    runtimeIssueSinkDisabled = false;
  }
}

export function createTraceContext(action: string, source: string, payload?: unknown): AgentTraceContext {
  const trace = {
    action,
    rootSpanId: nextId(),
    source,
    traceId: nextId()
  } satisfies AgentTraceContext;

  void logAgentEvent({
    actionKey: action,
    eventName: action,
    payload,
    source,
    spanId: trace.rootSpanId,
    stage: "action",
    status: "started",
    traceId: trace.traceId
  });

  return trace;
}

export function markScreen(path: string) {
  currentScreenPath = path || "unknown";
  void logAgentEvent({
    actionKey: "screen_view",
    eventName: "screen_view",
    payload: {
      path: currentScreenPath
    },
    source: "navigation",
    stage: "navigation",
    status: "info"
  });
}

export function logAgentEvent(event: AgentLogEvent) {
  const traceId = event.traceId ?? nextId();
  const spanId = event.spanId ?? nextId();
  const payload = sanitizeValue({
    platform: Platform.OS,
    ...((sanitizeValue(event.payload) as Record<string, unknown> | null) ?? {})
  }) as Json;

  if (__DEV__ || loggingEnabled) {
    emitStructuredLog({
      actionKey: event.actionKey ?? event.eventName,
      appSessionId,
      eventName: event.eventName,
      fallback: event.fallback ? sanitizeValue(event.fallback) : null,
      kind: "agent_log",
      payload,
      parentSpanId: event.parentSpanId ?? null,
      screenPath: event.screenPath ?? currentScreenPath,
      source: event.source,
      spanId,
      stage: event.stage ?? "runtime",
      status: event.status,
      traceId,
      ts: new Date().toISOString()
    });
  }

  if (agentLogSinkDisabled) {
    return {
      spanId,
      traceId
    };
  }

  enqueue(async () => {
    const { error } = await supabase.rpc("ingest_agent_log", {
      p_action_key: event.actionKey ?? event.eventName,
      p_error: event.error ? (sanitizeValue(serializeError(event.error)) as Json) : undefined,
      p_event_name: event.eventName,
      p_fallback: event.fallback ? (sanitizeValue(event.fallback) as Json) : undefined,
      p_parent_span_id: (event.parentSpanId ?? null) as unknown as string,
      p_payload: payload,
      p_screen_path: event.screenPath ?? currentScreenPath,
      p_session_id: appSessionId,
      p_source: event.source,
      p_span_id: spanId,
      p_stage: event.stage ?? "runtime",
      p_status: event.status,
      p_trace_id: traceId
    });

    if (error) {
      disableSink("agent_log", error.message);
      if (!warnedAgentLogSink) {
        warnedAgentLogSink = true;
        emitStructuredLog({
          ...(buildSinkFailureContext("agent_log", error.message, event) as Record<string, unknown>),
          kind: "agent_log_sink_disabled",
          ts: new Date().toISOString()
        });
      }
    }
  });

  return {
    spanId,
    traceId
  };
}

export function reportRuntimeIssue(event: RuntimeIssueEvent) {
  const traceId = event.traceId ?? nextId();

  if (__DEV__ || loggingEnabled) {
    emitStructuredLog({
      error: event.error ? sanitizeValue(serializeError(event.error)) : null,
      issueType: event.issueType,
      kind: "runtime_issue",
      message: event.message,
      payload: event.payload ? sanitizeValue(event.payload) : null,
      screenPath: event.screenPath ?? currentScreenPath,
      severity: event.severity ?? "error",
      source: event.source,
      title: event.title,
      traceId,
      ts: new Date().toISOString()
    });
  }

  if (runtimeIssueSinkDisabled) {
    return;
  }

  enqueue(async () => {
    const payload = sanitizeValue({
      platform: Platform.OS,
      ...((sanitizeValue(event.payload) as Record<string, unknown> | null) ?? {})
    }) as Json;
    const { error } = await supabase.rpc("report_runtime_issue", {
      p_error: event.error ? (sanitizeValue(serializeError(event.error)) as Json) : undefined,
      p_issue_type: event.issueType,
      p_message: event.message,
      p_payload: payload,
      p_screen_path: event.screenPath ?? currentScreenPath,
      p_session_id: appSessionId,
      p_severity: event.severity ?? "error",
      p_source: event.source,
      p_title: event.title,
      p_trace_id: traceId
    });

    if (error) {
      disableSink("runtime_issue", error.message);
      if (!warnedRuntimeIssueSink) {
        warnedRuntimeIssueSink = true;
        emitStructuredLog({
          ...(buildSinkFailureContext("runtime_issue", error.message, event) as Record<string, unknown>),
          kind: "runtime_issue_sink_disabled",
          ts: new Date().toISOString()
        });
      }
    }
  });
}

export async function runTraceStep<T>(
  options: {
    actionKey?: string;
    eventName: string;
    payload?: unknown;
    reportOnFailure?: boolean;
    source: string;
    stage?: string;
    trace?: AgentTraceContext;
  },
  operation: () => Promise<T>
) {
  const trace =
    options.trace ??
    ({
      action: options.actionKey ?? options.eventName,
      rootSpanId: nextId(),
      source: options.source,
      traceId: nextId()
    } satisfies AgentTraceContext);

  const { spanId } = logAgentEvent({
    actionKey: options.actionKey ?? trace.action,
    eventName: options.eventName,
    parentSpanId: options.trace ? options.trace.rootSpanId : null,
    payload: options.payload,
    source: options.source,
    stage: options.stage ?? "runtime",
    status: "started",
    traceId: trace.traceId
  });

  try {
    const result = await operation();
    logAgentEvent({
      actionKey: options.actionKey ?? trace.action,
      eventName: options.eventName,
      parentSpanId: options.trace ? options.trace.rootSpanId : null,
      payload: options.payload,
      source: options.source,
      spanId,
      stage: options.stage ?? "runtime",
      status: "succeeded",
      traceId: trace.traceId
    });
    return result;
  } catch (error) {
    logAgentEvent({
      actionKey: options.actionKey ?? trace.action,
      error,
      eventName: options.eventName,
      parentSpanId: options.trace ? options.trace.rootSpanId : null,
      payload: options.payload,
      source: options.source,
      spanId,
      stage: options.stage ?? "runtime",
      status: "failed",
      traceId: trace.traceId
    });

    if (options.reportOnFailure ?? true) {
      reportRuntimeIssue({
        error,
        issueType: options.eventName,
        message: error instanceof Error ? error.message : "Runtime step failed",
        payload: options.payload,
        source: options.source,
        title: `${options.eventName} failed`,
        traceId: trace.traceId
      });
    }

    throw error;
  }
}

export function logFallbackEvent(params: {
  actionKey?: string;
  eventName: string;
  fallback: unknown;
  payload?: unknown;
  source: string;
  trace?: AgentTraceContext;
}) {
  logAgentEvent({
    actionKey: params.actionKey ?? params.trace?.action ?? params.eventName,
    eventName: params.eventName,
    fallback: params.fallback,
    parentSpanId: params.trace?.rootSpanId ?? null,
    payload: params.payload,
    source: params.source,
    stage: "fallback",
    status: "fallback",
    traceId: params.trace?.traceId
  });
}

export const __test__ = {
  sanitizeValue,
  serializeError
};
