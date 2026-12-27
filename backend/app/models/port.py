from typing import TYPE_CHECKING, List
from sqlalchemy import Float, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base, TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.container import Container


class Port(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "ports"

    code: Mapped[str] = mapped_column(String(10), unique=True, index=True, nullable=False)  # UN/LOCODE
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    country: Mapped[str] = mapped_column(String(100), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)

    # Relationships
    origin_containers: Mapped[List["Container"]] = relationship(
        "Container",
        foreign_keys="Container.origin_port_id",
        back_populates="origin_port"
    )
    destination_containers: Mapped[List["Container"]] = relationship(
        "Container",
        foreign_keys="Container.destination_port_id",
        back_populates="destination_port"
    )
