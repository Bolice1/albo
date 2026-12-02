"""Internal health and readiness endpoints (GET /internal/v1/health, GET /internal/v1/ready)."""

from __future__ import annotations

from fastapi import APIRouter, Request
from model_adapters.risk_adapter import RiskModelAdapter

from app.config import Settings
from app.contracts.health import HealthResponse, ReadyResponse
from app.logging import get_request_id

router = APIRouter(tags=["internal-health"])


@router.get("/health", response_model=HealthResponse)
async def get_health(request: Request) -> HealthResponse:
    """Return service liveness, enabled rule versions, and assistant gate state."""
    settings: Settings = request.app.state.settings
    risk_adapter: RiskModelAdapter = request.app.state.risk_adapter
    req_id = getattr(request.state, "request_id", "") or get_request_id()

    loaded_versions = risk_adapter.list_loaded_versions(
        enabled_versions=settings.enabled_rule_version_set
    )
    return HealthResponse(
        status="ok",
        service="albo-ai-services",
        loaded_rule_versions=loaded_versions,
        assistant_enabled=settings.assistant_enabled,
        request_id=req_id,
    )


@router.get("/ready", response_model=ReadyResponse)
async def get_ready(request: Request) -> ReadyResponse:
    """Return detailed readiness and privacy-preserving safety/request counters."""
    settings: Settings = request.app.state.settings
    risk_adapter: RiskModelAdapter = request.app.state.risk_adapter
    counters: dict[str, int] = dict(getattr(request.app.state, "telemetry_counters", {}))
    req_id = getattr(request.state, "request_id", "") or get_request_id()

    loaded_versions = risk_adapter.list_loaded_versions(
        enabled_versions=settings.enabled_rule_version_set
    )
    return ReadyResponse(
        status="ready",
        service="albo-ai-services",
        loaded_rule_versions=loaded_versions,
        assistant_enabled=settings.assistant_enabled,
        checkin_safety_enabled=settings.checkin_safety_enabled,
        assistant_provider=settings.ASSISTANT_PROVIDER,
        counters=counters,
        request_id=req_id,
    )
