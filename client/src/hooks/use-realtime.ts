import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { useBoardId } from "@/lib/board-context";

/**
 * Keeps the current board live across devices: opens a WebSocket to the
 * server, joins the current board's room, and invalidates the kanban query
 * whenever another client changes the board (last-write-wins).
 */
export function useRealtimeBoard() {
  const boardId = useBoardId();
  const queryClient = useQueryClient();
  const { getToken } = useAuth();
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!boardId) return;
    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    function connect() {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = async () => {
        const token = await getToken();
        if (ws.readyState === WebSocket.OPEN && token) {
          ws.send(JSON.stringify({ type: "join", boardId, token }));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "board:changed" && msg.boardId === boardId) {
            queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
            queryClient.invalidateQueries({ queryKey: ["/api/cards/archived"] });
            queryClient.invalidateQueries({ queryKey: ["/api/boards"] });
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!disposed) {
          retryTimer = setTimeout(connect, 3000);
        }
      };
    }

    connect();
    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [boardId, queryClient, getToken]);
}
