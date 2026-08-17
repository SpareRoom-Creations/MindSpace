import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { BoardSummary } from "@shared/schema";

type BoardContextValue = {
  boards: BoardSummary[];
  boardId: number | null;
  currentBoard: BoardSummary | null;
  setBoardId: (id: number) => void;
  isLoading: boolean;
};

const BoardContext = createContext<BoardContextValue | null>(null);

const STORAGE_KEY = "mindspace.currentBoardId";

export function BoardProvider({ children }: { children: ReactNode }) {
  const { data: boards = [], isLoading } = useQuery<BoardSummary[]>({
    queryKey: ["/api/boards"],
    // Membership can change from another device (invites/removals),
    // so keep the board list reasonably fresh.
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const [boardId, setBoardIdState] = useState<number | null>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    const id = raw ? parseInt(raw) : NaN;
    return isNaN(id) ? null : id;
  });

  // Keep selection valid: fall back to the first board the user can access
  useEffect(() => {
    if (boards.length === 0) return;
    if (boardId === null || !boards.some((b) => b.id === boardId)) {
      setBoardIdState(boards[0].id);
      localStorage.setItem(STORAGE_KEY, String(boards[0].id));
    }
  }, [boards, boardId]);

  const setBoardId = (id: number) => {
    setBoardIdState(id);
    localStorage.setItem(STORAGE_KEY, String(id));
  };

  const currentBoard = boards.find((b) => b.id === boardId) ?? null;

  return (
    <BoardContext.Provider value={{ boards, boardId, currentBoard, setBoardId, isLoading }}>
      {children}
    </BoardContext.Provider>
  );
}

export function useBoard(): BoardContextValue {
  const ctx = useContext(BoardContext);
  if (!ctx) throw new Error("useBoard must be used within a BoardProvider");
  return ctx;
}

/** Current board id, or null while boards are loading. */
export function useBoardId(): number | null {
  return useBoard().boardId;
}
