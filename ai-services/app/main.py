"""FastAPI application factory for Albo internal AI services (AI_ARCHITECTURE.md §4 & §6)."""

from __future__ import annotations

from fastapi import FastAPI
from model_adapters.assistant_adapter import (
    AssistantModelAdapter,
    OpenAICompatibleAssistantAdapter,
    TemplateGuidedAssistantAdapter,
)
from model_adapters.risk_adapter import DeterministicRuleEngineAdapter, RiskModelAdapter

from app.config import Settings, load_settings
from app.errors import register_exception_handlers
from app.logging import configure_logging
from app.middleware import (
    InternalAuthMiddleware,
    RequestIdMiddleware,
    RequestLoggingMiddleware,
)
from app.routes import build_internal_v1_router


def _build_default_assistant_adapter(settings: Settings) -> AssistantModelAdapter:
    if settings.ASSISTANT_PROVIDER == "openai_compatible":
        assert settings.LLM_API_BASE_URL is not None  # noqa: S101
        assert settings.LLM_MODEL_ID is not None  # noqa: S101
        return OpenAICompatibleAssistantAdapter(
            base_url=settings.LLM_API_BASE_URL,
            model_id=settings.LLM_MODEL_ID,
            api_key=settings.LLM_API_KEY,
            timeout_seconds=settings.LLM_TIMEOUT_SECONDS,
        )
    return TemplateGuidedAssistantAdapter()


def create_app(
    settings: Settings | None = None,
    *,
    risk_adapter: RiskModelAdapter | None = None,
    assistant_adapter: AssistantModelAdapter | None = None,
) -> FastAPI:
    """Instantiate an isolated FastAPI service with fail-fast config, auth, and redaction."""
    resolved_settings = settings if settings is not None else load_settings()
    logger = configure_logging(
        service=resolved_settings.SERVICE_NAME,
        environment=resolved_settings.ENVIRONMENT,
        level=resolved_settings.LOG_LEVEL,
    )

    app = FastAPI(
        title="Albo Internal AI Services",
        version="0.1.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )

    app.state.settings = resolved_settings
    app.state.logger = logger
    app.state.telemetry_counters = {
        "risk_calculations_total": 0,
        "checkin_screens_total": 0,
        "assistant_turns_total": 0,
        "regional_advisory_evaluations_total": 0,
        "safety_escalations_total": 0,
        "safety_refusals_total": 0,
    }
    app.state.risk_adapter = (
        risk_adapter if risk_adapter is not None else DeterministicRuleEngineAdapter()
    )
    app.state.assistant_adapter = (
        assistant_adapter
        if assistant_adapter is not None
        else _build_default_assistant_adapter(resolved_settings)
    )

    register_exception_handlers(app, logger)

    # Starlette executes user middlewares in reverse registration order (LIFO):
    # Incoming request order: RequestIdMiddleware -> RequestLoggingMiddleware -> InternalAuthMiddleware
    app.add_middleware(InternalAuthMiddleware, settings=resolved_settings, logger=logger)
    app.add_middleware(RequestLoggingMiddleware, logger=logger)
    app.add_middleware(RequestIdMiddleware)

    app.include_router(build_internal_v1_router())
    return app
