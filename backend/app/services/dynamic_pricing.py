from datetime import datetime, timezone
from app.core.config import settings
from app.models.container import Container


class DynamicPricingEngine:
    """
    Dynamic pricing algorithm for LCL containers.
    As departure and cut-off approach with unused capacity,
    discount is applied to incentivize filling remaining space.
    """
    def __init__(
        self,
        floor_ratio: float = 0.60,
        sensitivity_alpha: float = 0.50,
    ):
        self.floor_ratio = floor_ratio
        self.sensitivity_alpha = sensitivity_alpha

    def calculate_effective_price(
        self,
        container: Container,
        current_time: datetime | None = None
    ) -> float:
        """
        Calculate current price per CBM for a container.
        Formula:
        P(t) = P_base * max(floor_ratio, 1.0 - alpha * (V_avail / V_total) * (1.0 - (t - t0)/(cutoff - t0)))
        """
        # If dynamic pricing is disabled globally or on the container, return base price
        if not settings.DYNAMIC_PRICING_ENABLED or not container.is_dynamic_pricing_enabled:
            return float(container.base_price_per_cbm)

        if current_time is None:
            current_time = datetime.now(timezone.utc)

        # Ensure timezone compatibility
        cutoff = container.cutoff_date
        created = container.created_at
        if cutoff.tzinfo is None:
            cutoff = cutoff.replace(tzinfo=timezone.utc)
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        if current_time.tzinfo is None:
            current_time = current_time.replace(tzinfo=timezone.utc)

        total_duration = (cutoff - created).total_seconds()
        if total_duration <= 0:
            return float(container.base_price_per_cbm)

        time_elapsed = (current_time - created).total_seconds()
        time_elapsed_ratio = min(max(time_elapsed / total_duration, 0.0), 1.0)

        # Unfilled capacity ratio
        volume_ratio = container.available_volume_cbm / max(container.total_volume_cbm, 1.0)
        volume_ratio = min(max(volume_ratio, 0.0), 1.0)

        # Discount factor: discounts grow as cutoff approaches if volume remains high
        discount_factor = 1.0 - (self.sensitivity_alpha * volume_ratio * (1.0 - time_elapsed_ratio))
        pricing_multiplier = max(self.floor_ratio, discount_factor)

        effective_price = round(container.base_price_per_cbm * pricing_multiplier, 2)
        return float(effective_price)


dynamic_pricing_engine = DynamicPricingEngine()
