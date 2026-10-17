import express from "express";

const app = express();
const PORT = 4000;

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "buildtrack-api" });
});

app.listen(PORT, () => {
  console.log(`BuildTrack API running on http://localhost:${PORT}`);
});