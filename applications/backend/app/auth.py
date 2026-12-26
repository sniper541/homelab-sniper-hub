import jwt
from functools import lru_cache
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.config import settings

security = HTTPBearer(auto_error=False)

@lru_cache
def jwks_client():
    return jwt.PyJWKClient(
        settings.oidc_issuer.rstrip("/")
        + "/protocol/openid-connect/certs",
        timeout=5,
    )

def current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if not settings.oidc_issuer:
        raise HTTPException(503, "Authentication not configured")

    if not credentials:
        raise HTTPException(401, "Authentication required")

    try:
        token = credentials.credentials
        key = jwks_client().get_signing_key_from_jwt(token)

        payload = jwt.decode(
            token,
            key.key,
            algorithms=["RS256"],
            audience=settings.oidc_audience,
            issuer=settings.oidc_issuer,
            options={"require": ["exp", "sub", "iss", "aud"]},
        )

        return payload["sub"]

    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid access token")
