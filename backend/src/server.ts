import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

const server = app.listen(port);
server.once("listening", () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`Backend listening on port ${address.port}`);
  }
});
