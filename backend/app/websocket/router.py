import json
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from sqlalchemy.orm import joinedload
from app.core.database import AsyncSessionLocal
from app.core.security import decode_token
from app.models.booking import Booking
from app.models.chat import ChatMessage
from app.models.container import Container
from app.models.user import User
from app.websocket.manager import ws_manager

ws_router = APIRouter(tags=["WebSockets"])


async def authenticate_ws_token(token: str) -> User | None:
    if not token:
        return None
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None
    user_id = payload.get("sub")
    if not user_id:
        return None

    async with AsyncSessionLocal() as session:
        return await session.scalar(select(User).where(User.id == user_id))


@ws_router.websocket("/ws/chat/{booking_id}")
async def websocket_chat_endpoint(
    websocket: WebSocket,
    booking_id: str,
    token: str = ""
):
    user = await authenticate_ws_token(token)
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    room = f"chat:{booking_id}"
    await ws_manager.connect(room, websocket)

    try:
        while True:
            data = await websocket.receive_text()
            message_data = json.loads(data)
            text_content = message_data.get("message_text", "").strip()
            attachment = message_data.get("attachment_url")

            if text_content:
                # Save to database
                async with AsyncSessionLocal() as session:
                    msg = ChatMessage(
                        booking_id=uuid.UUID(booking_id),
                        sender_id=user.id,
                        message_text=text_content,
                        attachment_url=attachment,
                        is_read=False,
                        created_at=datetime.now(timezone.utc),
                    )
                    session.add(msg)

                    # Retrieve container number and booking reference
                    booking_query = (
                        select(Booking)
                        .options(joinedload(Booking.container).joinedload(Container.provider))
                        .where(Booking.id == uuid.UUID(booking_id))
                    )
                    booking_obj = await session.scalar(booking_query)
                    container_num = (
                        booking_obj.container.container_number
                        if booking_obj and booking_obj.container
                        else "LCL Unit"
                    )
                    booking_ref = booking_obj.booking_reference if booking_obj else "Booking"

                    target_user_id = None
                    if booking_obj:
                        if user.id == booking_obj.trader_id:
                            target_user_id = (
                                booking_obj.container.provider.user_id
                                if booking_obj.container and booking_obj.container.provider
                                else None
                            )
                        else:
                            target_user_id = booking_obj.trader_id

                    await session.commit()
                    await session.refresh(msg)

                    broadcast_payload = {
                        "event": "NEW_MESSAGE",
                        "message": {
                            "id": str(msg.id),
                            "booking_id": booking_id,
                            "booking_reference": booking_ref,
                            "container_number": container_num,
                            "sender_id": str(user.id),
                            "sender_name": user.full_name,
                            "sender_role": user.role.value,
                            "message_text": msg.message_text,
                            "attachment_url": msg.attachment_url,
                            "created_at": msg.created_at.isoformat(),
                        }
                    }

                    # Broadcast to active chat room
                    await ws_manager.broadcast_to_room(room, broadcast_payload)

                    # Also broadcast real-time notification to recipient user's personal channel
                    if target_user_id:
                        notification_payload = {
                            "event": "CHAT_NOTIFICATION",
                            "notification": {
                                "id": str(msg.id),
                                "booking_id": booking_id,
                                "booking_reference": booking_ref,
                                "container_number": container_num,
                                "sender_id": str(user.id),
                                "sender_name": user.full_name,
                                "sender_role": user.role.value,
                                "message_text": msg.message_text,
                                "created_at": msg.created_at.isoformat(),
                            }
                        }
                        await ws_manager.broadcast_to_room(
                            f"notifications:{target_user_id}", notification_payload
                        )
    except WebSocketDisconnect:
        ws_manager.disconnect(room, websocket)
    except Exception:
        ws_manager.disconnect(room, websocket)


@ws_router.websocket("/ws/notifications")
async def websocket_user_notifications(
    websocket: WebSocket,
    token: str = ""
):
    user = await authenticate_ws_token(token)
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    room = f"notifications:{user.id}"
    await ws_manager.connect(room, websocket)
    try:
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        ws_manager.disconnect(room, websocket)


@ws_router.websocket("/ws/containers/{container_id}")
async def websocket_container_capacity(
    websocket: WebSocket,
    container_id: str
):
    room = f"container:{container_id}"
    await ws_manager.connect(room, websocket)
    try:
        while True:
            # Keep-alive ping loop
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        ws_manager.disconnect(room, websocket)


@ws_router.websocket("/ws/bookings/{booking_id}")
async def websocket_booking_status(
    websocket: WebSocket,
    booking_id: str
):
    room = f"booking:{booking_id}"
    await ws_manager.connect(room, websocket)
    try:
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        ws_manager.disconnect(room, websocket)
