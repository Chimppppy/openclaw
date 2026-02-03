---
summary: "Guardrails Dashboard: observe and configure guardrail plugins safely"
read_when:
  - You want to monitor guardrail decisions
  - You need to inspect guardrail plugin configuration
  - You want to view guardrail logs and decisions
title: "Guardrails Dashboard"
---

# Guardrails Dashboard

The Guardrails Dashboard is an optional UI widget that allows you to observe and configure guardrail plugins safely without modifying core guardrail execution logic.

## Availability

The Guardrails Dashboard is automatically available when guardrail plugins are installed. The dashboard will show all guardrail plugins that are registered in your OpenClaw configuration.

## What It Does

The Guardrails Dashboard provides:

- **Plugin List**: View all enabled guardrail plugins with their status, priority, and stage configuration
- **Plugin Details**: Inspect individual guardrail plugin metadata, configuration schema, and registered hooks
- **Decision Logs**: View recent guardrail decisions (allow/block/warn/monitor) with timestamps and correlation IDs
- **Read-Only Configuration**: View plugin configuration without modifying runtime behavior

## Architecture

The dashboard is **purely additive** and **non-invasive**:

- ✅ Reads guardrail state from the plugin registry
- ✅ Displays logs from an in-memory collector (UI layer only)
- ✅ Never modifies guardrail execution logic
- ✅ Never hot-patches guardrail behavior
- ✅ Treats guardrails as black-box plugins

## API Endpoints

The dashboard uses three read-only gateway methods:

- `guardrails.list` - List all guardrail plugins
- `guardrails.get` - Get details for a specific guardrail plugin
- `guardrails.logs` - Get recent guardrail decision logs

All endpoints are read-only and do not modify runtime state.

## Configuration

Guardrail configuration is managed through the standard plugin configuration system:

1. Edit plugin config in `~/.openclaw/openclaw.json`
2. Use the Config tab to modify `plugins.entries.<plugin-id>.config`
3. Apply changes and restart the gateway

The dashboard displays configuration but does not provide direct editing. This ensures all changes go through the standard validation and restart flow.

## Logs

Guardrail decision logs are collected in-memory (UI layer only) and include:

- Timestamp
- Plugin ID and name
- Stage (before_request, before_tool_call, after_tool_call, after_response)
- Decision (allow, block, warn, monitor)
- Reason/rule triggered
- Correlation ID (if available)

Logs are not persisted and are cleared on gateway restart. The log buffer holds up to 1000 entries.

## Security Notes

- The dashboard is observer/configurator-only
- No assumptions about specific guardrail implementations
- All changes require gateway restart to take effect
- Guardrails continue to enforce security at runtime regardless of UI state

## Limitations

- Logs are in-memory only (not persisted)
- Configuration editing must be done through the Config tab
- Logs are cleared on gateway restart
- If no guardrail plugins are installed, the dashboard will show an empty state

