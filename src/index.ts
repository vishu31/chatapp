import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { ChatRepository } from "./db/chatRepository.js";
import { pool } from "./db/pool.js";
import { MessageStore } from "./firestore/messageStore.js";

initializeApp({
  credential: applicationDefault(),
  projectId: config.firebaseProjectId,
});

const app = createApp(
  new ChatRepository(pool),
  new MessageStore(getFirestore()),
);

const server = app.listen(config.port, () => {
  console.log(`Chat API listening on port ${config.port}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} received; shutting down.`);
  server.close((error) => {
    if (error) {
      console.error("HTTP server shutdown failed:", error);
      process.exitCode = 1;
    }
    void pool.end().catch((poolError: unknown) => {
      console.error("MySQL pool shutdown failed:", poolError);
      process.exitCode = 1;
    });
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
