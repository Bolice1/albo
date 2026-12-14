"""Deterministic k-anonymity-enforced regional preventive advisory fusion (ADR-021, FR-041)."""

from __future__ import annotations

from typing import Final

from app.contracts.regional_advisories import (
    AreaAggregateSignal,
    AreaEnvironmentSummary,
    AreaPreventiveAdvisoryItem,
    PreventiveConditionDomain,
    RegionalAdvisoryEvaluateRequest,
    RegionalAdvisoryEvaluateResponse,
    RegionalAdvisoryLevel,
)
from app.safety.output_guard import verify_and_sanitize_output

REGIONAL_FUSION_RULE_VERSION: Final[str] = "regional-fusion-v0.1.0-draft"
REGIONAL_NON_DIAGNOSTIC_DISCLAIMER: Final[str] = (
    "Preventive area advisory based on de-identified community aggregates and regional "
    "environmental observations. Not a medical diagnosis and not an official Ministry of Health "
    "or Rwanda Biomedical Centre outbreak declaration."
)
SUPPRESSED_AREA_HEADLINE: Final[str] = (
    "Area signal suppressed to protect community privacy until minimum contributor threshold is met."
)

_DOMAIN_ORDER: Final[tuple[PreventiveConditionDomain, ...]] = (
    "respiratory_air_quality",
    "malaria_vector_borne",
    "water_hygiene",
    "lifestyle_ncd",
)

_DOMAIN_PRECAUTIONS: Final[dict[PreventiveConditionDomain, tuple[str, ...]]] = {
    "respiratory_air_quality": (
        "Limit prolonged strenuous outdoor exercise when air quality is hazy or smoke levels rise.",
        "Improve indoor kitchen ventilation and minimize exposure to solid-fuel or roadside smoke.",
        "Seek guidance from a verified local health facility if persistent cough or breathing discomfort develops.",
    ),
    "malaria_vector_borne": (
        "Sleep under an insecticide-treated bed net every night and check nets for tears.",
        "Clear standing water around household containers, drains, and yards after rainfall.",
        "Visit a verified local health facility promptly for fever testing rather than self-medicating.",
    ),
    "water_hygiene": (
        "Use boiled, filtered, or safely treated drinking water, especially after heavy rain.",
        "Wash hands thoroughly with soap and clean water before meals and after sanitation use.",
        "Keep stored household drinking water covered in clean containers.",
    ),
    "lifestyle_ncd": (
        "Aim for at least 150 minutes of moderate physical activity across the week.",
        "Include daily servings of fruits and vegetables, adequate hydration, and consistent sleep.",
        "Consider routine preventive wellness screening at a verified local health facility.",
    ),
}

_DOMAIN_HEADLINES: Final[dict[tuple[PreventiveConditionDomain, RegionalAdvisoryLevel], str]] = {
    (
        "respiratory_air_quality",
        "elevated",
    ): "Elevated respiratory & air-quality preventive advisory",
    ("respiratory_air_quality", "watch"): "Seasonal air-quality & respiratory preventive watch",
    ("respiratory_air_quality", "routine"): "Routine air-quality & respiratory preventive guidance",
    ("malaria_vector_borne", "elevated"): "Elevated mosquito & vector-exposure preventive advisory",
    ("malaria_vector_borne", "watch"): "Post-rainfall vector-exposure preventive watch",
    ("malaria_vector_borne", "routine"): "Routine mosquito & vector-prevention guidance",
    ("water_hygiene", "elevated"): "Elevated safe-water & hygiene preventive advisory",
    ("water_hygiene", "watch"): "Seasonal safe-water & handwashing preventive watch",
    ("water_hygiene", "routine"): "Routine safe-water & household hygiene guidance",
    ("lifestyle_ncd", "elevated"): "Elevated community lifestyle & wellness check reminder",
    ("lifestyle_ncd", "watch"): "Community preventive lifestyle & activity watch",
    ("lifestyle_ncd", "routine"): "Routine community preventive wellness baseline",
}


def _sanitize_text(text: str) -> str:
    guarded = verify_and_sanitize_output(text)
    return guarded.sanitized_text


def _detect_environmental_driver(
    env: AreaEnvironmentSummary,
) -> tuple[PreventiveConditionDomain | None, str | None, int]:
    """Return (amplified_domain, driver_summary, amplifier_points) from regional weather/AQI."""
    if (env.aqi is not None and env.aqi >= 100.0) or (
        env.pm25_ug_m3 is not None and env.pm25_ug_m3 >= 35.0
    ):
        parts: list[str] = []
        if env.aqi is not None:
            parts.append(f"AQI {round(env.aqi)}")
        if env.pm25_ug_m3 is not None:
            parts.append(f"PM2.5 {round(env.pm25_ug_m3, 1)} ug/m3")
        pts = 2 if (env.aqi or 0.0) >= 150.0 or (env.pm25_ug_m3 or 0.0) >= 55.0 else 1
        return (
            "respiratory_air_quality",
            _sanitize_text(f"Elevated particulate conditions ({', '.join(parts)})"),
            pts,
        )

    if env.rainfall_mm is not None and env.rainfall_mm >= 15.0:
        humidity_note = (
            f" and {round(env.humidity_pct)}% humidity"
            if env.humidity_pct is not None and env.humidity_pct >= 75.0
            else ""
        )
        pts = 2 if env.rainfall_mm >= 30.0 else 1
        return (
            "malaria_vector_borne",
            _sanitize_text(
                f"Recent rainfall ({round(env.rainfall_mm, 1)} mm{humidity_note}) increasing standing-water risk"
            ),
            pts,
        )

    if env.temperature_c is not None:
        return (
            None,
            _sanitize_text(f"Regional ambient temperature {round(env.temperature_c, 1)} C"),
            0,
        )

    return (None, None, 0)


def _select_dominant_domain(
    area: AreaAggregateSignal,
    env_domain: PreventiveConditionDomain | None,
) -> PreventiveConditionDomain:
    best_domain: PreventiveConditionDomain | None = None
    best_count = 0
    for domain in _DOMAIN_ORDER:
        count = max(0, int(area.domain_case_counts.get(domain, 0)))
        if count > best_count:
            best_count = count
            best_domain = domain
    if best_domain is not None:
        return best_domain
    if env_domain is not None:
        return env_domain
    return "lifestyle_ncd"


def _evaluate_single_area(
    area: AreaAggregateSignal,
    *,
    k_threshold: int,
    evaluated_at: str,
) -> AreaPreventiveAdvisoryItem:
    if area.distinct_contributor_count < k_threshold:
        return AreaPreventiveAdvisoryItem(
            area_code=area.area_code,
            area_name=area.area_name,
            suppressed=True,
            advisory_level=None,
            condition_domain=None,
            headline=_sanitize_text(SUPPRESSED_AREA_HEADLINE),
            citizen_signal_summary=None,
            provider_institution_count=None,
            environmental_driver=None,
            precautions=[],
            rule_model_version=REGIONAL_FUSION_RULE_VERSION,
            disclaimer=_sanitize_text(REGIONAL_NON_DIAGNOSTIC_DISCLAIMER),
            updated_at=evaluated_at,
        )

    env_domain, env_driver, env_points = _detect_environmental_driver(area.environment)
    dominant_domain = _select_dominant_domain(area, env_domain)
    domain_cases = max(
        int(area.domain_case_counts.get(dominant_domain, 0)),
        area.provider_institution_case_count,
    )

    amplifier = env_points if env_domain in (None, dominant_domain) else max(0, env_points - 1)
    composite_points = (
        (3 if domain_cases >= 14 else 2 if domain_cases >= 7 else 1 if domain_cases >= 3 else 0)
        + (
            2
            if area.citizen_elevated_signal_count >= 6
            else 1
            if area.citizen_elevated_signal_count >= 3
            else 0
        )
        + amplifier
    )

    if composite_points >= 4 or domain_cases >= 14:
        level: RegionalAdvisoryLevel = "elevated"
    elif composite_points >= 2 or domain_cases >= 5 or env_points >= 1:
        level = "watch"
    else:
        level = "routine"

    citizen_summary = _sanitize_text(
        f"Aggregated across {area.distinct_contributor_count} de-identified community and clinic contributors"
        + (
            f" ({area.citizen_elevated_signal_count} elevated self-reported exposure signals)."
            if area.citizen_elevated_signal_count > 0
            else "."
        )
    )
    headline = _sanitize_text(_DOMAIN_HEADLINES[(dominant_domain, level)])
    precautions = [_sanitize_text(item) for item in _DOMAIN_PRECAUTIONS[dominant_domain]]

    return AreaPreventiveAdvisoryItem(
        area_code=area.area_code,
        area_name=area.area_name,
        suppressed=False,
        advisory_level=level,
        condition_domain=dominant_domain,
        headline=headline,
        citizen_signal_summary=citizen_summary,
        provider_institution_count=area.provider_institution_case_count,
        environmental_driver=env_driver,
        precautions=precautions,
        rule_model_version=REGIONAL_FUSION_RULE_VERSION,
        disclaimer=_sanitize_text(REGIONAL_NON_DIAGNOSTIC_DISCLAIMER),
        updated_at=evaluated_at,
    )


def evaluate_regional_advisories(
    payload: RegionalAdvisoryEvaluateRequest,
    *,
    min_k_threshold: int = 5,
) -> RegionalAdvisoryEvaluateResponse:
    """Evaluate area preventive advisories with strict k-anonymity floor enforcement."""
    requested_k = (
        payload.k_anonymity_threshold
        if payload.k_anonymity_threshold is not None
        else min_k_threshold
    )
    effective_k = max(requested_k, min_k_threshold, 3)

    items = [
        _evaluate_single_area(
            area,
            k_threshold=effective_k,
            evaluated_at=payload.evaluated_at,
        )
        for area in payload.areas
    ]

    return RegionalAdvisoryEvaluateResponse(
        request_id=payload.request_id,
        k_anonymity_threshold=effective_k,
        rule_model_version=REGIONAL_FUSION_RULE_VERSION,
        advisories=items,
    )
