import { Router } from "express";
import { z } from "zod";
import { ChatRepository } from "../db/chatRepository.js";
import { HttpError } from "../errors.js";
import { MessageStore } from "../firestore/messageStore.js";

const idSchema = z.string().trim().min(1).max(128);
const chatIdSchema = z.string().uuid();
const createChatSchema = z.object({
  userAId: idSchema,
  userBId: idSchema,
});
const sendMessageSchema = z.object({
  senderId: idSchema,
  text: z.string().trim().min(1).max(10000),
});
const userIdSchema = z.object({ userId: idSchema });
const messageIdSchema = z.string().trim().min(1).max(150);
const limitSchema = z
  .string()
  .regex(/^\d+$/, "Limit must be an integer")
  .transform(Number)
  .pipe(z.number().int().min(1).max(100));

export function createChatRouter(
  chats: ChatRepository,
  messages: MessageStore,
): Router {
  const router = Router();

  router.post("/chat/create", async (request, response) => {
    const body = createChatSchema.parse(request.body);
    const chat = await chats.createOrGetChat(body.userAId, body.userBId);
    response.status(200).json({ chatId: chat.chatId });
  });

  router.post("/chat/:chatId/message/send", async (request, response) => {
    const chatId = chatIdSchema.parse(request.params.chatId);
    const body = sendMessageSchema.parse(request.body);
    await assertChatMember(chats, chatId, body.senderId);
    const message = await messages.sendMessage(chatId, body.senderId, body.text);
    response.status(201).json(message);
  });

  router.get("/chat/:chatId/messages", async (request, response) => {
    const chatId = chatIdSchema.parse(request.params.chatId);
    const chat = await chats.getChat(chatId);
    if (!chat) {
      throw new HttpError(404, "Chat not found");
    }

    const rawLimit = request.query.limit;
    const limit = rawLimit === undefined ? 50 : limitSchema.parse(rawLimit);
    const result = await messages.getMessages(chatId, limit);
    response.json(result);
  });

  router.post("/chat/:chatId/message/:messageId/read", async (request, response) => {
    const chatId = chatIdSchema.parse(request.params.chatId);
    const messageId = messageIdSchema.parse(request.params.messageId);
    const body = userIdSchema.parse(request.body);
    await assertChatMember(chats, chatId, body.userId);
    const receipt = await messages.markMessageRead(chatId, messageId, body.userId);
    response.json(receipt);
  });

  router.post("/chat/:chatId/lastseen", async (request, response) => {
    const chatId = chatIdSchema.parse(request.params.chatId);
    const body = userIdSchema.extend({ messageId: messageIdSchema }).parse(request.body);
    await assertChatMember(chats, chatId, body.userId);
    const lastSeen = await messages.updateLastSeen(chatId, body.userId, body.messageId);
    response.json(lastSeen);
  });

  return router;
}

async function assertChatMember(
  chats: ChatRepository,
  chatId: string,
  userId: string,
): Promise<void> {
  const chat = await chats.getChat(chatId);
  if (!chat) {
    throw new HttpError(404, "Chat not found");
  }
  if (!(await chats.isMember(chatId, userId))) {
    throw new HttpError(403, "User is not a member of this chat");
  }
}
