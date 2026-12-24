"""Request/response shapes. Strict: unknown fields are rejected (no mass assignment)."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Outcome = Literal["match", "warning", "cant_confirm"]
Verdict = Literal["records_match", "warning_sign", "cant_confirm"]
VERDICT_LABEL = {"records_match": "Records match", "warning_sign": "Warning sign",
                 "cant_confirm": "Can't confirm"}
WORDING_LABEL = "Warning signs in the wording"  # shown instead of the label above when there are any


class CheckTextRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1)  # upper limits: the 32 KB body cap, then max_text_chars in the route
    store_with_consent: bool = Field(default=False, strict=True)  # nothing is stored without a real `true`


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
    maybe_symbols: list[str] = Field(default_factory=list, max_length=200)  # shares only if NSE lists them
    wording: list[dict] = Field(default_factory=list)  # {"kind", "phrases", "reason"}; shown, never judged


class Evidence(BaseModel):
    source: str
    dataset_as_of: str | None = None
    is_sample_data: bool = False
    record: dict | None = None


class ClaimResult(BaseModel):
    claim_type: Literal["sebi_registration", "adviser_name", "listed_share", "contact_details"]
    claimed: str
    in_message: list[str] = Field(default_factory=list)  # what the message says, value by value; never stored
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
    wording: list[dict] = Field(default_factory=list)  # common scam phrases; not part of the verdict; the phrases are never stored
    not_checked: list[str]
    data_notice: str | None = None
    disclaimer: str
    extracted_by: Literal["rules", "vision_model"]
    stored: dict | None = None
    save_failed: bool = False  # asked to save it, but that didn't work; the answer itself still stands
