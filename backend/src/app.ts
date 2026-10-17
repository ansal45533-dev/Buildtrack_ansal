import express from "express";
import { apiRouter } from "./routes/index.js";
import { requestId } from "./middleware/requestId.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

export const app = express();

app.use(requestId);
app.use(express.json());
app.use("/api", apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);