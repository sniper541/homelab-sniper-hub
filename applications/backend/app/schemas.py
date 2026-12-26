from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

ItemKind = Literal[
    "bookmark", "command", "script", "note", "server"
]

class ItemCreate(BaseModel):
    kind: ItemKind
    title: str = Field(min_length=1, max_length=255)
    content: str = Field(default="", max_length=100000)
    category: str = Field(default="", max_length=100)
    tags: list[str] = Field(default_factory=list, max_length=30)
    details: dict = Field(default_factory=dict)
    favorite: bool = False

class ItemResponse(ItemCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
