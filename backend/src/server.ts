import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 3000);
const server = createApp().listen(port);

server.once("listening", () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`Backend listening on port ${address.port}`);
  }
});
