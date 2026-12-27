import random
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Tuple
from app.matching.base import ContainerItem, ShipmentItem


def generate_synthetic_data(
    num_containers: int = 20,
    num_shipments: int = 100,
    size_distribution: str = "uniform",  # 'uniform', 'normal', 'skewed_small'
    initial_fill_pct: float = 30.0,
    seed: int = 42,
) -> Tuple[List[ContainerItem], List[ShipmentItem]]:
    """
    Generates reproducible synthetic datasets of containers and cargo shipments.
    Parameters:
    - num_containers: count of partially filled container resources
    - num_shipments: count of trader shipment requests
    - size_distribution: cargo volume sampling distribution
    - initial_fill_pct: average initial space already filled by prior bookings
    - seed: random seed for reproducibility in research papers
    """
    random.seed(seed)
    now = datetime.now(timezone.utc)

    # Standard routes between major global maritime ports
    routes = [
        ("INNSA", "SGSIN"),  # Nhava Sheva -> Singapore
        ("INMUN", "AEJEA"),  # Mundra -> Jebel Ali
        ("SGSIN", "NLRTM"),  # Singapore -> Rotterdam
        ("CNSHA", "USLAX"),  # Shanghai -> Los Angeles
        ("INNSA", "AEJEA"),  # Nhava Sheva -> Jebel Ali
    ]

    cargo_types = ["GENERAL", "FOOD_GRADE", "FRAGILE", "HAZARDOUS", "LIQUIDS"]

    # 1. Generate Containers
    containers: List[ContainerItem] = []
    for i in range(num_containers):
        route = random.choice(routes)
        is_40ft = random.choice([True, False])
        total_vol = 67.7 if is_40ft else 33.2
        total_wt = 26500.0 if is_40ft else 28000.0

        # Simulate partially filled capacity
        fill_ratio = max(0.0, min(0.9, (initial_fill_pct / 100.0) + random.uniform(-0.15, 0.15)))
        avail_vol = round(total_vol * (1.0 - fill_ratio), 2)
        avail_wt = round(total_wt * (1.0 - fill_ratio), 2)

        dep_offset = random.randint(5, 25)
        cutoff_offset = dep_offset - random.randint(2, 4)

        base_price = round(random.uniform(65.0, 140.0), 2)
        trust_score = round(random.uniform(2.5, 5.0), 2)

        allowed = ["GENERAL"]
        if random.random() > 0.4:
            allowed.append(random.choice(["FOOD_GRADE", "FRAGILE"]))

        c = ContainerItem(
            id=str(uuid.uuid4()),
            container_number=f"SIMU-{100000 + i}-{random.randint(0, 9)}",
            origin_port_id=route[0],
            destination_port_id=route[1],
            departure_date=now + timedelta(days=dep_offset),
            cutoff_date=now + timedelta(days=cutoff_offset),
            total_volume_cbm=total_vol,
            total_weight_kg=total_wt,
            available_volume_cbm=avail_vol,
            available_weight_kg=avail_wt,
            base_price_per_cbm=base_price,
            effective_price_per_cbm=base_price,
            allowed_cargo_types=allowed,
            provider_trust_score=trust_score,
            provider_name=f"Carrier-{i % 5 + 1}",
        )
        containers.append(c)

    # 2. Generate Shipments
    shipments: List[ShipmentItem] = []
    for j in range(num_shipments):
        route = random.choice(routes)

        if size_distribution == "skewed_small":
            # Most shipments are small LCL (1 - 6 CBM)
            vol = round(random.expovariate(1.0 / 3.5) + 0.5, 2)
        elif size_distribution == "normal":
            vol = round(max(0.5, random.gauss(6.0, 3.0)), 2)
        else:  # uniform
            vol = round(random.uniform(1.0, 12.0), 2)

        vol = min(vol, 20.0)
        # Weight roughly proportional to volume (density: 200 - 600 kg/CBM)
        density = random.uniform(200.0, 600.0)
        weight = round(vol * density, 2)

        ready_offset = random.randint(1, 12)
        c_type = random.choice(["GENERAL", "GENERAL", "FOOD_GRADE", "FRAGILE"])

        s = ShipmentItem(
            id=str(uuid.uuid4()),
            origin_port_id=route[0],
            destination_port_id=route[1],
            volume_cbm=vol,
            weight_kg=weight,
            cargo_type=c_type,
            ready_date=now + timedelta(days=ready_offset),
            allow_split=False,
        )
        shipments.append(s)

    return containers, shipments
