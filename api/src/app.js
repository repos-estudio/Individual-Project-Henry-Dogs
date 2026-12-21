const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const bodyParser = require("body-parser");
const morgan = require("morgan");
const routes = require("./routes/index.js");
const { syncDatabase } = require("./db.js");

const server = express();

server.name = "API";

const localOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"];
const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

server.use(
  cors({
    origin(origin, callback) {
      const isPreviewHost =
        origin &&
        (/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin) ||
          /^https:\/\/[a-z0-9-]+\.netlify\.app$/.test(origin));

      if (
        !origin ||
        localOrigins.includes(origin) ||
        configuredOrigins.includes(origin) ||
        isPreviewHost
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);

server.use(bodyParser.urlencoded({ extended: true, limit: "50mb" }));
server.use(bodyParser.json({ limit: "50mb" }));
server.use(cookieParser());
server.use(morgan("dev"));

// Rutas de salud que no dependen de la base de datos.
server.get("/", (req, res) => {
  res.json({
    name: "Henry Dogs API",
    status: "ok",
    routes: ["/dogs", "/temperaments", "/search?name=", "/health"],
  });
});
server.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Prepara las tablas (sin borrar datos) también en funciones serverless de Vercel.
server.use(async (req, res, next) => {
  try {
    await syncDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

server.use("/", routes);

// Error catching endware.
server.use((err, req, res, next) => {
  // eslint-disable-line no-unused-vars
  const status = err.status || 500;
  const message = err.message || err;
  console.error(err);
  res.status(status).send(message);
});

module.exports = server;
