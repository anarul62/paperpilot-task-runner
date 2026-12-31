/** This module belongs to the isolated Node export, never the Cloud runtime. */
export function databaseConfig(env) {
  const missing = ["DB_NAME", "DB_USER"].filter((key) =>
    typeof env[key] !== "string" || env[key].length === 0);
  if (missing.length) throw new Error(`MySQL settings required: ${missing.join(", ")}`);
  const port = Number(env["DB_PORT"] || "3306");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid MySQL port");
  return {
    ...(env["DB_SOCKET"] ? { socketPath: env["DB_SOCKET"] } : { host: env["DB_HOST"] || "localhost", port }),
    database: env["DB_NAME"], user: env["DB_USER"], password: env["DB_PASSWORD"] ?? "",
    charset: "utf8mb4", timezone: "Z", dateStrings: true,
    supportBigNumbers: true, bigNumberStrings: true,
    multipleStatements: false, connectionLimit: Number(env["DB_CONNECTIONS"]) || 8,
    waitForConnections: true, queueLimit: 0, connectTimeout: 10000,
    enableKeepAlive: true,
  };
}

export function assertSupportedNode(version) {
  const [major, minor] = version.split(".").map(Number);
  if (!Number.isInteger(major) || !Number.isInteger(minor)
    || major < 22 || (major === 22 && minor < 12)) {
    throw new Error(`Node.js ${version} is installed; Node.js 22.12 or newer is required. Select a newer runtime in cPanel and restart; do not remove this check.`);
  }
}