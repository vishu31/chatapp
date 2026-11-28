import mysql from "mysql2/promise";
import { config } from "../config.js";

export const pool = mysql.createPool({
  ...config.mysql,
  connectionLimit: 10,
  charset: "utf8mb4",
  timezone: "Z",
});
