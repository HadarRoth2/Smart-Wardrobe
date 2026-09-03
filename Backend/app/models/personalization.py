import uuid
from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from pgvector.sqlalchemy import Vector

from app.database import Base


class UserStyleProfile(Base):
    """
    SQLAlchemy model representing a user's learned style profile per aesthetic category.
    Stores an adaptive 512-dimensional centroid embedding vector that updates dynamically
    with user interactions (likes, saves, wears, swaps) in that style category.
    """
    __tablename__ = "user_style_profiles"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
        nullable=False,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # Style aesthetic category (e.g. 'casual', 'formal', 'sport', 'streetwear', 'chic', 'boho', 'minimalist')
    style_category = Column(
        String,
        nullable=False,
        index=True,
    )
    # 512-dimensional CLIP vector representing the user's current center of taste in this category
    centroid_embedding = Column(
        Vector(512),
        nullable=True,
    )
    # Total count of interactions accumulated into this centroid
    interaction_count = Column(
        Integer,
        default=0,
        server_default=text("0"),
        nullable=False,
    )
    last_updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Unique constraint ensuring only one style profile row exists per (user, category) pair
    __table_args__ = (
        UniqueConstraint("user_id", "style_category", name="uq_user_style_profile_category"),
    )

    user = relationship(
        "User",
        back_populates="style_profiles",
    )

    def __repr__(self) -> str:
        return (
            f"<UserStyleProfile(id={self.id}, user_id={self.user_id}, "
            f"category='{self.style_category}', interactions={self.interaction_count})>"
        )


class InteractionHistory(Base):
    """
    SQLAlchemy model logging fine-grained user interactions with outfits and clothing items.
    Tracks explicit signals (like, dislike, save, wear, swap_in, swap_out) to continuously
    reinforce or penalize personalized preference weights and centroids.
    """
    __tablename__ = "interaction_history"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
        nullable=False,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    outfit_id = Column(
        UUID(as_uuid=True),
        nullable=True,
        index=True,
    )
    clothing_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("clothing_items.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    # 'like', 'dislike', 'save', 'wear', 'swap_in', 'swap_out'
    interaction_type = Column(
        String,
        nullable=False,
        index=True,
    )
    style_category = Column(
        String,
        nullable=True,
        index=True,
    )
    # 512-dimensional embedding snapshot of the interacted item / context at interaction time
    item_embedding = Column(
        Vector(512),
        nullable=True,
    )
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    user = relationship(
        "User",
        back_populates="interactions",
    )
    clothing_item = relationship(
        "ClothingItem",
        foreign_keys=[clothing_item_id],
    )

    def __repr__(self) -> str:
        return (
            f"<InteractionHistory(id={self.id}, user_id={self.user_id}, "
            f"type='{self.interaction_type}', item={self.clothing_item_id})>"
        )


class WearLog(Base):
    """
    SQLAlchemy model recording when a user wears a clothing item or outfit combination.
    Enables tracking wear frequencies, recent wear recency penalties (dynamic variety),
    and closet utilization analytics.
    """
    __tablename__ = "wear_logs"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
        nullable=False,
    )
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    clothing_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("clothing_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    outfit_id = Column(
        UUID(as_uuid=True),
        nullable=True,
        index=True,
    )
    worn_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    user = relationship(
        "User",
        back_populates="wear_logs",
    )
    clothing_item = relationship(
        "ClothingItem",
        foreign_keys=[clothing_item_id],
    )

    def __repr__(self) -> str:
        return f"<WearLog(id={self.id}, user_id={self.user_id}, item={self.clothing_item_id}, worn_at={self.worn_at})>"
