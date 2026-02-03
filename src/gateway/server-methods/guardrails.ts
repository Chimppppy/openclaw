/**
 * Guardrails introspection API (read-only).
 *
 * Provides safe, non-invasive endpoints for observing guardrail state,
 * decisions, and configuration without modifying runtime behavior.
 */

import type { GatewayRequestHandlers, RespondFn } from "./types.js";
import { loadConfig } from "../../config/config.js";
import { loadOpenClawPlugins } from "../../plugins/loader.js";
import { resolveAgentWorkspaceDir, resolveDefaultAgentId } from "../../agents/agent-scope.js";
import { ErrorCodes, errorShape } from "../protocol/index.js";
import type { GuardrailStage } from "../../plugins/guardrails-utils.js";

// In-memory log collector (UI layer only, not persisted)
type GuardrailLogEntry = {
  timestamp: number;
  pluginId: string;
  pluginName: string;
  stage: GuardrailStage;
  decision: "allow" | "block" | "warn" | "monitor";
  reason?: string;
  correlationId?: string;
  sessionId?: string;
  toolCallId?: string;
};

const GUARDRAIL_LOGS: GuardrailLogEntry[] = [];
const MAX_LOGS = 1000;

/**
 * Add a log entry (called from guardrail hooks via a side-channel).
 * This is a UI-only feature and does not affect guardrail execution.
 */
export function addGuardrailLog(entry: Omit<GuardrailLogEntry, "timestamp">): void {
  GUARDRAIL_LOGS.push({
    ...entry,
    timestamp: Date.now(),
  });
  // Keep only the most recent logs
  if (GUARDRAIL_LOGS.length > MAX_LOGS) {
    GUARDRAIL_LOGS.shift();
  }
}

/**
 * Identify guardrail plugins by checking if they register guardrail-stage hooks.
 */
function isGuardrailPlugin(plugin: { hookNames: string[] }): boolean {
  const guardrailStages = ["before_request", "before_tool_call", "after_tool_call", "after_response"];
  return guardrailStages.some((stage) => plugin.hookNames.includes(stage));
}

/**
 * Get guardrail stage configuration from plugin config.
 */
function getGuardrailStages(pluginConfig: Record<string, unknown>): {
  before_request?: { enabled?: boolean; mode?: "block" | "monitor" };
  before_tool_call?: { enabled?: boolean; mode?: "block" | "monitor" };
  after_tool_call?: { enabled?: boolean; mode?: "block" | "monitor" };
  after_response?: { enabled?: boolean; mode?: "block" | "monitor" };
} {
  const stages = (pluginConfig.stages as Record<string, unknown>) ?? {};
  return {
    before_request: stages.beforeRequest as { enabled?: boolean; mode?: "block" | "monitor" } | undefined,
    before_tool_call: stages.beforeToolCall as { enabled?: boolean; mode?: "block" | "monitor" } | undefined,
    after_tool_call: stages.afterToolCall as { enabled?: boolean; mode?: "block" | "monitor" } | undefined,
    after_response: stages.afterResponse as { enabled?: boolean; mode?: "block" | "monitor" } | undefined,
  };
}

export const guardrailsHandlers: GatewayRequestHandlers = {
  "guardrails.list": async ({ context, respond }) => {
    try {
      const cfg = loadConfig();
      const defaultAgentId = resolveDefaultAgentId(cfg);
      const workspaceDir = resolveAgentWorkspaceDir(cfg, defaultAgentId);
      const registry = loadOpenClawPlugins({
        config: cfg,
        workspaceDir,
      });

      const guardrailPlugins = registry.plugins
        .filter(isGuardrailPlugin)
        .map((plugin) => {
          const pluginConfig = (cfg.plugins?.entries?.[plugin.id]?.config as Record<string, unknown>) ?? {};
          const stages = getGuardrailStages(pluginConfig);

          return {
            id: plugin.id,
            name: plugin.name,
            description: plugin.description,
            enabled: plugin.enabled && plugin.status === "loaded",
            status: plugin.status,
            error: plugin.error,
            priority: typeof pluginConfig.guardrailPriority === "number" ? pluginConfig.guardrailPriority : 50,
            stages,
            failOpen: pluginConfig.failOpen !== false,
            source: plugin.source,
            origin: plugin.origin,
          };
        });

      respond(true, { guardrails: guardrailPlugins });
    } catch (err) {
      respond(
        false,
        undefined,
        errorShape(ErrorCodes.UNAVAILABLE, `failed to list guardrails: ${String(err)}`),
      );
    }
  },

  "guardrails.get": async ({ params, context, respond }) => {
    const pluginId = typeof params === "object" && params !== null && "id" in params && typeof params.id === "string"
      ? params.id.trim()
      : null;

    if (!pluginId) {
      respond(
        false,
        undefined,
        errorShape(ErrorCodes.INVALID_REQUEST, "guardrails.get requires id (string)"),
      );
      return;
    }

    try {
      const cfg = loadConfig();
      const defaultAgentId = resolveDefaultAgentId(cfg);
      const workspaceDir = resolveAgentWorkspaceDir(cfg, defaultAgentId);
      const registry = loadOpenClawPlugins({
        config: cfg,
        workspaceDir,
      });

      const plugin = registry.plugins.find((p) => p.id === pluginId);
      if (!plugin) {
        respond(
          false,
          undefined,
          errorShape(ErrorCodes.UNAVAILABLE, `guardrail plugin not found: ${pluginId}`),
        );
        return;
      }

      if (!isGuardrailPlugin(plugin)) {
        respond(
          false,
          undefined,
          errorShape(ErrorCodes.INVALID_REQUEST, `plugin is not a guardrail: ${pluginId}`),
        );
        return;
      }

      const pluginConfig = (cfg.plugins?.entries?.[plugin.id]?.config as Record<string, unknown>) ?? {};
      const stages = getGuardrailStages(pluginConfig);

      const guardrail = {
        id: plugin.id,
        name: plugin.name,
        description: plugin.description,
        enabled: plugin.enabled && plugin.status === "loaded",
        status: plugin.status,
        error: plugin.error,
        priority: typeof pluginConfig.guardrailPriority === "number" ? pluginConfig.guardrailPriority : 50,
        stages,
        failOpen: pluginConfig.failOpen !== false,
        source: plugin.source,
        origin: plugin.origin,
        configSchema: plugin.configJsonSchema,
        configUiHints: plugin.configUiHints,
        hookNames: plugin.hookNames.filter((name) =>
          ["before_request", "before_tool_call", "after_tool_call", "after_response"].includes(name)
        ),
      };

      respond(true, { guardrail });
    } catch (err) {
      respond(
        false,
        undefined,
        errorShape(ErrorCodes.UNAVAILABLE, `failed to get guardrail: ${String(err)}`),
      );
    }
  },

  "guardrails.logs": async ({ params, respond }) => {
    const limitRaw = typeof params === "object" && params !== null && "limit" in params
      ? params.limit
      : 100;
    const limit = typeof limitRaw === "number" && Number.isFinite(limitRaw) && limitRaw > 0
      ? Math.min(Math.floor(limitRaw), 1000)
      : 100;

    const pluginId = typeof params === "object" && params !== null && "pluginId" in params && typeof params.pluginId === "string"
      ? params.pluginId.trim() || null
      : null;

    const stage = typeof params === "object" && params !== null && "stage" in params && typeof params.stage === "string"
      ? params.stage.trim() || null
      : null;

    let logs = [...GUARDRAIL_LOGS].reverse(); // Most recent first

    if (pluginId) {
      logs = logs.filter((log) => log.pluginId === pluginId);
    }

    if (stage) {
      logs = logs.filter((log) => log.stage === stage);
    }

    logs = logs.slice(0, limit);

    respond(true, { logs });
  },
};

