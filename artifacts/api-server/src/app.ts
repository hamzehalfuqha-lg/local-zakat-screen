import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import redirectRouter from "./routes/redirect";
import { logger } from "./lib/logger";

const app: Express = express();
// Behind the Replit proxy: use X-Forwarded-For for req.ip (scan de-duplication).
app.set("trust proxy", true);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          // Never log private admin link tokens.
          url: req.url?.split("?")[0]?.replace(/\/admin\/[^/]+/, "/admin/[redacted]"),
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json({ limit: "1mb" })); // saved screens can carry a small logo image
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);
// QR redirect lives outside /api so codes stay short: /s/:boardId/:campaignId
app.use(redirectRouter);

export default app;
