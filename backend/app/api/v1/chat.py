import uuid
from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.exceptions import EntityNotFoundException, PermissionDeniedException
from app.models.chat import ChatMessage
from app.models.user import User, UserRole
from app.repositories.booking_repo import booking_repo
from app.repositories.chat_repo import chat_repo
from app.schemas.chat import ChatMessageCreate, ChatMessageRead
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.get("/{booking_id}/messages", response_model=List[ChatMessageRead])
async def get_chat_history(
    booking_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve message history for a booking conversation."""
    booking = await booking_repo.get_by_id(db, booking_id)
    if not booking:
        raise EntityNotFoundException("Booking", booking_id)

    # Permission check: must be trader, container's provider, or admin
    if current_user.role == UserRole.TRADER and booking.trader_id != current_user.id:
        raise PermissionDeniedException("You do not have access to this conversation.")

    messages = await chat_repo.get_messages_for_booking(db, booking_id)

    # Mark unread messages from other user as read
    await chat_repo.mark_messages_as_read(db, booking_id, current_user.id)
    await db.commit()

    return [
        ChatMessageRead(
            id=m.id,
            booking_id=m.booking_id,
            sender_id=m.sender_id,
            sender_name=m.sender.full_name if m.sender else None,
            sender_role=m.sender.role.value if m.sender else None,
            message_text=m.message_text,
            attachment_url=m.attachment_url,
            is_read=m.is_read,
            created_at=m.created_at,
        )
        for m in messages
    ]


@router.post("/{booking_id}/messages", response_model=ChatMessageRead, status_code=status.HTTP_201_CREATED)
async def send_chat_message(
    booking_id: uuid.UUID,
    data: ChatMessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a message in the booking conversation via REST API."""
    booking = await booking_repo.get_with_relations(db, booking_id)
    if not booking:
        raise EntityNotFoundException("Booking", booking_id)

    container_num = (
        booking.container.container_number if booking and booking.container else "LCL Unit"
    )
    booking_ref = booking.booking_reference if booking else "Booking"

    target_user_id = None
    if booking:
        if current_user.id == booking.trader_id:
            target_user_id = (
                booking.container.provider.user_id
                if booking.container and booking.container.provider
                else None
            )
        else:
            target_user_id = booking.trader_id

    msg = ChatMessage(
        booking_id=booking_id,
        sender_id=current_user.id,
        message_text=data.message_text.strip(),
        attachment_url=data.attachment_url,
        is_read=False,
        created_at=datetime.now(timezone.utc),
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    # Broadcast to WebSocket chat room
    await ws_manager.broadcast_to_room(
        f"chat:{booking_id}",
        {
            "event": "NEW_MESSAGE",
            "message": {
                "id": str(msg.id),
                "booking_id": str(booking_id),
                "booking_reference": booking_ref,
                "container_number": container_num,
                "sender_id": str(current_user.id),
                "sender_name": current_user.full_name,
                "sender_role": current_user.role.value,
                "message_text": msg.message_text,
                "attachment_url": msg.attachment_url,
                "created_at": msg.created_at.isoformat(),
            },
        },
    )

    # Broadcast real-time notification to recipient user's personal channel
    if target_user_id:
        notification_payload = {
            "event": "CHAT_NOTIFICATION",
            "notification": {
                "id": str(msg.id),
                "booking_id": str(booking_id),
                "booking_reference": booking_ref,
                "container_number": container_num,
                "sender_id": str(current_user.id),
                "sender_name": current_user.full_name,
                "sender_role": current_user.role.value,
                "message_text": msg.message_text,
                "created_at": msg.created_at.isoformat(),
            },
        }
        await ws_manager.broadcast_to_room(
            f"notifications:{target_user_id}", notification_payload
        )

    return ChatMessageRead(
        id=msg.id,
        booking_id=msg.booking_id,
        sender_id=msg.sender_id,
        sender_name=current_user.full_name,
        sender_role=current_user.role.value,
        message_text=msg.message_text,
        attachment_url=msg.attachment_url,
        is_read=msg.is_read,
        created_at=msg.created_at,
    )
