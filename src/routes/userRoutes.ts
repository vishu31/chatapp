import { Router } from "express";
import { z } from "zod";
import { ChatRepository } from "../db/chatRepository.js";

const userIdSchema = z.string().trim().min(1).max(128);

export function createUserRouter(chats: ChatRepository): Router {
  const router = Router();

  router.get("/user/:userId/chats", async (request, response) => {
    const userId = userIdSchema.parse(request.params.userId);
    const result = await chats.listChatsForUser(userId);
    response.json(
      result.map((chat) => ({
        chatId: chat.chatId,
        memberIds: chat.memberIds,
        createdAt: chat.createdAt,
      })),
    );
  });

  return router;
}
