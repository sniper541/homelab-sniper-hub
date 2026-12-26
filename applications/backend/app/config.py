from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    app_name: str = "Sniper Hub"
    database_url: str = "sqlite:////data/hub.db"
    oidc_issuer: str = ""
    oidc_audience: str = "sniper-hub"

settings = Settings()
