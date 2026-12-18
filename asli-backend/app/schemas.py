"""Request/response shapes. Strict: unknown fields are rejected (no mass assignment)."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Outcome = Literal["match", "warning", "cant_confirm"]
Verdict = Literal["records_match", "warning_sign", "cant_confirm"]
VERDICT_LABEL = {"records_match": "Records match", "warning_sign": "Warning sign",
                 "cant_confirm": "Can't confirm"}


class CheckTextRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=20000)
    store_with_consent: bool = False  # default: nothing is stored


class Claims(BaseModel):
    """What the tip claims. Filled by regex (text) or by the optional vision extractor."""
    model_config = ConfigDict(extra="forbid")
    sebi_reg_nos: list[str] = Field(default_factory=list, max_length=5)
    adviser_names: list[str] = Field(default_factory=list, max_length=3)
    shares: list[dict] = Field(default_factory=list, max_length=5)   # {"symbol": str, "exchange": "NSE"|"BSE"|None}
    phones: list[str] = Field(default_factory=list, max_length=5)
    emails: list[str] = Field(default_factory=list, max_length=5)
    domains: list[str] = Field(default_factory=list, max_length=5)
    upi_ids: list[str] = Field(default_factory=list, max_length=5)


class Evidence(BaseModel):
    source: str
    dataset_as_of: str | None = None
    is_sample_data: bool = False
    record: dict | None = None


class ClaimResult(BaseModel):
    claim_type: Literal["sebi_registration", "adviser_name", "listed_share", "contact_details"]
    claimed: str
    outcome: Outcome
    reason_code: str
    explanation: str
    limits: str
    evidence: Evidence | None = None


class CheckResponse(BaseModel):
    verdict: Verdict
    verdict_label: str
    summary: str
    results: list[ClaimResult]
    contradictions: list[str] = Field(default_factory=list)
    upi_signals: list[dict] = Field(default_factory=list)
    not_checked: list[str]
    data_notice: str | None = None
    disclaimer: str
    extracted_by: Literal["rules", "vision_model"]
    stored: dict | None = None
