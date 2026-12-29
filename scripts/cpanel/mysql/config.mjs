/** This module belongs to the isolated Node export, never the Cloud runtime. */
export function databaseConfig(env) {
  const missing = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"].filter((key) =>
    typeof env[key] !== "string" || env[key].length === 0);
  if (missing.length) throw new Error(`MySQL settings required: ${missing.join(", ")}`);
  const port = Number(env["DB_PORT"] || "3306");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid MySQL port");
  return {
    host: env["DB_HOST"], port,
    database: env["DB_NAME"], user: env["DB_USER"], password: env["DB_PASSWORD"],
    charset: "utf8mb4", timezone: "Z", dateStrings: true,
    supportBigNumbers: true, bigNumberStrings: true,
    multipleStatements: false, connectionLimit: 5,
    waitForConnections: true, queueLimit: 20, connectTimeout: 10000,
    enableKeepAlive: true,
  };
}

export function assertSupportedNode(version) {
  const [major, minor] = version.split(".").map(Number);
  if (!Number.isInteger(major) || !Number.isInteger(minor)
    || major < 22 || (major === 22 && minor < 12)) {
    throw new Error("Node.js 22.12 or newer is required");
  }
}