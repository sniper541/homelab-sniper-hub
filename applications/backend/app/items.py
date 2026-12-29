from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Item
from app.schemas import ItemCreate, ItemResponse, ItemKind
from fastapi import Request
from app.auth import legacy_claims, security
from app.local_auth import local_user


def current_user(request: Request, credentials=Depends(security), db: Session = Depends(get_db)):
    if "authorization" in request.headers:
        claims = legacy_claims(credentials)
        if claims.get("typ") != "Bearer":
            raise HTTPException(401, "Access token required")
        return claims["sub"]
    return local_user(request, db)

router = APIRouter(prefix="/api/items", tags=["items"])

@router.get("", response_model=list[ItemResponse])
def list_items(
    kind: ItemKind | None = None,
    q: str = Query(default="", max_length=255),
    favorite: bool | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: str = Depends(current_user),
):
    stmt = select(Item).where(Item.owner_id == user)

    if kind:
        stmt = stmt.where(Item.kind == kind)

    if favorite is not None:
        stmt = stmt.where(Item.favorite == favorite)

    if q:
        stmt = stmt.where(or_(
            Item.title.icontains(q, autoescape=True),
            Item.content.icontains(q, autoescape=True),
            Item.category.icontains(q, autoescape=True),
        ))

    stmt = stmt.order_by(
        Item.favorite.desc(),
        Item.updated_at.desc()
    ).offset(offset).limit(limit)

    return db.scalars(stmt).all()

@router.post("", response_model=ItemResponse, status_code=201)
def create_item(
    payload: ItemCreate,
    db: Session = Depends(get_db),
    user: str = Depends(current_user),
):
    item = Item(owner_id=user, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item

def find_item(item_id, user, db):
    item = db.scalar(
        select(Item).where(
            Item.id == item_id,
            Item.owner_id == user
        )
    )
    if item is None:
        raise HTTPException(404, "Item not found")
    return item

@router.get("/{item_id}", response_model=ItemResponse)
def get_item(
    item_id: int,
    db: Session = Depends(get_db),
    user: str = Depends(current_user),
):
    return find_item(item_id, user, db)

@router.put("/{item_id}", response_model=ItemResponse)
def update_item(
    item_id: int,
    payload: ItemCreate,
    db: Session = Depends(get_db),
    user: str = Depends(current_user),
):
    item = find_item(item_id, user, db)

    for key, value in payload.model_dump().items():
        setattr(item, key, value)

    db.commit()
    db.refresh(item)
    return item

@router.delete("/{item_id}", status_code=204)
def delete_item(
    item_id: int,
    db: Session = Depends(get_db),
    user: str = Depends(current_user),
):
    item = find_item(item_id, user, db)
    db.delete(item)
    db.commit()
