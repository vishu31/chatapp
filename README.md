# Chat Backend

Node.js + strict TypeScript API using MySQL for users/chats and Firebase Firestore for messages, read receipts, and last-seen pointers.

## Requirements

- Node.js 20+
- MySQL 8+
- A Firebase project with Firestore enabled, or the Firestore emulator
- Google Application Default Credentials for a non-emulator Firebase project

## Configure and run

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set the MySQL and Firebase values.
3. Ensure the MySQL database in `MYSQL_DATABASE` exists and the configured account can create tables.
4. Provision user IDs in the `users` table through your existing account/user system. This API intentionally has no user-creation endpoint. For a local smoke test after migrating, you can insert two test IDs with `INSERT INTO users (id) VALUES ('user-1'), ('user-2');`.
5. Apply the schema: `npm run db:migrate`
6. For Google Cloud, authenticate with Application Default Credentials (or set `GOOGLE_APPLICATION_CREDENTIALS`). For local development, set `FIRESTORE_EMULATOR_HOST` and use the same project ID as `FIREBASE_PROJECT_ID`.
7. Start in development with `npm run dev`, or compile and run with `npm run build` then `npm start`.

The API listens on `PORT` (default `3000`). `GET /health` is a liveness endpoint.

## API

All IDs are supplied by the existing user system. User IDs are case-sensitive and limited to 128 characters. The API currently trusts the IDs in requests; protect it with your authentication/authorization layer before exposing it publicly.

### Create or get a 1:1 chat

`POST /chat/create`

```json
{ "userAId": "user-1", "userBId": "user-2" }
```

Returns `200 { "chatId": "..." }`. Repeating the request for the same pair returns the existing chat. Both users must already exist in MySQL.

### Send a message

`POST /chat/:chatId/message/send`

```json
{ "senderId": "user-1", "text": "Hello" }
```

Returns `201` with the stored message, including its Firestore-generated `messageId` and ISO-8601 `createdAt`. Only chat members may send.

### Get messages

`GET /chat/:chatId/messages?limit=50`

Returns up to 50 messages in chronological order, including the newest messages when the chat exceeds the requested limit. The limit must be from 1 to 100 and defaults to 50.

### Mark a message read

`POST /chat/:chatId/message/:messageId/read`

```json
{ "userId": "user-2" }
```

Returns the receipt with an ISO-8601 `readAt`. Each receipt is stored under the message's `readReceipts` subcollection.

### Update last seen

`POST /chat/:chatId/lastseen`

```json
{ "userId": "user-2", "messageId": "firestore-message-id" }
```

Returns the user's last-seen pointer. A pointer will not move backward to an older message.

### List a user's chats

`GET /user/:userId/chats`

Returns chat IDs and their two member IDs from MySQL, newest chat first.

## Storage layout

- MySQL: `users`, `chats` (unique canonical user pair), and `chat_members`
- Firestore: `chats/{chatId}/messages/{messageId}`, read receipts under each message, and last-seen data at `chats/{chatId}/members/{userId}`

## Validate

- `npm test`
- `npm run build`
