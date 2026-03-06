import json

import redis.asyncio as redis
from webauthn import (
    generate_registration_options,
    verify_registration_response,
    generate_authentication_options,
    verify_authentication_response,
    options_to_json,
)
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    UserVerificationRequirement,
    ResidentKeyRequirement,
    PublicKeyCredentialDescriptor,
)
from webauthn.helpers.cose import COSEAlgorithmIdentifier

from app.config import settings

redis_client = redis.from_url(settings.redis_url)
CHALLENGE_TTL = 300


async def create_registration_options(user_id: str, username: str, display_name: str) -> dict:
    options = generate_registration_options(
        rp_id=settings.rp_id,
        rp_name=settings.rp_name,
        user_id=user_id.encode(),
        user_name=username,
        user_display_name=display_name,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.PREFERRED,
            user_verification=UserVerificationRequirement.PREFERRED,
        ),
        supported_pub_key_algs=[
            COSEAlgorithmIdentifier.ECDSA_SHA_256,
            COSEAlgorithmIdentifier.RSASSA_PKCS1_v1_5_SHA_256,
        ],
    )
    options_json = json.loads(options_to_json(options))
    await redis_client.setex(f"webauthn:reg:{username}", CHALLENGE_TTL, options.challenge)
    return options_json


async def verify_registration(username: str, credential: dict) -> tuple[bytes, bytes, int]:
    stored_challenge = await redis_client.get(f"webauthn:reg:{username}")
    if not stored_challenge:
        raise ValueError("Registration challenge expired")

    verification = verify_registration_response(
        credential=credential,
        expected_challenge=stored_challenge,
        expected_rp_id=settings.rp_id,
        expected_origin=settings.rp_origin,
    )
    await redis_client.delete(f"webauthn:reg:{username}")
    return (
        verification.credential_id,
        verification.credential_public_key,
        verification.sign_count,
    )


async def create_authentication_options(username: str, credential_id: bytes) -> dict:
    options = generate_authentication_options(
        rp_id=settings.rp_id,
        allow_credentials=[
            PublicKeyCredentialDescriptor(id=credential_id),
        ],
        user_verification=UserVerificationRequirement.PREFERRED,
    )
    options_json = json.loads(options_to_json(options))
    await redis_client.setex(f"webauthn:auth:{username}", CHALLENGE_TTL, options.challenge)
    return options_json


async def verify_authentication(
    username: str, credential: dict, credential_id: bytes, public_key: bytes, sign_count: int
) -> int:
    stored_challenge = await redis_client.get(f"webauthn:auth:{username}")
    if not stored_challenge:
        raise ValueError("Authentication challenge expired")

    verification = verify_authentication_response(
        credential=credential,
        expected_challenge=stored_challenge,
        expected_rp_id=settings.rp_id,
        expected_origin=settings.rp_origin,
        credential_public_key=public_key,
        credential_current_sign_count=sign_count,
    )
    await redis_client.delete(f"webauthn:auth:{username}")
    return verification.new_sign_count
