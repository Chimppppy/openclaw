import { html, nothing } from "lit";
import type {
  GuardrailDetail,
  GuardrailLogEntry,
  GuardrailPlugin,
} from "../controllers/guardrails";
import { formatAgo } from "../format";

export type GuardrailsProps = {
  guardrails: GuardrailPlugin[];
  guardrailsLoading: boolean;
  selectedGuardrail: GuardrailDetail | null;
  guardrailLoading: boolean;
  logs: GuardrailLogEntry[];
  logsLoading: boolean;
  lastError: string | null;
  onGuardrailSelect: (id: string) => void;
  onRefresh: () => void;
  onLoadLogs: () => void;
};

function renderGuardrailStatus(guardrail: GuardrailPlugin) {
  if (!guardrail.enabled) {
    return html`<span class="status-badge status-disabled">Disabled</span>`;
  }
  if (guardrail.status === "error") {
    return html`<span class="status-badge status-error">Error</span>`;
  }
  return html`<span class="status-badge status-active">Active</span>`;
}

function renderStageBadge(stage: string, config?: { enabled?: boolean; mode?: "block" | "monitor" }) {
  if (!config?.enabled) {
    return html`<span class="stage-badge stage-disabled" title="${stage}">—</span>`;
  }
  const mode = config.mode === "monitor" ? "monitor" : "block";
  return html`<span class="stage-badge stage-${mode}" title="${stage}">${mode === "monitor" ? "M" : "B"}</span>`;
}

function renderGuardrailItem(guardrail: GuardrailPlugin, onSelect: (id: string) => void) {
  return html`
    <div
      class="guardrail-item"
      @click=${() => onSelect(guardrail.id)}
      style="cursor: pointer; padding: 12px; border: 1px solid var(--border-color); border-radius: 4px; margin-bottom: 8px;"
    >
      <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
        <div>
          <strong>${guardrail.name}</strong>
          ${guardrail.description ? html`<div class="muted" style="margin-top: 4px; font-size: 0.9em;">${guardrail.description}</div>` : nothing}
        </div>
        ${renderGuardrailStatus(guardrail)}
      </div>
      <div style="display: flex; gap: 8px; align-items: center; font-size: 0.85em; color: var(--text-muted);">
        <span>Priority: ${guardrail.priority}</span>
        <span>•</span>
        <span>Stages:</span>
        ${renderStageBadge("before_request", guardrail.stages.before_request)}
        ${renderStageBadge("before_tool_call", guardrail.stages.before_tool_call)}
        ${renderStageBadge("after_tool_call", guardrail.stages.after_tool_call)}
        ${renderStageBadge("after_response", guardrail.stages.after_response)}
        ${guardrail.failOpen ? html`<span>•</span><span>Fail-open</span>` : nothing}
      </div>
      ${guardrail.error
        ? html`<div class="error-text" style="margin-top: 8px; font-size: 0.85em;">${guardrail.error}</div>`
        : nothing}
    </div>
  `;
}

function renderGuardrailDetail(guardrail: GuardrailDetail | null, loading: boolean) {
  if (loading) {
    return html`<div class="muted">Loading guardrail details...</div>`;
  }
  if (!guardrail) {
    return html`<div class="muted">Select a guardrail to view details</div>`;
  }

  return html`
    <div class="guardrail-detail">
      <h3 style="margin-top: 0;">${guardrail.name}</h3>
      ${guardrail.description ? html`<p class="muted">${guardrail.description}</p>` : nothing}
      
      <div style="margin-top: 16px;">
        <h4 style="font-size: 1em; margin-bottom: 8px;">Status</h4>
        <div style="display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; font-size: 0.9em;">
          <span class="muted">ID:</span>
          <code>${guardrail.id}</code>
          <span class="muted">Status:</span>
          ${renderGuardrailStatus(guardrail)}
          <span class="muted">Priority:</span>
          <span>${guardrail.priority}</span>
          <span class="muted">Fail-open:</span>
          <span>${guardrail.failOpen ? "Yes" : "No"}</span>
          <span class="muted">Source:</span>
          <span>${guardrail.source}</span>
          <span class="muted">Origin:</span>
          <span>${guardrail.origin}</span>
        </div>
      </div>

      <div style="margin-top: 16px;">
        <h4 style="font-size: 1em; margin-bottom: 8px;">Stages</h4>
        <div style="display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; font-size: 0.9em;">
          <span class="muted">before_request:</span>
          ${renderStageBadge("before_request", guardrail.stages.before_request)}
          <span class="muted">before_tool_call:</span>
          ${renderStageBadge("before_tool_call", guardrail.stages.before_tool_call)}
          <span class="muted">after_tool_call:</span>
          ${renderStageBadge("after_tool_call", guardrail.stages.after_tool_call)}
          <span class="muted">after_response:</span>
          ${renderStageBadge("after_response", guardrail.stages.after_response)}
        </div>
      </div>

      ${guardrail.hookNames.length > 0
        ? html`
            <div style="margin-top: 16px;">
              <h4 style="font-size: 1em; margin-bottom: 8px;">Registered Hooks</h4>
              <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                ${guardrail.hookNames.map(
                  (name) => html`<code style="padding: 2px 6px; background: var(--bg-secondary); border-radius: 3px; font-size: 0.85em;">${name}</code>`,
                )}
              </div>
            </div>
          `
        : nothing}

      ${guardrail.error
        ? html`
            <div style="margin-top: 16px;">
              <h4 style="font-size: 1em; margin-bottom: 8px; color: var(--error-color);">Error</h4>
              <div class="error-text">${guardrail.error}</div>
            </div>
          `
        : nothing}

      <div style="margin-top: 24px; padding: 12px; background: var(--bg-secondary); border-radius: 4px; font-size: 0.85em; color: var(--text-muted);">
        <strong>Note:</strong> Guardrails enforce security at runtime. Changes require reload to take effect.
      </div>
    </div>
  `;
}

function renderLogEntry(log: GuardrailLogEntry) {
  const decisionClass = log.decision === "block" ? "log-block" : log.decision === "warn" ? "log-warn" : "log-allow";
  return html`
    <tr class="log-entry ${decisionClass}">
      <td style="font-size: 0.85em; color: var(--text-muted);">${formatAgo(log.timestamp)}</td>
      <td><code style="font-size: 0.85em;">${log.pluginId}</code></td>
      <td><span class="stage-badge stage-${log.stage}" style="font-size: 0.75em;">${log.stage}</span></td>
      <td>
        <span class="decision-badge decision-${log.decision}">${log.decision}</span>
      </td>
      <td style="font-size: 0.85em;">${log.reason ?? "—"}</td>
      ${log.correlationId
        ? html`<td style="font-size: 0.75em; color: var(--text-muted);"><code>${log.correlationId.slice(0, 8)}</code></td>`
        : html`<td style="font-size: 0.75em; color: var(--text-muted);">—</td>`}
    </tr>
  `;
}

export function renderGuardrails(props: GuardrailsProps) {
  return html`
    <div class="guardrails-view" style="padding: 16px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <h2 style="margin: 0;">Guardrails Dashboard</h2>
        <button
          @click=${props.onRefresh}
          style="padding: 6px 12px; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 4px; cursor: pointer;"
        >
          Refresh
        </button>
      </div>

      ${props.lastError
        ? html`
            <div class="error-text" style="padding: 12px; background: var(--error-bg); border-radius: 4px; margin-bottom: 16px;">
              ${props.lastError}
            </div>
          `
        : nothing}

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
        <div>
          <h3 style="font-size: 1.1em; margin-bottom: 12px;">Guardrail Plugins</h3>
          ${props.guardrailsLoading
            ? html`<div class="muted">Loading guardrails...</div>`
            : props.guardrails.length === 0
              ? html`<div class="muted">No guardrail plugins found</div>`
              : props.guardrails.map((g) => renderGuardrailItem(g, props.onGuardrailSelect))}
        </div>

        <div>
          <h3 style="font-size: 1.1em; margin-bottom: 12px;">Details</h3>
          ${renderGuardrailDetail(props.selectedGuardrail, props.guardrailLoading)}
        </div>
      </div>

      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="font-size: 1.1em; margin: 0;">Recent Decisions</h3>
          <button
            @click=${props.onLoadLogs}
            style="padding: 6px 12px; background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 4px; cursor: pointer; font-size: 0.85em;"
          >
            ${props.logsLoading ? "Loading..." : "Refresh Logs"}
          </button>
        </div>
        ${props.logsLoading
          ? html`<div class="muted">Loading logs...</div>`
          : props.logs.length === 0
            ? html`<div class="muted">No guardrail decisions logged yet</div>`
            : html`
                <table style="width: 100%; border-collapse: collapse; font-size: 0.9em;">
                  <thead>
                    <tr style="border-bottom: 1px solid var(--border-color); text-align: left;">
                      <th style="padding: 8px;">Time</th>
                      <th style="padding: 8px;">Plugin</th>
                      <th style="padding: 8px;">Stage</th>
                      <th style="padding: 8px;">Decision</th>
                      <th style="padding: 8px;">Reason</th>
                      <th style="padding: 8px;">Correlation ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${props.logs.map(renderLogEntry)}
                  </tbody>
                </table>
              `}
      </div>
    </div>
  `;
}

