import express from "express";
import { ChatRepository } from "./db/chatRepository.js";
import { errorHandler, notFoundHandler } from "./errors.js";
import { MessageStore } from "./firestore/messageStore.js";
import { createChatRouter } from "./routes/chatRoutes.js";
import { createUserRouter } from "./routes/userRoutes.js";

export function createApp(chats: ChatRepository, messages: MessageStore) {
  const app = express();
  app.use(express.json({ limit: "64kb" }));
  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });
  app.use(createChatRouter(chats, messages));
  app.use(createUserRouter(chats));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
