"""Uygulama ortam değişkenleri ve güvenlik ayarları."""

from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Pydantic tabanlı uygulama ayarları (.env destekli)."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    demo_mode: bool = True
    llm_enabled: bool = False
    llm_api_key: str = ""
    llm_model: str = ""
    llm_max_tokens: int = Field(default=600, ge=64, le=2000)
    allowed_origins: str = "http://localhost:5173"
    sim_seed: int = Field(default=42, ge=0, le=2_147_483_647)
    rate_limit_per_min: int = Field(default=30, ge=1, le=600)
    audit_db_path: str = Field(default=":memory:", min_length=1, max_length=260)
    # Herkese açık yayın: ziyaretçi başına oturum, otomatik yeniden başlatma, sınırlı kayıt.
    public_mode: bool = False
    static_dir: str = Field(default="", max_length=260)
    max_sessions: int = Field(default=40, ge=1, le=500)
    # Yalnızca bu başlığı kendisi yazan bir proxy arkasında açılmalıdır.
    client_ip_header: Literal["", "cf-connecting-ip"] = ""
    render_external_url: str = Field(default="", max_length=260)

    @field_validator("allowed_origins")
    @classmethod
    def reject_wildcard_origin(cls, value: str) -> str:
        """CORS wildcard (*) kullanımını güvenlik kuralı gereği reddeder."""
        origins = [item.strip() for item in value.split(",") if item.strip()]
        if not origins or "*" in origins:
            msg = "Wildcard '*' or empty ALLOWED_ORIGINS is forbidden"
            raise ValueError(msg)
        return value

    @property
    def allowed_origins_list(self) -> list[str]:
        """Virgülle ayrılmış origin listesini temizlenmiş dizi olarak döndürür."""
        origins = [item.strip() for item in self.allowed_origins.split(",") if item.strip()]
        hosted = self.render_external_url.strip().rstrip("/")
        if hosted.startswith("https://") and hosted not in origins:
            origins.append(hosted)
        return origins
