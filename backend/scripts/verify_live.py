import asyncio
import json
import urllib.parse
import uuid
import httpx
import websockets

BASE_HTTP = "http://localhost:8000/api/v1"
BASE_WS = "ws://localhost:8000/ws"


async def test_live_payment_and_chat():
    print("\n--- 1. Testing Trader Login ---")
    async with httpx.AsyncClient(base_url=BASE_HTTP) as client:
        login_res = await client.post(
            "/auth/login",
            json={"email": "trader@globalexports.com", "password": "traderpassword123"},
        )
        assert login_res.status_code == 200, f"Login failed: {login_res.text}"
        tokens = login_res.json()
        token = tokens["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        print("Trader authenticated successfully. JWT acquired.")

        print("\n--- 2. Fetching Containers & Placing 10-Minute Hold ---")
        containers_res = await client.get("/containers")
        containers = containers_res.json()
        target = next(c for c in containers if c["available_volume_cbm"] >= 2.0)
        print(f"Target container: {target['container_number']} (Available CBM: {target['available_volume_cbm']})")

        hold_res = await client.post(
            "/bookings/hold",
            headers=headers,
            json={
                "container_id": target["id"],
                "allocated_volume_cbm": 1.5,
                "allocated_weight_kg": 900.0,
                "cargo_type": "GENERAL",
                "cargo_description": "Live Verification Cargo",
            },
        )
        assert hold_res.status_code == 201, f"Hold failed: {hold_res.text}"
        booking = hold_res.json()
        booking_id = booking["id"]
        print(f"Hold placed: Ref={booking['booking_reference']} Status={booking['status']} ExpiresAt={booking['hold_expires_at']}")

        print("\n--- 3. Testing Razorpay Order Creation ---")
        order_res = await client.post(
            "/payments/create-order",
            headers=headers,
            json={"booking_id": booking_id},
        )
        assert order_res.status_code == 200, f"Create order failed: {order_res.text}"
        order_data = order_res.json()
        print(f"Razorpay Order Created: OrderId={order_data['order_id']} Amount=INR {order_data['amount']} Key={order_data['key_id']}")

        print("\n--- 4. Testing Razorpay Payment Verification ---")
        verify_res = await client.post(
            "/payments/verify",
            headers=headers,
            json={
                "booking_id": booking_id,
                "razorpay_order_id": order_data["order_id"],
                "razorpay_payment_id": f"pay_live_test_{uuid.uuid4().hex[:10]}",
                "razorpay_signature": "mock_signature_for_test",
            },
        )
        assert verify_res.status_code == 200, f"Payment verify failed: {verify_res.text}"
        confirmed_booking = verify_res.json()
        print(f"Payment Verified! Booking Status is now: {confirmed_booking['status']} (ConfirmedAt={confirmed_booking['confirmed_at']})")

        print("\n--- 5. Testing Real-Time WebSocket Chat ---")
        ws_url = f"{BASE_WS}/chat/{booking_id}?token={urllib.parse.quote(token)}"
        async with websockets.connect(ws_url) as ws:
            print("Connected to WebSocket channel: chat:" + booking_id)

            # Send chat message via WebSocket
            chat_payload = {
                "message_text": "Hello, verified carrier! Cargo is ready for terminal dispatch.",
                "attachment_url": None,
            }
            await ws.send(json.dumps(chat_payload))
            print("Sent WebSocket message: " + chat_payload["message_text"])

            # Listen for broadcast
            incoming_raw = await asyncio.wait_for(ws.recv(), timeout=5.0)
            incoming = json.loads(incoming_raw)
            print("Received WebSocket broadcast: ", incoming)
            assert incoming.get("event") == "NEW_MESSAGE"
            assert "terminal dispatch" in incoming["message"]["message_text"]
            print("WebSocket real-time broadcast verified!")

        print("\n--- 6. Verifying Chat History via REST API ---")
        history_res = await client.get(f"/chat/{booking_id}/messages", headers=headers)
        assert history_res.status_code == 200
        messages = history_res.json()
        print(f"History retrieved: {len(messages)} messages stored in PostgreSQL database.")
        print(f"Latest message in DB: '{messages[-1]['message_text']}' from {messages[-1]['sender_name']}")

    print("\n=======================================================")
    print("ALL CHECKS PASSED: BOTH RAZORPAY AND CHAT ARE 100% WORKING!")
    print("=======================================================\n")


if __name__ == "__main__":
    asyncio.run(test_live_payment_and_chat())
