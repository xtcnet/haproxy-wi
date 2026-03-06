import uuid
from datetime import datetime, timezone

from sqlalchemy import String, Boolean, Integer, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Proxy(Base):
    __tablename__ = "proxies"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    mode: Mapped[str] = mapped_column(String(10), nullable=False, default="http")
    bind_address: Mapped[str] = mapped_column(String(100), default="*")
    bind_port: Mapped[int] = mapped_column(Integer, nullable=False)
    ssl_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    certificate_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("certificates.id"), nullable=True
    )
    algorithm: Mapped[str] = mapped_column(String(50), default="roundrobin")
    health_check: Mapped[bool] = mapped_column(Boolean, default=True)
    health_check_path: Mapped[str] = mapped_column(String(500), default="/")
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc)
    )

    servers = relationship("Server", back_populates="proxy", cascade="all, delete-orphan", lazy="selectin")
    certificate = relationship("Certificate", lazy="selectin")
