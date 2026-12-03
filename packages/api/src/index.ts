import express from "express";
import { config } from "./config.js";
import { pool } from "./db.js";
import { errorHandler } from "./middleware/errors.js";
import { authRouter } from "./modules/auth/routes.js";
import { clientsRouter } from "./modules/clients/routes.js";
import { sitesRouter } from "./modules/sites/routes.js";
import { pagesRouter } from "./modules/pages/routes.js";
import { activityRouter } from "./modules/activity/routes.js";

const app = express();
app.use(express.json());

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "db unreachable" });
  }
});

app.use("/auth", authRouter);
app.use("/clients", clientsRouter);
app.use("/sites", sitesRouter);
app.use("/pages", pagesRouter);
app.use("/activity", activityRouter);

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`brandiv api listening on :${config.port}`);
});

export { app };
