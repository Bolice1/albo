"""Internal regional preventive advisory fusion endpoint (POST /internal/v1/regional/advisories/evaluate)."""

from __future__ import annotations

from fastapi import APIRouter, Request
from risk_engine.regional_fusion import evaluate_regional_advisories

from app.config import Settings
from app.contracts.regional_advisories import (
    RegionalAdvisoryEvaluateRequest,
    RegionalAdvisoryEvaluateResponse,
)
from app.errors import DomainError
from app.logging import StructuredLogger, get_request_id

router = APIRouter(tags=["internal-regional-advisories"])


@router.post("/regional/advisories/evaluate", response_model=RegionalAdvisoryEvaluateResponse)
async def evaluate_regional_advisories_route(
    payload: RegionalAdvisoryEvaluateRequest,
    request: Request,
) -> RegionalAdvisoryEvaluateResponse:
    """Evaluate k-anonymity-enforced area preventive advisories gated by REGIONAL_ADVISORIES_ENABLED."""
    settings: Settings = request.app.state.settings
    logger: StructuredLogger = request.app.state.logger
    req_id = getattr(request.state, "request_id", "") or get_request_id()

    if not settings.regional_advisories_enabled:
        raise DomainError(
            status_code=503,
            code="FEATURE_DISABLED",
            message="Regional preventive advisory fusion is currently disabled by platform governance.",
        )

    response = evaluate_regional_advisories(
        payload,
        min_k_threshold=settings.k_anonymity_min_contributors,
    )

    counters: dict[str, int] | None = getattr(request.app.state, "telemetry_counters", None)
    if counters is not None:
        counters["regional_advisory_evaluations_total"] = (
            counters.get("regional_advisory_evaluations_total", 0) + 1
        )

    suppressed_count = sum(1 for item in response.advisories if item.suppressed)
    logger.info(
        "regional_advisories_evaluated",
        request_id=req_id,
        rule_model_version=response.rule_model_version,
        areas_evaluated=len(response.advisories),
        areas_suppressed=suppressed_count,
    )
    return response
