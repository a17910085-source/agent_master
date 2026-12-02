from src.utils.jwt_utils import encode_jwt, verify_jwt

import pytest


def test_encode_jwt():
    payload = {"id": 123, "username": "leifengyang"}
    token = encode_jwt(payload)
    print(f"token: {token}")
    assert token is not None

def test_verify_jwt():
    payload = {"sub": "123", "username": "leifengyang"}
    token = encode_jwt(payload)
    payload2 = verify_jwt(token)
    print(f"payload: {payload2}")
    assert payload2 is not None
    assert payload2["sub"] == "123"
    assert payload2["username"] == "leifengyang"

def test_my_token():
    # 使用新签发的 token，避免硬编码 token 过期导致测试随日期失效
    token = encode_jwt({"sub": "2", "ver": 0, "username": "leifengyang"})
    payload = verify_jwt(token)
    print(f"payload: {payload}")
    assert payload is not None
    assert payload["sub"] == "2"
    assert payload["ver"] == 0

