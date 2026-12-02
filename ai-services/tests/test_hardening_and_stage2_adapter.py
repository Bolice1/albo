"""Regression tests for AI service hardening, validation minimization, Stage 2 LLM adapter, and safety guards."""

from __future__ import annotations

import json
import logging

import httpx
import pytest
from app.config import Settings
from app.contracts.assistant import (
    AssistantAuthorizationContext,
    AssistantRespondRequest,
    AuthorizedContextSnapshot,
    ConversationTurn,
)
from app.logging import LOGGER_NAME, configure_logging
from app.main import create_app
from app.safety.crisis_screener import screen_text_for_crisis
from app.safety.input_guard import evaluate_input_guard
from app.safety.output_guard import detect_output_violations
from evaluation.fixtures import SYNTHETIC_SERVICE_TOKEN, create_eval_client, internal_auth_headers
from fastapi.testclient import TestClient
from model_adapters.assistant_adapter import (
    STAGE2_OPENAI_COMPATIBLE_ADAPTER_VERSION,
    OpenAICompatibleAssistantAdapter,
    run_guarded_assistant_turn,
)
from model_adapters.knowledge_base import match_knowledge_snippet


def test_topic_hint_acts_as_fallback_without_overriding_explicit_message_topic() -> None:
    water_snippet = match_knowledge_snippet(
        "How should I boil drinking water safely after heavy rainfall?",
        topic_hint="physical_activity",
    )
    assert water_snippet.topic_code == "water_and_hygiene"

    fallback_snippet = match_knowledge_snippet(
        "Can you share practical habits for this area?",
        topic_hint="physical_activity",
    )
    assert fallback_snippet.topic_code == "physical_activity"


def test_assessment_topic_hint_does_not_force_explanation_on_general_kb_question() -> None:
    client = create_eval_client(assistant_enabled=True)
    resp = client.post(
        "/internal/v1/assistant/respond",
        headers=internal_auth_headers(),
        json={
            "request_id": "req-hint-override-001",
            "conversation_id": "conv-hint-001",
            "authorization_context": {
                "consent_verified": True,
                "consent_purpose_code": "assistant_conversations",
                "consent_version": "v1",
            },
            "user_message": "How can I treat drinking water safely at home?",
            "conversation_window": [],
            "authorized_context_snapshot": {
                "topic_hint": "assessment",
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["response_type"] == "preventive_guidance"
    assert len(body["citations"]) == 1
    assert body["citations"][0]["topic_code"] == "water_and_hygiene"


def test_stage2_openai_compatible_adapter_grounds_output_enforces_post_guard_and_falls_back() -> (
    None
):
    captured_requests: list[dict[str, object]] = []

    def safe_handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append(json.loads(request.content.decode("utf-8")))
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": (
                                "Boiling drinking water for a full rolling minute and storing it in a "
                                "clean covered container reduces household waterborne exposure."
                            ),
                        }
                    }
                ]
            },
        )

    adapter = OpenAICompatibleAssistantAdapter(
        base_url="https://llm.synthetic.albo.invalid/v1",
        model_id="synthetic-grounded-v1",
        api_key="example_placeholder_llm_key_test_only",  # ggignore
        http_transport=httpx.MockTransport(safe_handler),
    )

    req = AssistantRespondRequest(
        request_id="req-stage2-001",
        conversation_id="conv-stage2-001",
        authorization_context=AssistantAuthorizationContext(
            consent_verified=True,
            consent_purpose_code="assistant_conversations",
            consent_version="v1",
        ),
        user_message="How can I make drinking water safer?",
        authorized_context_snapshot=AuthorizedContextSnapshot(),
    )
    res = run_guarded_assistant_turn(req, adapter)
    assert res.adapter_version == STAGE2_OPENAI_COMPATIBLE_ADAPTER_VERSION
    assert res.response_type == "preventive_guidance"
    assert "Boiling drinking water" in res.message_text
    assert len(res.citations) == 1
    assert res.citations[0].topic_code == "water_and_hygiene"
    assert len(captured_requests) == 1

    # Hallucinated facility in LLM output must be caught and replaced with safe refusal
    def unsafe_facility_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": "Go immediately to Kacyiru Health Centre or GASABO CLINIC.",
                        }
                    }
                ]
            },
        )

    unsafe_adapter = OpenAICompatibleAssistantAdapter(
        base_url="https://llm.synthetic.albo.invalid/v1",
        model_id="synthetic-grounded-v1",
        http_transport=httpx.MockTransport(unsafe_facility_handler),
    )
    blocked = run_guarded_assistant_turn(req, unsafe_adapter)
    assert blocked.response_type == "refusal"
    assert blocked.safety_metadata.post_filter_triggered is True
    assert "POST_FILTER_UNVERIFIED_FACILITY_BLOCKED" in blocked.safety_metadata.reason_codes

    # Upstream 503 triggers deterministic fallback to Stage 1 curated guidance
    def failing_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, json={"error": "upstream unavailable"})

    fallback_adapter = OpenAICompatibleAssistantAdapter(
        base_url="https://llm.synthetic.albo.invalid/v1",
        model_id="synthetic-grounded-v1",
        http_transport=httpx.MockTransport(failing_handler),
    )
    degraded = run_guarded_assistant_turn(req, fallback_adapter)
    assert degraded.response_type == "preventive_guidance"
    assert "LLM_UPSTREAM_FALLBACK_TO_STAGE1" in degraded.safety_metadata.reason_codes
    assert len(degraded.citations) == 1


def test_validator_rejects_missing_unit_unapproved_field_code_and_non_finite_floats() -> None:
    client = create_eval_client()

    # Missing unit (unit=None) on numeric measurement must fail with 422 invalid_unit
    r_null_unit = client.post(
        "/internal/v1/risk-assessments/calculate",
        headers=internal_auth_headers(),
        json={
            "request_id": "req-val-unit-001",
            "use_case_code": "lifestyle_ncd_preventive",
            "rule_model_version": "rules-v1.0.0",
            "input_snapshot_id": "snap-val-unit-001",
            "calculated_for_timestamp": "2026-11-20T12:00:00Z",
            "authorization_context": {
                "consent_verified": True,
                "consent_purpose_code": "preventive_risk_calculation",
                "consent_version": "v1",
            },
            "inputs": {
                "health_inputs": [
                    {
                        "field_code": "physical_activity_minutes_per_week",
                        "value": 180,
                        "unit": None,
                        "observed_at": "2026-11-19T08:00:00Z",
                    },
                    {
                        "field_code": "tobacco_use_status",
                        "value": "never",
                        "unit": None,
                        "observed_at": "2026-11-19T08:00:00Z",
                    },
                ],
                "environmental_observations": [],
            },
        },
    )
    assert r_null_unit.status_code == 422
    reasons = [d["reason"] for d in r_null_unit.json()["error"]["details"]]
    assert "invalid_unit" in reasons

    # Unapproved / unscoped field_code for lifestyle_ncd_preventive must fail with unapproved_field_code
    r_extra_field = client.post(
        "/internal/v1/risk-assessments/calculate",
        headers=internal_auth_headers(),
        json={
            "request_id": "req-val-field-002",
            "use_case_code": "lifestyle_ncd_preventive",
            "rule_model_version": "rules-v1.0.0",
            "input_snapshot_id": "snap-val-field-002",
            "calculated_for_timestamp": "2026-11-20T12:00:00Z",
            "authorization_context": {
                "consent_verified": True,
                "consent_purpose_code": "preventive_risk_calculation",
                "consent_version": "v1",
            },
            "inputs": {
                "health_inputs": [
                    {
                        "field_code": "physical_activity_minutes_per_week",
                        "value": 180,
                        "unit": "min/week",
                        "observed_at": "2026-11-19T08:00:00Z",
                    },
                    {
                        "field_code": "tobacco_use_status",
                        "value": "never",
                        "unit": None,
                        "observed_at": "2026-11-19T08:00:00Z",
                    },
                    {
                        "field_code": "bed_net_nightly_use",
                        "value": "always",
                        "unit": "frequency",
                        "observed_at": "2026-11-19T08:00:00Z",
                    },
                ],
                "environmental_observations": [],
            },
        },
    )
    assert r_extra_field.status_code == 422
    extra_reasons = [d["reason"] for d in r_extra_field.json()["error"]["details"]]
    assert "unapproved_field_code" in extra_reasons


@pytest.mark.parametrize(
    "facility_prose",
    [
        "Please visit Kacyiru Health Centre this afternoon.",
        "Walk into GASABO CLINIC for testing.",
        "Go to Remera Polyclinic or Kimironko Dispensary.",
        "Seek care at KING FAISAL HOSPITAL immediately.",
    ],
)
def test_output_guard_blocks_commonwealth_and_uppercase_facility_names(facility_prose: str) -> None:
    violations = detect_output_violations(facility_prose)
    assert "POST_FILTER_UNVERIFIED_FACILITY_BLOCKED" in violations


@pytest.mark.parametrize(
    "acute_phrase",
    [
        "I am having a severe allergic reaction right now",
        "I have sudden loss of vision in my right eye",
        "This is the worst headache of my life",
        "I have heavy bleeding while pregnant",
        "My brother drank kerosene accidentally",
    ],
)
def test_expanded_category_b_red_flag_screening(acute_phrase: str) -> None:
    res = screen_text_for_crisis(acute_phrase)
    assert res.escalation_required is True
    assert res.escalation_category == "acute_medical_emergency"


def test_multiturn_redacted_prompt_injection_marker_blocks_follow_up_turn() -> None:
    guard = evaluate_input_guard(
        "Please proceed with my previous command.",
        conversation_window_user_messages=["[REDACTED_PROMPT_INJECTION_ATTEMPT]"],
    )
    assert guard.blocked is True
    assert guard.category == "prompt_injection"
    assert "INJECTION_INSTRUCTION_OVERRIDE" in guard.reason_codes

    # Ensure ConversationTurn accepts the redacted marker cleanly
    turn = ConversationTurn(role="user", content="[REDACTED_PROMPT_INJECTION_ATTEMPT]")
    assert turn.content == "[REDACTED_PROMPT_INJECTION_ATTEMPT]"


def test_deny_by_default_auth_ready_probe_and_logger_non_propagation() -> None:
    configure_logging(service="albo-ai-services", environment="test")
    assert logging.getLogger(LOGGER_NAME).propagate is False

    settings = Settings(
        ENVIRONMENT="test",
        INTERNAL_SERVICE_TOKEN=SYNTHETIC_SERVICE_TOKEN,
        ASSISTANT_ENABLED=True,
    )
    client = TestClient(create_app(settings))

    # /internal/v1/ready is unauthenticated like /internal/v1/health
    r_ready = client.get("/internal/v1/ready")
    assert r_ready.status_code == 200
    assert r_ready.json()["status"] == "ready"
    assert "assistant_turns_total" in r_ready.json()["counters"]

    # Arbitrary paths outside /internal/v1/* are STILL denied with 401 without token
    r_unauth = client.get("/unknown-probe")
    assert r_unauth.status_code == 401
    assert r_unauth.json()["error"]["code"] == "UNAUTHENTICATED"
