import { randomUUID } from "node:crypto";
import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { HttpError } from "../errors.js";

interface ChatRow extends RowDataPacket {
  id: string;
  user_low_id: string;
  user_high_id: string;
  created_at: Date;
}

interface UserRow extends RowDataPacket {
  id: string;
}

export interface Chat {
  chatId: string;
  memberIds: [string, string];
  createdAt: string;
}

export class ChatRepository {
  constructor(private readonly pool: Pool) {}

  async createOrGetChat(userAId: string, userBId: string): Promise<Chat> {
    if (userAId === userBId) {
      throw new HttpError(400, "A chat requires two different users");
    }

    const [userRows] = await this.pool.execute<UserRow[]>(
      "SELECT id FROM users WHERE id IN (?, ?)",
      [userAId, userBId],
    );
    if (userRows.length !== 2) {
      throw new HttpError(404, "One or both users were not found");
    }

    const [userLowId, userHighId] =
      userAId < userBId ? [userAId, userBId] : [userBId, userAId];

    const existing = await this.findByPair(userLowId, userHighId);
    if (existing) {
      return this.toChat(existing);
    }

    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const chatId = randomUUID();
      await connection.execute(
        "INSERT INTO chats (id, user_low_id, user_high_id) VALUES (?, ?, ?)",
        [chatId, userLowId, userHighId],
      );
      await connection.execute(
        "INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?), (?, ?)",
        [chatId, userLowId, chatId, userHighId],
      );
      await connection.commit();

      const chat = await this.findById(chatId, connection);
      if (!chat) {
        throw new Error("Created chat could not be loaded");
      }
      return this.toChat(chat);
    } catch (error) {
      await connection.rollback();
      if (isDuplicateEntry(error)) {
        const concurrentChat = await this.findByPair(userLowId, userHighId);
        if (concurrentChat) {
          return this.toChat(concurrentChat);
        }
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  async getChat(chatId: string): Promise<Chat | null> {
    const chat = await this.findById(chatId);
    return chat ? this.toChat(chat) : null;
  }

  async isMember(chatId: string, userId: string): Promise<boolean> {
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      "SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ? LIMIT 1",
      [chatId, userId],
    );
    return rows.length > 0;
  }

  async listChatsForUser(userId: string): Promise<Chat[]> {
    const [rows] = await this.pool.execute<ChatRow[]>(
      `SELECT c.id, c.user_low_id, c.user_high_id, c.created_at
       FROM chats c
       INNER JOIN chat_members cm ON cm.chat_id = c.id
       WHERE cm.user_id = ?
       ORDER BY c.created_at DESC, c.id DESC`,
      [userId],
    );
    return rows.map((row) => this.toChat(row));
  }

  private async findByPair(userLowId: string, userHighId: string): Promise<ChatRow | null> {
    const [rows] = await this.pool.execute<ChatRow[]>(
      `SELECT id, user_low_id, user_high_id, created_at
       FROM chats WHERE user_low_id = ? AND user_high_id = ?`,
      [userLowId, userHighId],
    );
    return rows[0] ?? null;
  }

  private async findById(
    chatId: string,
    connection: Pool | PoolConnection = this.pool,
  ): Promise<ChatRow | null> {
    const [rows] = await connection.execute<ChatRow[]>(
      "SELECT id, user_low_id, user_high_id, created_at FROM chats WHERE id = ?",
      [chatId],
    );
    return rows[0] ?? null;
  }

  private toChat(row: ChatRow): Chat {
    return {
      chatId: row.id,
      memberIds: [row.user_low_id, row.user_high_id],
      createdAt: row.created_at.toISOString(),
    };
  }
}

function isDuplicateEntry(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  );
}
