import type { GatewayBrowserClient } from "../gateway";

export type GuardrailPlugin = {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  status: "loaded" | "disabled" | "error";
  error?: string;
  priority: number;
  stages: {
    before_request?: { enabled?: boolean; mode?: "block" | "monitor" };
    before_tool_call?: { enabled?: boolean; mode?: "block" | "monitor" };
    after_tool_call?: { enabled?: boolean; mode?: "block" | "monitor" };
    after_response?: { enabled?: boolean; mode?: "block" | "monitor" };
  };
  failOpen: boolean;
  source: string;
  origin: string;
};

export type GuardrailDetail = GuardrailPlugin & {
  configSchema?: Record<string, unknown>;
  configUiHints?: Record<string, unknown>;
  hookNames: string[];
};

export type GuardrailLogEntry = {
  timestamp: number;
  pluginId: string;
  pluginName: string;
  stage: "before_request" | "before_tool_call" | "after_tool_call" | "after_response";
  decision: "allow" | "block" | "warn" | "monitor";
  reason?: string;
  correlationId?: string;
  sessionId?: string;
  toolCallId?: string;
};

export type GuardrailsListResponse = {
  guardrails: GuardrailPlugin[];
};

export type GuardrailGetResponse = {
  guardrail: GuardrailDetail;
};

export type GuardrailsLogsResponse = {
  logs: GuardrailLogEntry[];
};

export type GuardrailsState = {
  client: GatewayBrowserClient | null;
  connected: boolean;
  guardrails: GuardrailPlugin[];
  guardrailsLoading: boolean;
  selectedGuardrail: GuardrailDetail | null;
  guardrailLoading: boolean;
  logs: GuardrailLogEntry[];
  logsLoading: boolean;
  lastError: string | null;
};

export async function loadGuardrails(state: GuardrailsState) {
  if (!state.client || !state.connected) {
    return;
  }
  state.guardrailsLoading = true;
  state.lastError = null;
  try {
    const res = await state.client.request("guardrails.list", {}) as GuardrailsListResponse;
    state.guardrails = res.guardrails ?? [];
  } catch (err) {
    state.lastError = String(err);
  } finally {
    state.guardrailsLoading = false;
  }
}

export async function loadGuardrail(state: GuardrailsState, pluginId: string) {
  if (!state.client || !state.connected) {
    return;
  }
  state.guardrailLoading = true;
  state.lastError = null;
  try {
    const res = await state.client.request("guardrails.get", { id: pluginId }) as GuardrailGetResponse;
    state.selectedGuardrail = res.guardrail ?? null;
  } catch (err) {
    state.lastError = String(err);
    state.selectedGuardrail = null;
  } finally {
    state.guardrailLoading = false;
  }
}

export async function loadGuardrailLogs(
  state: GuardrailsState,
  options?: { limit?: number; pluginId?: string; stage?: string },
) {
  if (!state.client || !state.connected) {
    return;
  }
  state.logsLoading = true;
  state.lastError = null;
  try {
    const res = await state.client.request("guardrails.logs", {
      limit: options?.limit ?? 100,
      pluginId: options?.pluginId,
      stage: options?.stage,
    }) as GuardrailsLogsResponse;
    state.logs = res.logs ?? [];
  } catch (err) {
    state.lastError = String(err);
  } finally {
    state.logsLoading = false;
  }
}

