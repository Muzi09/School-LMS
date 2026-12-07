"""Run isolated synthetic chat acceptance checks against a local API.

Usage: python scripts/chat-live-acceptance.py PATH_TO_TEST_ACCOUNTS_JSON [GROUP_ID] [--keep]
The account file stays outside Git. This creates one synthetic group; --keep
leaves it visible to both test accounts for screen inspection.
"""

import asyncio
import json
import sys
from pathlib import Path
from uuid import uuid4

import httpx
import websockets


BASE = "http://127.0.0.1:8000/api/v1"


def require(response):
    if response.status_code >= 400:
        raise RuntimeError(f"HTTP {response.status_code}: {response.text[:300]}")
    return response.json()


async def main():
    accounts = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    async with httpx.AsyncClient(base_url=BASE, timeout=30) as client:
        actors = {}
        for role in ("principal", "staff"):
            data = require(await client.post("/auth/login", headers={"X-LMS-Session": "mobile"}, json=accounts[role]))
            actors[role] = {"id": data["user"]["id"], "headers": {"Authorization": f"Bearer {data['access_token']}"}}

        principal, staff = actors["principal"], actors["staff"]
        if "--cleanup" in sys.argv:
            group_id = sys.argv[2]
            require(await client.post(f"/chat/conversations/{group_id}/leave", headers=staff["headers"], json={"new_owner_id": principal["id"]}))
            require(await client.post(f"/chat/conversations/{group_id}/leave", headers=principal["headers"]))
            print("synthetic_group_removed_from_both_inboxes")
            return
        if "--receipt-timing" in sys.argv:
            conversation_id = sys.argv[2]
            for number in (1, 2):
                if number == 2:
                    await asyncio.sleep(1)
                message = require(await client.post(f"/chat/conversations/{conversation_id}/messages", headers=principal["headers"], json={"content": f"Receipt timing {number} {sys.argv[4]}", "client_message_id": str(uuid4())}))
                print(f"sent_{number}={message['id']}", flush=True)
                if number == 1:
                    require(await client.post(f"/chat/conversations/{conversation_id}/read", headers=staff["headers"]))
                    print("first_marked_read", flush=True)
            return
        if "--typing-hold" in sys.argv:
            group_id = sys.argv[2]
            sender_role = staff if "--staff-sender" in sys.argv else principal
            async with websockets.connect("ws://127.0.0.1:8000/api/v1/chat/ws", additional_headers=sender_role["headers"], open_timeout=10) as sender:
                for attempt in range(15):
                    await sender.send(json.dumps({"type": "typing_start", "conversation_id": group_id}))
                    if attempt == 0:
                        print("typing_sent", flush=True)
                    await asyncio.sleep(2)
                await sender.send(json.dumps({"type": "typing_stop", "conversation_id": group_id}))
                print("typing_stopped", flush=True)
            return
        if len(sys.argv) > 2 and sys.argv[2] != "--keep":
            group_id = sys.argv[2]
            group = require(await client.get(f"/chat/conversations/{group_id}/details", headers=staff["headers"]))
            name = group["name"]
        else:
            name = f"Chat acceptance {uuid4().hex[:8]}"
            group = require(await client.post("/chat/conversations/groups", headers=staff["headers"], json={"name": name, "participant_ids": [principal["id"]]}))
            group_id = group["id"]
        print(f"group={name} id={group_id}")

        async with websockets.connect("ws://127.0.0.1:8000/api/v1/chat/ws", additional_headers=principal["headers"], open_timeout=10) as principal_ws:
            async with websockets.connect("ws://127.0.0.1:8000/api/v1/chat/ws", additional_headers=staff["headers"], open_timeout=10) as staff_ws:
                await principal_ws.send(json.dumps({"type": "typing_start", "conversation_id": group_id}))
                while True:
                    event = json.loads(await asyncio.wait_for(staff_ws.recv(), timeout=10))
                    if event.get("type") == "typing":
                        assert event["is_typing"] and event["user_id"] == principal["id"]
                        break
                await principal_ws.send(json.dumps({"type": "typing_stop", "conversation_id": group_id}))
                while True:
                    event = json.loads(await asyncio.wait_for(staff_ws.recv(), timeout=10))
                    if event.get("type") == "typing":
                        assert not event["is_typing"]
                        break
                details = require(await client.get(f"/chat/conversations/{group_id}/details", headers=staff["headers"]))
                assert next(p for p in details["participants"] if p["user_id"] == principal["id"])["is_online"]
                print("typing_start/stop=pass presence_online=pass")

        details = require(await client.get(f"/chat/conversations/{group_id}/details", headers=staff["headers"]))
        if "--keep" not in sys.argv:
            assert not next(p for p in details["participants"] if p["user_id"] == principal["id"])["is_online"]
            print("presence_offline=pass")
        else:
            print("presence_offline=skipped (principal phone remains connected)")

        for number in range(1, 52):
            require(await client.post(f"/chat/conversations/{group_id}/messages", headers=staff["headers"], json={"content": f"Acceptance page message {number:02d}", "client_message_id": str(uuid4())}))
        first = require(await client.get(f"/chat/conversations/{group_id}/messages", headers=principal["headers"], params={"limit": 50}))
        assert len(first["messages"]) == 50 and first["has_more"] and first["next_cursor"]
        second = require(await client.get(f"/chat/conversations/{group_id}/messages", headers=principal["headers"], params={"limit": 50, "before": first["next_cursor"]}))
        assert second["messages"] and not ({m["id"] for m in first["messages"]} & {m["id"] for m in second["messages"]})
        print(f"pagination=pass first={len(first['messages'])} older={len(second['messages'])}")

        if "--keep" in sys.argv:
            print(f"web_inspection_group={name}")
            return

        require(await client.post(f"/chat/conversations/{group_id}/leave", headers=staff["headers"], json={"new_owner_id": principal["id"]}))
        details = require(await client.get(f"/chat/conversations/{group_id}/details", headers=principal["headers"]))
        assert details["created_by_id"] == principal["id"]
        assert all(p["user_id"] != staff["id"] for p in details["participants"])
        print("ownership_transfer_and_owner_leave=pass")
        print(f"mobile_inspection_group={name}")


if __name__ == "__main__":
    asyncio.run(main())
