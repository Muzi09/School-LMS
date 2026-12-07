import asyncio
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException, WebSocketDisconnect

from app.api.v1.endpoints import chat


def test_message_cursor_keeps_timestamp_and_id():
    conversation_id, message_id = uuid4(), uuid4()
    captured = {}

    class Service:
        def get_messages(self, **kwargs):
            captured.update(kwargs)
            return "page"

    cursor = f"2026-12-04T12:00:00+00:00|{message_id}"
    result = chat.get_messages(conversation_id, SimpleNamespace(), Service(), before=cursor)
    assert result == "page"
    assert captured["before"] == datetime(2026, 12, 4, 12, tzinfo=timezone.utc)
    assert captured["before_id"] == message_id

    with pytest.raises(HTTPException) as error:
        chat.get_messages(conversation_id, SimpleNamespace(), Service(), before="not-a-cursor")
    assert error.value.status_code == 422


def test_rest_send_notifies_other_tabs_of_sender(monkeypatch):
    sender_id, recipient_id, conversation_id = uuid4(), uuid4(), uuid4()
    delivered = []

    class Service:
        chat_repo = SimpleNamespace(get_participant_ids=lambda _conversation_id: [sender_id, recipient_id])

        def send_message(self, *_args):
            return SimpleNamespace(model_dump=lambda **_kwargs: {"id": "message-1"}), True

    async def broadcast(user_ids, event):
        delivered.append((user_ids, event))

    monkeypatch.setattr(chat.chat_connection_manager, "broadcast_to_users", broadcast)
    asyncio.run(chat.send_message_rest(
        conversation_id,
        SimpleNamespace(content="Synthetic message", client_message_id=uuid4()),
        SimpleNamespace(id=sender_id),
        Service(),
    ))
    assert delivered == [([sender_id, recipient_id], {"type": "message", "message": {"id": "message-1"}})]


def test_direct_conversation_notifies_both_members(monkeypatch):
    sender_id, recipient_id, conversation_id = uuid4(), uuid4(), uuid4()
    delivered = []

    class Service:
        chat_repo = SimpleNamespace(get_participant_ids=lambda _id: [sender_id, recipient_id])

        def get_or_create_conversation(self, **_kwargs):
            return SimpleNamespace(id=conversation_id)

    async def broadcast(user_ids, event):
        delivered.append((user_ids, event))

    monkeypatch.setattr(chat.chat_connection_manager, "broadcast_to_users", broadcast)
    asyncio.run(chat.create_conversation(
        SimpleNamespace(user_id=recipient_id), SimpleNamespace(id=sender_id), Service(),
    ))
    assert delivered == [([sender_id, recipient_id], {
        "type": "conversation_created", "conversation_id": str(conversation_id),
    })]


def test_mobile_socket_uses_header_with_native_origin(monkeypatch):
    user_id, school_id = uuid4(), uuid4()
    calls = []

    class Socket:
        cookies = {}
        query_params = {}

        def __init__(self, origin=None):
            self.headers = {"authorization": "Bearer mobile.synthetic"}
            if origin:
                self.headers["origin"] = origin

        async def close(self, code):
            calls.append(("close", code))

        async def receive_json(self):
            raise WebSocketDisconnect()

    async def connect(_user, _school, _socket):
        calls.append("connected")

    async def disconnect(_user, _socket):
        calls.append("disconnected")

    monkeypatch.setattr(chat, "_socket_identity", lambda token: (user_id, school_id) if token == "mobile.synthetic" else None)
    monkeypatch.setattr(chat.chat_connection_manager, "connect", connect)
    monkeypatch.setattr(chat.chat_connection_manager, "disconnect", disconnect)
    asyncio.run(chat.handle_chat_websocket(Socket()))
    assert calls == ["connected", "disconnected"]
    calls.clear()
    asyncio.run(chat.handle_chat_websocket(Socket("https://attacker.invalid")))
    assert calls == ["connected", "disconnected"]


def test_browser_cookie_socket_still_rejects_untrusted_origin(monkeypatch):
    closed = []

    class Socket:
        cookies = {chat.COOKIE_NAME: "browser.synthetic"}
        headers = {"origin": "https://attacker.invalid"}

        async def close(self, code):
            closed.append(code)

    monkeypatch.setattr(chat, "_socket_identity", lambda _token: (_ for _ in ()).throw(AssertionError("unexpected identity lookup")))
    asyncio.run(chat.handle_chat_websocket(Socket()))
    assert closed == [1008]
