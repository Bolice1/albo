"""Unit, contract, and privacy/safety tests for regional preventive advisory fusion (ADR-021)."""

from __future__ import annotations

from app.config import Settings
from app.main import create_app
from app.safety.output_guard import detect_output_violations
from fastapi.testclient import TestClient

_TEST_INTERNAL_TOKEN = "example_placeholder_internal_service_token_regional_test"  # ggignore


def _make_client(*, enabled: bool = True, min_k: int = 5) -> TestClient:
    settings = Settings(
        ENVIRONMENT="test",
        INTERNAL_SERVICE_TOKEN=_TEST_INTERNAL_TOKEN,
        REGIONAL_ADVISORIES_ENABLED=enabled,
        K_ANONYMITY_MIN_CONTRIBUTORS=min_k,
    )
    return TestClient(create_app(settings))


def test_regional_advisories_disabled_by_default_circuit_breaker() -> None:
    client = _make_client(enabled=False)
    res = client.post(
        "/internal/v1/regional/advisories/evaluate",
        headers={"X-Internal-Service-Token": _TEST_INTERNAL_TOKEN},
        json={
            "request_id": "req-reg-disabled",
            "evaluated_at": "2026-12-14T08:00:00Z",
            "areas": [
                {
                    "area_code": "RW-01-GASABO",
                    "area_name": "Gasabo District, Kigali",
                    "distinct_contributor_count": 12,
                }
            ],
        },
    )
    assert res.status_code == 503
    assert res.json()["error"]["code"] == "FEATURE_DISABLED"


def test_regional_advisories_enforces_k_anonymity_suppression_and_cannot_weaken_floor() -> None:
    client = _make_client(enabled=True, min_k=6)
    res = client.post(
        "/internal/v1/regional/advisories/evaluate",
        headers={"X-Internal-Service-Token": _TEST_INTERNAL_TOKEN},
        json={
            "request_id": "req-reg-kanon",
            "evaluated_at": "2026-12-14T08:00:00Z",
            # Attempt to pass lower k=3 than configured min_k=6 -> floor must remain 6!
            "k_anonymity_threshold": 3,
            "areas": [
                {
                    "area_code": "RW-05-HUYE",
                    "area_name": "Huye District, Southern Province",
                    "distinct_contributor_count": 5,
                    "citizen_elevated_signal_count": 4,
                    "provider_institution_case_count": 18,
                    "domain_case_counts": {"malaria_vector_borne": 18},
                    "environment": {"rainfall_mm": 42.0, "humidity_pct": 85.0},
                },
                {
                    "area_code": "RW-01-GASABO",
                    "area_name": "Gasabo District, Kigali",
                    "distinct_contributor_count": 9,
                    "citizen_elevated_signal_count": 4,
                    "provider_institution_case_count": 15,
                    "domain_case_counts": {"respiratory_air_quality": 15},
                    "environment": {"aqi": 158.0, "pm25_ug_m3": 61.5},
                },
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["k_anonymity_threshold"] == 6
    assert body["rule_model_version"] == "regional-fusion-v0.1.0-draft"

    huye = next(item for item in body["advisories"] if item["area_code"] == "RW-05-HUYE")
    assert huye["suppressed"] is True
    assert huye["advisory_level"] is None
    assert huye["condition_domain"] is None
    assert huye["citizen_signal_summary"] is None
    assert huye["provider_institution_count"] is None
    assert huye["environmental_driver"] is None
    assert huye["precautions"] == []

    gasabo = next(item for item in body["advisories"] if item["area_code"] == "RW-01-GASABO")
    assert gasabo["suppressed"] is False
    assert gasabo["advisory_level"] == "elevated"
    assert gasabo["condition_domain"] == "respiratory_air_quality"
    assert gasabo["provider_institution_count"] == 15
    assert gasabo["environmental_driver"] is not None
    assert "AQI" in gasabo["environmental_driver"]
    assert len(gasabo["precautions"]) == 3

    # Verify zero OutputGuard diagnostic/prescription/contact violations in generated advisory text
    for text_piece in [
        gasabo["headline"],
        gasabo["citizen_signal_summary"],
        gasabo["environmental_driver"],
        gasabo["disclaimer"],
        *gasabo["precautions"],
    ]:
        assert detect_output_violations(text_piece) == ()


def test_regional_advisories_rejects_unapproved_pii_fields_without_echoing_values() -> None:
    client = _make_client(enabled=True, min_k=5)
    sensitive_name = "SENSITIVE_SYNTHETIC_PATIENT_NAME_DO_NOT_ECHO"
    res = client.post(
        "/internal/v1/regional/advisories/evaluate",
        headers={"X-Internal-Service-Token": _TEST_INTERNAL_TOKEN},
        json={
            "request_id": "req-reg-pii",
            "evaluated_at": "2026-12-14T08:00:00Z",
            "areas": [
                {
                    "area_code": "RW-01-GASABO",
                    "area_name": "Gasabo District",
                    "distinct_contributor_count": 8,
                    "patient_names": [sensitive_name],
                }
            ],
        },
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"
    assert sensitive_name not in res.text
