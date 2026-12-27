import json
from typing import Dict, Set
from fastapi import WebSocket


class ConnectionManager:
    """
    Manages active WebSocket connections grouped by topic channels:
    - chat:{booking_id}
    - container:{container_id}
    - booking:{booking_id}
    """
    def __init__(self):
        self.active_rooms: Dict[str, Set[WebSocket]] = {}

    async def connect(self, room: str, websocket: WebSocket):
        await websocket.accept()
        if room not in self.active_rooms:
            self.active_rooms[room] = set()
        self.active_rooms[room].add(websocket)

    def disconnect(self, room: str, websocket: WebSocket):
        if room in self.active_rooms and websocket in self.active_rooms[room]:
            self.active_rooms[room].remove(websocket)
            if not self.active_rooms[room]:
                del self.active_rooms[room]

    async def broadcast_to_room(self, room: str, message: dict):
        if room in self.active_rooms:
            payload = json.dumps(message)
            disconnected = set()
            for connection in self.active_rooms[room]:
                try:
                    await connection.send_text(payload)
                except Exception:
                    disconnected.add(connection)
            for conn in disconnected:
                self.disconnect(room, conn)

    async def broadcast_container_capacity(
        self,
        container_id: str,
        available_cbm: float,
        available_kg: float,
        version: int
    ):
        room = f"container:{container_id}"
        await self.broadcast_to_room(
            room,
            {
                "event": "CAPACITY_UPDATED",
                "container_id": container_id,
                "available_volume_cbm": available_cbm,
                "available_weight_kg": available_kg,
                "version": version,
            }
        )

    async def broadcast_booking_status(
        self,
        booking_id: str,
        status: str,
        notes: str | None = None
    ):
        room = f"booking:{booking_id}"
        await self.broadcast_to_room(
            room,
            {
                "event": "BOOKING_STATUS_CHANGED",
                "booking_id": booking_id,
                "status": status,
                "notes": notes,
            }
        )


ws_manager = ConnectionManager()
