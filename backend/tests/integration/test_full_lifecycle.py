import uuid
from datetime import datetime, timedelta, timezone
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.database import AsyncSessionLocal
from app.repositories.container_repo import container_repo


@pytest.mark.asyncio
async def test_full_platform_lifecycle():
    """
    End-to-End API Integration Test:
    1. Trader Login
    2. Search containers via multi-objective matching engine
    3. Place 10-minute atomic hold
    4. Process Razorpay test mode payment verification
    5. Verify booking confirmed
    6. Admin/Carrier updates cargo milestone status history
    7. Exchange chat messages on booking channel
    """
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Login as Trader
        login_res = await client.post(
            "/api/v1/auth/login",
            json={"email": "trader@globalexports.com", "password": "traderpassword123"},
        )
        assert login_res.status_code == 200, f"Login failed: {login_res.text}"
        trader_token = login_res.json()["access_token"]
        trader_headers = {"Authorization": f"Bearer {trader_token}"}

        # 2. Get Ports and search for containers
        ports_res = await client.get("/api/v1/ports")
        assert ports_res.status_code == 200
        ports = ports_res.json()
        origin_port = next(p for p in ports if p["code"] == "INNSA")
        dest_port = next(p for p in ports if p["code"] == "SGSIN")
        origin_id = origin_port["id"]
        dest_id = dest_port["id"]

        match_res = await client.post(
            "/api/v1/matching/search?algorithm=weighted_score",
            json={
                "origin_port_id": origin_id,
                "destination_port_id": dest_id,
                "volume_cbm": 2.5,
                "weight_kg": 1800.0,
                "cargo_type": "GENERAL",
                "ready_date": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
                "allow_split": False,
            },
        )
        assert match_res.status_code == 200
        matches = match_res.json()
        assert matches["algorithm_used"] == "weighted_score"
        assert len(matches["candidates"]) > 0

        selected_candidate = matches["candidates"][0]
        container_id = selected_candidate["container"]["id"]
        assert selected_candidate["score_breakdown"]["total_weighted_score"] > 0

        # 3. Place exclusive 10-minute hold
        hold_res = await client.post(
            "/api/v1/bookings/hold",
            headers=trader_headers,
            json={
                "container_id": container_id,
                "allocated_volume_cbm": 2.5,
                "allocated_weight_kg": 1800.0,
                "cargo_type": "GENERAL",
                "cargo_description": "Electronics & Sensors E2E Test",
            },
        )
        assert hold_res.status_code == 201, f"Hold failed: {hold_res.text}"
        booking = hold_res.json()
        booking_id = booking["id"]
        assert booking["status"] == "HOLD_PENDING"
        assert booking["hold_expires_at"] is not None

        # 4. Create Razorpay Payment Order
        order_res = await client.post(
            "/api/v1/payments/create-order",
            headers=trader_headers,
            json={"booking_id": booking_id},
        )
        assert order_res.status_code == 200
        order_data = order_res.json()
        assert "order_id" in order_data

        # 5. Process Payment Verification
        verify_res = await client.post(
            "/api/v1/payments/verify",
            headers=trader_headers,
            json={
                "booking_id": booking_id,
                "razorpay_order_id": order_data["order_id"],
                "razorpay_payment_id": f"pay_test_{uuid.uuid4().hex[:10]}",
                "razorpay_signature": "mock_sandbox_signature",
            },
        )
        assert verify_res.status_code == 200
        confirmed_booking = verify_res.json()
        assert confirmed_booking["status"] == "CONFIRMED"

        # 6. Admin advances cargo lifecycle to CARGO_RECEIVED and LOADED
        admin_login = await client.post(
            "/api/v1/auth/login",
            json={"email": "admin@cargolink.com", "password": "adminpassword123"},
        )
        assert admin_login.status_code == 200
        admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

        status_update_res = await client.post(
            f"/api/v1/bookings/{booking_id}/status",
            headers=admin_headers,
            json={"to_status": "CARGO_RECEIVED", "notes": "Received at CFS warehouse"},
        )
        assert status_update_res.status_code == 200
        updated = status_update_res.json()
        assert updated["status"] == "CARGO_RECEIVED"

        # 7. Trader and Carrier Chat
        chat_send_res = await client.post(
            f"/api/v1/chat/{booking_id}/messages",
            headers=trader_headers,
            json={"message_text": "Cargo packages delivered to CFS terminal."},
        )
        assert chat_send_res.status_code == 201

        chat_history_res = await client.get(
            f"/api/v1/chat/{booking_id}/messages",
            headers=trader_headers,
        )
        assert chat_history_res.status_code == 200
        messages = chat_history_res.json()
        assert len(messages) >= 1
        assert "CFS terminal" in messages[-1]["message_text"]
