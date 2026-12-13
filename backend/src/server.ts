import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api", (_request, response) => {
  response.status(404).json({
    error: { code: "NOT_FOUND", message: "API endpoint not found." },
  });
});

const server = app.listen(port);
server.once("listening", () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`Backend listening on port ${address.port}`);
  }
});
