import "dotenv/config";
import { z } from "zod";

const configSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MYSQL_HOST: z.string().min(1),
  MYSQL_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  MYSQL_USER: z.string().min(1),
  MYSQL_PASSWORD: z.string(),
  MYSQL_DATABASE: z.string().min(1),
  FIREBASE_PROJECT_ID: z.string().min(1),
});

const result = configSchema.safeParse(process.env);

if (!result.success) {
  throw new Error(`Invalid environment configuration: ${result.error.message}`);
}

export const config = {
  port: result.data.PORT,
  mysql: {
    host: result.data.MYSQL_HOST,
    port: result.data.MYSQL_PORT,
    user: result.data.MYSQL_USER,
    password: result.data.MYSQL_PASSWORD,
    database: result.data.MYSQL_DATABASE,
  },
  firebaseProjectId: result.data.FIREBASE_PROJECT_ID,
};
