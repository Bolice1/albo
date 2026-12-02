"""Contract schemas for GET /internal/v1/health and GET /internal/v1/ready."""

from __future__ import annotations

from typing import Literal

from app.contracts.common import AssistantResponseType, StrictContractModel


class HealthResponse(StrictContractModel):
    """Liveness and readiness payload exposing loaded rule versions and assistant flag."""

    status: Literal["ok"] = "ok"
    service: Literal["albo-ai-services"] = "albo-ai-services"
    loaded_rule_versions: list[str]
    assistant_enabled: bool
    request_id: str


class ReadyResponse(StrictContractModel):
    """Detailed readiness and privacy-preserving telemetry snapshot (AI_ARCHITECTURE.md §10)."""

    status: Literal["ready"] = "ready"
    service: Literal["albo-ai-services"] = "albo-ai-services"
    loaded_rule_versions: list[str]
    assistant_enabled: bool
    checkin_safety_enabled: bool
    assistant_provider: Literal["template_stage1", "openai_compatible"]
    counters: dict[str, int]
    last_assistant_response_type: AssistantResponseType | None = None
    request_id: str
