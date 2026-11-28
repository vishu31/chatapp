import {
  FieldPath,
  FieldValue,
  type Firestore,
  Timestamp,
} from "firebase-admin/firestore";
import { HttpError } from "../errors.js";

export interface ChatMessage {
  messageId: string;
  chatId: string;
  senderId: string;
  text: string;
  createdAt: string;
}

export interface ReadReceipt {
  messageId: string;
  userId: string;
  readAt: string;
}

export interface LastSeen {
  userId: string;
  lastSeenMessageId: string;
  lastSeenAt: string;
}

export class MessageStore {
  constructor(private readonly firestore: Firestore) {}

  async sendMessage(chatId: string, senderId: string, text: string): Promise<ChatMessage> {
    const messageRef = this.messages(chatId).doc();
    await messageRef.create({
      senderId,
      text,
      createdAt: FieldValue.serverTimestamp(),
    });
    const snapshot = await messageRef.get();
    return this.toMessage(chatId, snapshot.id, snapshot.data());
  }

  async getMessages(chatId: string, limit: number): Promise<ChatMessage[]> {
    const snapshot = await this.messages(chatId)
      .orderBy("createdAt", "desc")
      .orderBy(FieldPath.documentId(), "desc")
      .limit(limit)
      .get();

    return snapshot.docs
      .map((document) => this.toMessage(chatId, document.id, document.data()))
      .reverse();
  }

  async markMessageRead(chatId: string, messageId: string, userId: string): Promise<ReadReceipt> {
    const messageRef = this.messages(chatId).doc(messageId);
    const message = await messageRef.get();
    if (!message.exists) {
      throw new HttpError(404, "Message not found");
    }

    const receiptRef = messageRef.collection("readReceipts").doc(userId);
    await this.firestore.runTransaction(async (transaction) => {
      const currentReceipt = await transaction.get(receiptRef);
      if (!currentReceipt.exists) {
        transaction.create(receiptRef, { readAt: FieldValue.serverTimestamp() });
      }
    });
    const receipt = await receiptRef.get();
    const readAt = asTimestamp(receipt.data()?.readAt, "Read receipt timestamp");

    return { messageId, userId, readAt: readAt.toDate().toISOString() };
  }

  async updateLastSeen(
    chatId: string,
    userId: string,
    messageId: string,
  ): Promise<LastSeen> {
    const chatRef = this.firestore.collection("chats").doc(chatId);
    const messageRef = this.messages(chatId).doc(messageId);
    const memberRef = chatRef.collection("members").doc(userId);

    return this.firestore.runTransaction(async (transaction) => {
      const messageSnapshot = await transaction.get(messageRef);
      if (!messageSnapshot.exists) {
        throw new HttpError(404, "Message not found");
      }
      const target = this.toMessage(chatId, messageSnapshot.id, messageSnapshot.data());

      const memberSnapshot = await transaction.get(memberRef);
      const previousMessageId = memberSnapshot.data()?.lastSeenMessageId;
      if (typeof previousMessageId === "string") {
        const previousMessageRef = this.messages(chatId).doc(previousMessageId);
        const previousSnapshot = await transaction.get(previousMessageRef);
        if (previousSnapshot.exists) {
          const previous = this.toMessage(chatId, previousSnapshot.id, previousSnapshot.data());
          if (previous.createdAt > target.createdAt) {
            return {
              userId,
              lastSeenMessageId: previous.messageId,
              lastSeenAt: previous.createdAt,
            };
          }
        }
      }

      transaction.set(memberRef, {
        lastSeenMessageId: messageId,
        lastSeenAt: messageSnapshot.get("createdAt"),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        userId,
        lastSeenMessageId: messageId,
        lastSeenAt: target.createdAt,
      };
    });
  }

  private messages(chatId: string) {
    return this.firestore.collection("chats").doc(chatId).collection("messages");
  }

  private toMessage(
    chatId: string,
    messageId: string,
    data: FirebaseFirestore.DocumentData | undefined,
  ): ChatMessage {
    if (!data || typeof data.senderId !== "string" || typeof data.text !== "string") {
      throw new Error(`Message ${messageId} has an invalid document shape`);
    }

    return {
      messageId,
      chatId,
      senderId: data.senderId,
      text: data.text,
      createdAt: asTimestamp(data.createdAt, `Message ${messageId} timestamp`).toDate().toISOString(),
    };
  }
}

function asTimestamp(value: unknown, label: string): Timestamp {
  if (!(value instanceof Timestamp)) {
    throw new Error(`${label} is missing or invalid`);
  }
  return value;
}
