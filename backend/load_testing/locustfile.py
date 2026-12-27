import random
from locust import HttpUser, between, task


class CargoLinkLoadTestUser(HttpUser):
    wait_time = between(0.1, 0.5)

    def on_start(self):
        # 1. Login as Trader
        login_res = self.client.post(
            "/api/v1/auth/login",
            json={
                "email": "trader@globalexports.com",
                "password": "password123",
            },
        )
        if login_res.status_code == 200:
            token = login_res.json().get("access_token")
            self.headers = {"Authorization": f"Bearer {token}"}
        else:
            self.headers = {}

        # 2. Fetch available containers
        res = self.client.get("/api/v1/containers")
        if res.status_code == 200:
            self.containers = res.json()
        else:
            self.containers = []

    @task(3)
    def search_containers(self):
        """Simulate high-volume container search and filtering."""
        self.client.get("/api/v1/containers?min_volume_cbm=2.0")

    @task(1)
    def attempt_concurrent_hold(self):
        """
        Simulate concurrent holds on the first container.
        Expected: Status 201 (success) or 409 (insufficient capacity).
        NEVER 500 internal server error or double allocation.
        """
        if not self.containers:
            return

        target_container = self.containers[0]
        payload = {
            "container_id": target_container["id"],
            "allocated_volume_cbm": round(random.uniform(1.0, 5.0), 2),
            "allocated_weight_kg": round(random.uniform(500.0, 2000.0), 2),
            "cargo_type": "GENERAL",
            "cargo_description": "Locust Concurrency Test",
        }

        with self.client.post(
            "/api/v1/bookings/hold",
            json=payload,
            headers=self.headers,
            catch_response=True,
        ) as response:
            if response.status_code in [201, 409]:
                # 201 = space booked, 409 = container full (valid lock rejection)
                response.success()
            else:
                response.failure(f"Unexpected status: {response.status_code} - {response.text}")
