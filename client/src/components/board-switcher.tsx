import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, Trash2, Check, Download, Upload, Cloud, CloudOff, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import { useBoard } from "@/lib/board-context";
import { useToast } from "@/hooks/use-toast";
import { askConfirm } from "@/lib/confirm";
import { exportAll, importAll, getSyncStatus, onSyncStatus, type SyncStatus } from "@/lib/local-api";
import type { BoardSummary } from "@shared/schema";

const STATUS_LABEL: Record<SyncStatus, string> = {
  loading: "Loading…",
  cloud: "Saved to your account, synced across devices",
  local: "Saved in this browser only",
  offline: "Can't reach your saved data right now",
  "no-access": "View only: this board belongs to someone else",
};

function useSyncStatus() {
  const [s, setS] = useState<SyncStatus>(getSyncStatus());
  useEffect(() => { const off = onSyncStatus(setS); return () => { off(); }; }, []);
  return s;
}

async function saveBackup(): Promise<boolean> {
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `mindspace-backup-${stamp}.json`;
  const text = JSON.stringify(exportAll(), null, 2);
  const claude: any = (window as any).claude;
  const downloads = claude?.use ? await claude.use("downloads").catch(() => null) : null;
  if (downloads) {
    await downloads.save({ filename, data: new Blob([text], { type: "application/json" }) });
    return true;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

export function BoardSwitcher() {
  const { boards, currentBoard, setBoardId } = useBoard();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const status = useSyncStatus();
  const fileRef = useRef<HTMLInputElement>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");

  const createBoard = useMutation({
    mutationFn: async (name: string): Promise<BoardSummary> => {
      const res = await apiRequest("POST", "/api/boards", { name });
      return res.json();
    },
    onSuccess: (board) => {
      queryClient.invalidateQueries({ queryKey: ["/api/boards"] });
      setBoardId(board.id);
      setShowCreate(false);
      setNewBoardName("");
    },
    onError: () => toast({ title: "Couldn't create board", variant: "destructive" }),
  });

  const deleteBoard = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/boards/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/boards"] });
      toast({ title: "Board deleted" });
    },
    onError: (e: any) =>
      toast({ title: "Couldn't delete board", description: String(e?.message ?? ""), variant: "destructive" }),
  });

  const handleImport = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      const { boards: b, cards } = await importAll(data);
      await queryClient.invalidateQueries();
      toast({ title: "Imported", description: `Added ${b} board${b === 1 ? "" : "s"} and ${cards} card${cards === 1 ? "" : "s"}. Switch boards from this menu.` });
    } catch (e: any) {
      toast({ title: "Couldn't import that file", description: String(e?.message ?? "It isn't a MindSpace backup."), variant: "destructive" });
    }
  };

  const StatusIcon = status === "cloud" ? Cloud : status === "local" ? HardDrive : CloudOff;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 px-2 max-w-[180px]" data-testid="button-board-switcher">
            <span className="truncate font-medium">{currentBoard?.name ?? "Boards"}</span>
            <ChevronDown className="h-4 w-4 ml-1 flex-shrink-0 text-gray-400" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuLabel className="text-xs font-normal text-gray-500 flex items-start gap-2">
            <StatusIcon className={`h-3.5 w-3.5 mt-0.5 flex-shrink-0 ${status === "offline" || status === "no-access" ? "text-amber-500" : "text-emerald-600"}`} />
            <span>{STATUS_LABEL[status]}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {boards.map((b) => (
            <DropdownMenuItem key={b.id} onClick={() => setBoardId(b.id)} data-testid={`board-item-${b.id}`}>
              {b.id === currentBoard?.id ? (
                <Check className="h-4 w-4 mr-2 text-indigo-600" />
              ) : (
                <span className="w-4 mr-2" />
              )}
              <span className="truncate flex-1">{b.name}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setShowCreate(true)} data-testid="button-new-board">
            <Plus className="h-4 w-4 mr-2" />New board
          </DropdownMenuItem>
          {boards.length > 1 && (
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600"
              onClick={async () => {
                if (currentBoard && await askConfirm(`Delete "${currentBoard.name}" and everything on it? This can't be undone.`)) {
                  deleteBoard.mutate(currentBoard.id);
                }
              }}
            >
              <Trash2 className="h-4 w-4 mr-2" />Delete this board
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => saveBackup().catch(() => toast({ title: "Backup not saved", description: "The download was cancelled or blocked." }))}
            data-testid="button-backup"
          >
            <Download className="h-4 w-4 mr-2" />Download a backup
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => fileRef.current?.click()} data-testid="button-import">
            <Upload className="h-4 w-4 mr-2" />Import boards from a file
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <input
        ref={fileRef}
        id="import-file"
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) handleImport(f);
        }}
      />

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New board</DialogTitle>
            <DialogDescription>A fresh board with its own columns, projects and owners.</DialogDescription>
          </DialogHeader>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newBoardName.trim()) createBoard.mutate(newBoardName.trim());
            }}
          >
            <Input
              autoFocus
              id="new-board-name"
              placeholder="Board name"
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              data-testid="input-board-name"
            />
            <Button type="submit" disabled={!newBoardName.trim() || createBoard.isPending} data-testid="button-create-board">
              Create
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
