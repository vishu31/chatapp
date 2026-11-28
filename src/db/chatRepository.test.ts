import assert from "node:assert/strict";
import test from "node:test";
import { ChatRepository } from "./chatRepository.js";

test("createOrGetChat rejects the same user before accessing the database", async () => {
  const repository = new ChatRepository({} as never);

  await assert.rejects(
    repository.createOrGetChat("same-user", "same-user"),
    { status: 400, message: "A chat requires two different users" },
  );
});
