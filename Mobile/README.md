# School LMS mobile

The Expo app signs in principals and active academic staff using their School LMS email and password. Home and account details come from FastAPI. The remaining IdealMobile screens contain prototype data.

1. Start the updated School LMS backend with a development database and test school accounts.
2. From this directory run `npm ci`. Development defaults to port 8000 on the host machine for the Android emulator, iOS simulator, and browser. For a physical phone or staging, copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_BASE_URL` to a reachable backend URL including `/api/v1`. Production builds require HTTPS.
3. Run `npx expo start` and open the app on a compatible device. Restart Expo after changing the API address. For a browser preview, add the preview origin to the backend’s allowed origins.
4. Sign in as a principal. Check the name and school, open the profile from the home header, and sign out. Repeat with an active teacher. A non-academic staff account should be denied.

Native builds keep the session credential in Expo SecureStore and verify it with the backend at startup and on return to the foreground. The browser preview keeps it in memory. Sessions use the backend access-token lifetime. Successful online logout revokes that device session. Offline logout removes the local credential, and the server session expires at its existing deadline.
