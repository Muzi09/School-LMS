# Mobile chat verification

## Group controls and live send, 8 December 2026

On the connected Poco F7 in Expo Go, the staff account reopened a direct chat, sent a message with the Android keyboard visible, and reopened the conversation to confirm persistence. Staff created a temporary group, sent a message, and added a member. The Add member panel initially showed an unfiltered school-wide list, pushing Remove and Leave offscreen. The member panel now has a bounded scroll area, waits for a search query before listing candidates, and limits visible suggestions to 20. On the phone, Remove remained reachable; staff removed both other members and left the temporary group. It disappeared from the inbox. `npx tsc --noEmit` passed.

The teacher and principal chat tabs use the same live chat API and socket. Direct, group, and broadcast routes share one conversation screen. A principal or staff mobile session is required.

## Keyboard and scroll check, 7 December 2026

On the connected Poco F7, the Android keyboard initially covered the composer in Expo Go. Moving keyboard avoidance to the full conversation layout kept the input and Send button above the keyboard. Typing and sending succeeded; the sent message was persisted but initially stayed offscreen. The conversation now scrolls to a newly sent or received message, while loading older history does not request a jump to the bottom. The composer returned to the bottom after dismissing the keyboard, and `npx tsc --noEmit` passed.

## Verified on Poco F7, 5 December 2026

With Expo Go over USB and `adb reverse`, the principal and staff accounts both signed in and opened Chat. The device displayed direct, group, and broadcast history, unread counts, and member controls. Searching for the principal through New chat opened the existing direct conversation. The principal sent a direct message; it appeared unread in the staff inbox. Staff opened it, sent a reply, and the principal's subsequent REST message appeared in the open staff conversation through the mobile socket without navigation or refresh. The staff reply changed from Sent to Read. The principal and teacher tab bars were fixed after a device crash, and the mobile socket now accepts a bearer-authenticated native client Origin. TypeScript and the focused backend chat contract tests pass.

This pass used one physical device with the two accounts sequentially, plus the API as the second live sender. After backgrounding Expo Go, a message sent while the app was closed appeared with an unread badge when the app reopened. Removing the USB API forwarding caused a send to show Failed and Retry send; restoring forwarding and tapping Retry send produced one Sent message. This also revealed and fixed the order of local pending messages with server timestamps. Staff created a synthetic group with the principal, renamed it, sent a message, removed the principal, and added the principal back. Each member change updated the count on the device. Staff also created a synthetic broadcast and sent a message. The principal saw it unread, opened it, and saw the read-only owner permission. An unread inbox preview was too pale to read, and system activity appeared as a sent chat bubble; both mobile display issues were fixed and inspected on the device. Closing the new group picker with Android Back left its search text in the inbox; that was fixed. The remaining typing, pagination, and ownership cases were covered in the follow-up pass below.

The follow-up code review fixed a receipt ordering edge case: native chat now marks only outgoing messages at or before the server's `last_read_at` as read. This change passed `tsc --noEmit`. The USB preflight still reports a booted physical device, working input injection, reachable backend, and reachable Metro.

On the connected Poco F7, the principal opened a 53-message synthetic group. "Load earlier messages" revealed message 01 and removed the older-page control. The staff account transferred ownership to the principal and left; the phone showed the principal as Admin. The principal then left and the group disappeared from the inbox. This revealed a stale access alert after a successful leave: `manage()` fetched details after removing the current user. The leave paths now skip that fetch. After restarting Expo Go to load the fix, a second owner transfer and leave completed without the alert. The phone also showed a live staff typing indicator in a direct conversation and the staff account as Online. In a live receipt timing check, a message sent before the staff read action showed Read, while a second message sent afterward remained Sent. The updated mobile code passed `tsc --noEmit`.

## Local setup

Set `EXPO_PUBLIC_API_BASE_URL` to the backend `/api/v1` URL reachable from the device. Android emulator development defaults to `http://10.0.2.2:8000/api/v1`; a physical phone needs the computer's reachable LAN address. Production requires HTTPS. The native socket connects to `/ws/chat` on the same host and sends the mobile bearer token in the WebSocket authorization header.

No desktop takeover is needed. Run checks in a terminal:

```powershell
cd Mobile
npx tsc --noEmit
npx expo export --platform android --output-dir .chat-export
```

The generated `.chat-export` folder is a temporary bundle artifact. Remove it after review.

## Repeatable physical-device access

The phone must appear as a **physical** `device` in `adb devices -l` before Codex can automate native UI checks. The Android emulator is ignored by `scripts/check-mobile-device.ps1`.

Choose one connection method:

1. Connect a USB **data** cable once, enable USB debugging, and approve the phone's authorization prompt. This works even when the phone is providing the laptop's hotspot.
2. Connect both phone and laptop as clients of another Wi-Fi network, then enable Wireless debugging and pair with `adb pair`. Android does not offer that pairing option when the phone itself is only providing a hotspot.

Then run from the repository root:

```powershell
.\scripts\check-mobile-device.ps1
.\scripts\check-mobile-device.ps1 -OpenExpo
```

The first command checks the physical device, Expo Go, the API, and Metro. The second opens the project in Expo Go on that device. It does not read test credentials. Keep synthetic account credentials outside Git and rotate them after testing. ADB access lets Codex run screenshots, UI inspection, and scripted interactions without taking control of the PC desktop.

For the stable USB setup, set `Mobile/.env.local` to `EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1` and start Expo with `npx expo start --localhost`. The preflight automatically runs `adb reverse` for the API and Metro ports, so a changing hotspot IP does not interrupt testing. Use `-MetroPort 8082` if 8081 is occupied. Re-run preflight after reconnecting USB because the reverse mappings may be lost.

On Xiaomi, Poco, and Redmi devices, ordinary USB debugging may permit screenshots and app launch but block automated taps with `INJECT_EVENTS`. Enable the separate **USB debugging (Security settings)** developer option and confirm `input_ready=True` in the preflight before UI automation. This setting is under the phone's control and can be turned off after testing.

For repeatable UI automation, install the Windows Maestro CLI and run the non-mutating navigation flow after signing into Expo Go with a synthetic account:

```powershell
maestro test -e EXPO_URL=exp://<LAN_IP>:8081 Mobile/.maestro/chat-navigation.yaml
```

The flow opens Chats, opens the user picker, and returns to the inbox. It uses stable React Native test IDs. Run it only after `check-mobile-device.ps1` reports a physical device. A fuller two-account send/receive flow should be added and validated once device automation is connected.

## Native acceptance

With two synthetic school accounts and an isolated backend, check: start direct chat; create group and broadcast; send and retry after a network failure; receive while both users are online; background and foreground reconnect; read receipt and unread counts; typing and presence; load earlier messages; rename, add, remove, transfer ownership, and leave. Confirm state persists after force closing and reopening the app. A successful bundle and TypeScript check do not replace this device pass.
