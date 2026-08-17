import type { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { verifyToken } from "@clerk/backend";
import { storage } from "./storage";
import { getUserEmail } from "./auth";

type Client = {
  ws: WebSocket;
  userId: string;
  boardId: number | null;
};

const clients = new Set<Client>();

export function setupRealtime(server: Server) {
  // noServer + manual routing so we don't swallow other upgrade requests
  // (e.g. Vite's HMR websocket in development).
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    let pathname = "";
    try {
      pathname = new URL(req.url ?? "", "http://localhost").pathname;
    } catch {
      /* ignore */
    }
    if (pathname !== "/ws") return; // let other listeners (Vite HMR) handle it
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (ws) => {
    const client: Client = { ws, userId: "", boardId: null };
    clients.add(client);

    ws.on("message", async (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (msg.type === "join" && typeof msg.token === "string" && typeof msg.boardId === "number") {
        try {
          const payload = await verifyToken(msg.token, {
            secretKey: process.env.CLERK_SECRET_KEY!,
          });
          const userId = payload.sub;
          const email = await getUserEmail(userId);
          const allowed = await storage.hasBoardAccess(msg.boardId, userId, email);
          if (!allowed) {
            ws.send(JSON.stringify({ type: "error", message: "No access to board" }));
            return;
          }
          client.userId = userId;
          client.boardId = msg.boardId;
          ws.send(JSON.stringify({ type: "joined", boardId: msg.boardId }));
        } catch {
          ws.send(JSON.stringify({ type: "error", message: "Invalid token" }));
        }
      }
    });

    ws.on("close", () => clients.delete(client));
    ws.on("error", () => clients.delete(client));
  });
}

/** Notify all clients viewing a board that its data changed (last-write-wins). */
export function broadcastBoardChange(boardId: number, originUserId?: string) {
  const msg = JSON.stringify({ type: "board:changed", boardId });
  for (const c of Array.from(clients)) {
    if (c.boardId === boardId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(msg);
    }
  }
}
