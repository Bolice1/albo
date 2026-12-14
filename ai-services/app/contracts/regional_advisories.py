"""Strict contracts for de-identified regional preventive advisory fusion (ADR-021, FR-041)."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.contracts.common import StrictContractModel

PreventiveConditionDomain = Literal[
    "respiratory_air_quality",
    "malaria_vector_borne",
    "water_hygiene",
    "lifestyle_ncd",
]

RegionalAdvisoryLevel = Literal["routine", "watch", "elevated"]


class AreaEnvironmentSummary(StrictContractModel):
    """Latest area-level meteorological and air-quality summary (no precise coordinates)."""

    temperature_c: float | None = Field(default=None, ge=-30.0, le=60.0)
    humidity_pct: float | None = Field(default=None, ge=0.0, le=100.0)
    rainfall_mm: float | None = Field(default=None, ge=0.0, le=1000.0)
    aqi: float | None = Field(default=None, ge=0.0, le=500.0)
    pm25_ug_m3: float | None = Field(default=None, ge=0.0, le=1000.0)


class AreaAggregateSignal(StrictContractModel):
    """De-identified area aggregate input — strictly forbids user IDs or raw health records."""

    area_code: str = Field(min_length=2, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    area_name: str = Field(min_length=2, max_length=120)
    distinct_contributor_count: int = Field(ge=0, le=10_000_000)
    citizen_elevated_signal_count: int = Field(default=0, ge=0, le=10_000_000)
    provider_institution_case_count: int = Field(default=0, ge=0, le=10_000_000)
    domain_case_counts: dict[PreventiveConditionDomain, int] = Field(default_factory=dict)
    environment: AreaEnvironmentSummary = Field(default_factory=AreaEnvironmentSummary)


class RegionalAdvisoryEvaluateRequest(StrictContractModel):
    """Internal request to evaluate k-anonymity-enforced regional preventive advisories."""

    request_id: str = Field(min_length=1, max_length=128)
    evaluated_at: str = Field(min_length=10, max_length=64)
    k_anonymity_threshold: int | None = Field(default=None, ge=3, le=100)
    areas: list[AreaAggregateSignal] = Field(min_length=1, max_length=64)


class AreaPreventiveAdvisoryItem(StrictContractModel):
    """Single area preventive advisory output with strict k-anonymity suppression."""

    area_code: str
    area_name: str
    suppressed: bool
    advisory_level: RegionalAdvisoryLevel | None
    condition_domain: PreventiveConditionDomain | None
    headline: str
    citizen_signal_summary: str | None
    provider_institution_count: int | None
    environmental_driver: str | None
    precautions: list[str]
    rule_model_version: str
    disclaimer: str
    updated_at: str


class RegionalAdvisoryEvaluateResponse(StrictContractModel):
    """Response containing evaluated de-identified area preventive advisories."""

    request_id: str
    k_anonymity_threshold: int
    rule_model_version: str
    advisories: list[AreaPreventiveAdvisoryItem]
