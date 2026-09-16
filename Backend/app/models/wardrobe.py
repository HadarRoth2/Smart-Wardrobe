import enum
import uuid
from sqlalchemy import (
    Column,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    text,
    func,
    Float,
)
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship
from pgvector.sqlalchemy import Vector

from app.database import Base


class ClothingStatus(str, enum.Enum):
    """
    Enum representing the current lifecycle / location status of a clothing item.
    """
    IN_WARDROBE = "in_wardrobe"
    IN_LAUNDRY = "in_laundry"
    DONATED = "donated"
    ARCHIVED = "archived"


class User(Base):
    """
    SQLAlchemy model representing a registered user in the Smart Wardrobe system.
    """
    __tablename__ = "users"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
        nullable=False,
    )
    email = Column(
        String,
        unique=True,
        index=True,
        nullable=False,
    )
    password_hash = Column(
        String,
        nullable=False,
    )
    gender = Column(
        String,
        nullable=True,
        default="women",
    )
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # 1-to-many relationship: One user owns many clothing items.
    # Deleting a user cascades and removes their wardrobe items.
    clothing_items = relationship(
        "ClothingItem",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    favorite_outfits = relationship(
        "FavoriteOutfit",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    style_profiles = relationship(
        "UserStyleProfile",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    interactions = relationship(
        "InteractionHistory",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    wear_logs = relationship(
        "WearLog",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def __repr__(self) -> str:
        return f"<User(id={self.id}, email='{self.email}')>"


class ClothingItem(Base):
    """
    SQLAlchemy model representing an individual clothing item in a user's smart wardrobe.
    Supports pgvector embeddings (512-dim) for multimodal/visual similarity and
    native PostgreSQL string arrays for style tags.
    """
    __tablename__ = "clothing_items"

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
    name = Column(
        String,
        nullable=False,
    )
    category = Column(
        String,
        nullable=False,
        index=True,
    )
    color_hex = Column(
        String,
        nullable=False,
    )
    season = Column(
        String,
        nullable=False,
    )

    # PostgreSQL ARRAY type for storing a list of style tag strings (e.g., ['casual', 'vintage']).
    # Uses an empty list default both in Python and on PostgreSQL server ('{}').
    style_tags = Column(
        ARRAY(String),
        nullable=True,
        default=list,
        server_default=text("'{}'::text[]"),
    )

    image_url = Column(
        Text,
        nullable=False,
    )
    is_in_closet = Column(
        Boolean,
        default=True,
        server_default=text("true"),
        nullable=False,
    )
    status = Column(
        String,
        default=ClothingStatus.IN_WARDROBE.value,
        server_default=text("'in_wardrobe'"),
        nullable=False,
        index=True,
    )
    rfid_tag_id = Column(
        String,
        nullable=True,
        unique=True,
        index=True,
    )
    nfc_uid = Column(
        String,
        nullable=True,
        unique=True,
        index=True,
    )

    # pgvector Vector(512): Stores 512-dimensional feature embedding vectors
    # (e.g., from CLIP or vision-language models) for visual similarity matching and outfit recommendations.
    embedding = Column(
        Vector(512),
        nullable=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Many-to-1 relationship linking back to the owning User
    user = relationship(
        "User",
        back_populates="clothing_items",
    )

    def __repr__(self) -> str:
        return f"<ClothingItem(id={self.id}, name='{self.name}', category='{self.category}')>"


class FavoriteOutfit(Base):
    """
    SQLAlchemy model representing a persistent favorite outfit saved by a user.
    """
    __tablename__ = "favorite_outfits"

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
    # List of clothing item UUID strings forming the outfit clique
    item_ids = Column(
        ARRAY(String),
        nullable=False,
        default=list,
        server_default=text("'{}'::text[]"),
    )
    total_score = Column(
        Float,
        nullable=False,
        default=0.0,
    )
    rationale = Column(
        Text,
        nullable=True,
    )
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    user = relationship(
        "User",
        back_populates="favorite_outfits",
    )

    def __repr__(self) -> str:
        return f"<FavoriteOutfit(id={self.id}, user_id={self.user_id}, items={self.item_ids})>"


class CandidateCatalogItem(Base):
    """
    SQLAlchemy model representing an external curated candidate catalog staple.
    Used by the Wardrobe Gap Analysis and Smart Shopping recommendation engine.
    Supports pgvector (512-dim) for fast vector-similarity deduplication against user closet items.
    """
    __tablename__ = "candidate_catalog_items"

    id = Column(
        String,
        primary_key=True,
        nullable=False,
    )
    name = Column(
        String,
        nullable=False,
    )
    target_audience = Column(
        String,
        nullable=False,
        index=True,
    )
    master_category = Column(
        String,
        nullable=False,
        index=True,
    )
    sub_category = Column(
        String,
        nullable=False,
    )
    color_family = Column(
        String,
        nullable=False,
        index=True,
    )
    is_neutral_anchor = Column(
        Boolean,
        default=False,
        server_default=text("false"),
        nullable=False,
    )
    seasonality = Column(
        ARRAY(String),
        nullable=False,
        default=list,
        server_default=text("'{}'::text[]"),
    )
    clip_embedding = Column(
        Vector(512),
        nullable=False,
    )
    image_url = Column(
        Text,
        nullable=True,
    )
    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<CandidateCatalogItem(id='{self.id}', name='{self.name}', category='{self.master_category}', color='{self.color_family}')>"

