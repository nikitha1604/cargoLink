import asyncio
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Add backend directory to sys.path
sys.path.append(str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select
from app.core.database import AsyncSessionLocal, engine
from app.core.security import get_password_hash
from app.models import (
    Base,
    Container,
    ContainerStatus,
    ContainerType,
    Port,
    ProviderProfile,
    User,
    UserRole,
    VerificationStatus,
)


async def seed():
    print("Beginning database seeding...")

    # Ensure tables exist first
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # 1. Seed Global Ports
        ports_data = [
            {"code": "INNSA", "name": "Nhava Sheva (JNPT)", "country": "India", "latitude": 18.9500, "longitude": 72.9500},
            {"code": "INMUN", "name": "Mundra Port", "country": "India", "latitude": 22.7380, "longitude": 69.7040},
            {"code": "SGSIN", "name": "Port of Singapore", "country": "Singapore", "latitude": 1.2644, "longitude": 103.8398},
            {"code": "AEJEA", "name": "Jebel Ali Port", "country": "United Arab Emirates", "latitude": 25.0113, "longitude": 55.0617},
            {"code": "NLRTM", "name": "Port of Rotterdam", "country": "Netherlands", "latitude": 51.9540, "longitude": 4.1350},
            {"code": "CNSHA", "name": "Port of Shanghai", "country": "China", "latitude": 30.6272, "longitude": 122.0642},
            {"code": "USLAX", "name": "Port of Los Angeles", "country": "United States", "latitude": 33.7432, "longitude": -118.2673},
        ]

        port_map = {}
        for p in ports_data:
            existing = await session.scalar(select(Port).where(Port.code == p["code"]))
            if not existing:
                new_port = Port(**p)
                session.add(new_port)
                await session.flush()
                port_map[p["code"]] = new_port
                print(f"Created port: {p['name']} ({p['code']})")
            else:
                port_map[p["code"]] = existing

        # 2. Seed Admin User
        admin_email = "admin@cargolink.com"
        admin = await session.scalar(select(User).where(User.email == admin_email))
        if not admin:
            admin = User(
                email=admin_email,
                password_hash=get_password_hash("adminpassword123"),
                full_name="CargoLink Platform Admin",
                phone="+919876543210",
                role=UserRole.ADMIN,
                is_active=True,
            )
            session.add(admin)
            print(f"Created Admin: {admin_email} / adminpassword123")

        # 3. Seed Demo Provider User & Profile
        provider_email = "provider@maersk-logistics.com"
        provider_user = await session.scalar(select(User).where(User.email == provider_email))
        if not provider_user:
            provider_user = User(
                email=provider_email,
                password_hash=get_password_hash("providerpassword123"),
                full_name="Captain Rajesh Sharma",
                phone="+919820011223",
                role=UserRole.PROVIDER,
                is_active=True,
            )
            session.add(provider_user)
            await session.flush()

            provider_profile = ProviderProfile(
                user_id=provider_user.id,
                company_name="Apex Global Freight & Logistics",
                registration_number="REG-MH-2023-88741",
                tax_id="27AABCU9603R1ZM",
                verification_status=VerificationStatus.VERIFIED,
                verification_notes="Verified commercial carrier license & Maritime insurance bond.",
                total_bookings_completed=48,
                total_cancellations=1,
                trust_score=4.98,
            )
            session.add(provider_profile)
            await session.flush()
            print(f"Created Verified Provider: {provider_email} / providerpassword123")
        else:
            provider_profile = await session.scalar(
                select(ProviderProfile).where(ProviderProfile.user_id == provider_user.id)
            )

        # 4. Seed Demo Trader User
        trader_email = "trader@globalexports.com"
        trader = await session.scalar(select(User).where(User.email == trader_email))
        if not trader:
            trader = User(
                email=trader_email,
                password_hash=get_password_hash("traderpassword123"),
                full_name="Priya Patel",
                phone="+919845012345",
                role=UserRole.TRADER,
                is_active=True,
            )
            session.add(trader)
            print(f"Created Trader: {trader_email} / traderpassword123")

        # 5. Seed Partially Filled Containers
        now = datetime.now(timezone.utc)
        containers_data = [
            {
                "container_number": "MSKU-829104-5",
                "container_type": ContainerType.TYPE_20FT_STANDARD,
                "origin_code": "INNSA",
                "destination_code": "SGSIN",
                "departure_offset_days": 12,
                "cutoff_offset_days": 8,
                "total_volume_cbm": 33.2,
                "total_weight_kg": 28000.0,
                "available_volume_cbm": 14.5,
                "available_weight_kg": 11500.0,
                "base_price_per_cbm": 75.0,
                "allowed_cargo_types": ["GENERAL", "FOOD_GRADE", "FRAGILE"],
            },
            {
                "container_number": "CMAU-109284-9",
                "container_type": ContainerType.TYPE_40FT_HC,
                "origin_code": "INMUN",
                "destination_code": "AEJEA",
                "departure_offset_days": 8,
                "cutoff_offset_days": 5,
                "total_volume_cbm": 76.4,
                "total_weight_kg": 28600.0,
                "available_volume_cbm": 31.0,
                "available_weight_kg": 16200.0,
                "base_price_per_cbm": 110.0,
                "allowed_cargo_types": ["GENERAL", "HAZARDOUS", "LIQUIDS"],
            },
            {
                "container_number": "HLCU-473829-1",
                "container_type": ContainerType.TYPE_40FT_STANDARD,
                "origin_code": "SGSIN",
                "destination_code": "NLRTM",
                "departure_offset_days": 19,
                "cutoff_offset_days": 15,
                "total_volume_cbm": 67.7,
                "total_weight_kg": 26500.0,
                "available_volume_cbm": 22.0,
                "available_weight_kg": 14000.0,
                "base_price_per_cbm": 135.0,
                "allowed_cargo_types": ["GENERAL", "FOOD_GRADE"],
            },
        ]

        for c in containers_data:
            existing = await session.scalar(
                select(Container).where(Container.container_number == c["container_number"])
            )
            if not existing and provider_profile:
                container = Container(
                    provider_id=provider_profile.id,
                    container_number=c["container_number"],
                    container_type=c["container_type"],
                    origin_port_id=port_map[c["origin_code"]].id,
                    destination_port_id=port_map[c["destination_code"]].id,
                    departure_date=now + timedelta(days=c["departure_offset_days"]),
                    cutoff_date=now + timedelta(days=c["cutoff_offset_days"]),
                    total_volume_cbm=c["total_volume_cbm"],
                    total_weight_kg=c["total_weight_kg"],
                    available_volume_cbm=c["available_volume_cbm"],
                    available_weight_kg=c["available_weight_kg"],
                    base_price_per_cbm=c["base_price_per_cbm"],
                    min_booking_cbm=1.0,
                    is_dynamic_pricing_enabled=True,
                    allowed_cargo_types=c["allowed_cargo_types"],
                    status=ContainerStatus.AVAILABLE,
                    version=1,
                )
                session.add(container)
                print(f"Created Container: {c['container_number']} on {c['origin_code']} -> {c['destination_code']}")

        await session.commit()
        print("Database seeding completed successfully!")


if __name__ == "__main__":
    asyncio.run(seed())
