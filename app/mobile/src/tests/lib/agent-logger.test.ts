import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  __test__,
  createTraceContext,
  logAgentEvent,
  logFallbackEvent,
  markScreen,
  reportRuntimeIssue,
  runTraceStep,
  setAgentLoggingEnabled
} from "@/lib/agent-logger";
import { supabase } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: vi.fn().mockResolvedValue({ error: null })
  }
}));

describe("agent-logger helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAgentLoggingEnabled(true);
  });

  it("sanitizes deep payloads", () => {
    const value = __test__.sanitizeValue({ a: { b: { c: [1, 2, 3] } } });
    expect(value).toEqual({ a: { b: { kind: "object", keys: ["c"] } } });
  });

  it("sanitizes long strings and arrays", () => {
    const long = "a".repeat(600);
    const value = __test__.sanitizeValue([long, ["nested"]]);
    const first = value as Array<unknown>;
    expect((first[0] as string).length).toBe(500);
  });

  it("serializes errors consistently", () => {
    const error = new Error("boom");
    const payload = __test__.serializeError(error);
    expect(payload.message).toBe("boom");
    expect(payload.name).toBe("Error");
  });

  it("serializes string and unknown errors", () => {
    const stringPayload = __test__.serializeError("oops");
    expect(stringPayload.message).toBe("oops");

    const unknownPayload = __test__.serializeError({ nope: true });
    expect(unknownPayload.name).toBe("UnknownError");
  });

  it("logs agent events", async () => {
    logAgentEvent({
      eventName: "event",
      payload: { detail: "ok" },
      source: "test",
      status: "info"
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(supabase.rpc).toHaveBeenCalled();
  });

  it("logFallbackEvent emits fallback payload", async () => {
    logFallbackEvent({
      eventName: "fallback",
      fallback: { reason: "x" },
      source: "test"
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(supabase.rpc).toHaveBeenCalled();
  });

  it("reports runtime issues", async () => {
    reportRuntimeIssue({
      issueType: "test_issue",
      message: "Oops",
      source: "test",
      title: "Issue"
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(supabase.rpc).toHaveBeenCalled();
  });

  it("runTraceStep returns operation result", async () => {
    const result = await runTraceStep(
      {
        eventName: "step",
        source: "test"
      },
      async () => "ok"
    );

    expect(result).toBe("ok");
    expect(supabase.rpc).toHaveBeenCalled();
  });

  it("runTraceStep reports failure", async () => {
    await expect(
      runTraceStep(
        {
          eventName: "step",
          source: "test"
        },
        async () => {
          throw new Error("fail");
        }
      )
    ).rejects.toThrow("fail");
  });

  it("createTraceContext logs a started span", async () => {
    const trace = createTraceContext("action", "test", { ok: true });
    expect(trace.action).toBe("action");

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(supabase.rpc).toHaveBeenCalled();
  });

  it("markScreen updates screen path", async () => {
    markScreen("home");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(supabase.rpc).toHaveBeenCalled();
  });

  it("skips remote writes while logging is disabled", async () => {
    setAgentLoggingEnabled(false);

    logAgentEvent({
      eventName: "event",
      payload: { detail: "ok" },
      source: "test",
      status: "info"
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
});
