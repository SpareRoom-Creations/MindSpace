import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useClerk, useUser } from "@clerk/react";
import { ChevronDown, Plus, Share2, LogOut, Trash2, Check, Crown, UserRound } from "lucide-react";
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
import type { BoardMember, BoardSummary } from "@shared/schema";

export function BoardSwitcher() {
  const { boards, currentBoard, setBoardId } = useBoard();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [showCreate, setShowCreate] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");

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

  const { data: members = [] } = useQuery<BoardMember[]>({
    queryKey: ["/api/boards", currentBoard?.id, "members"],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/boards/${currentBoard!.id}/members`);
      return res.json();
    },
    enabled: showShare && !!currentBoard,
  });

  const addMember = useMutation({
    mutationFn: async (email: string) =>
      apiRequest("POST", `/api/boards/${currentBoard!.id}/members`, { email }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/boards", currentBoard?.id, "members"] });
      setInviteEmail("");
      toast({ title: "Invited", description: "They'll see this board when they sign in with that email." });
    },
    onError: (e: any) =>
      toast({ title: "Couldn't invite", description: String(e?.message ?? ""), variant: "destructive" }),
  });

  const removeMember = useMutation({
    mutationFn: async (memberId: number) =>
      apiRequest("DELETE", `/api/boards/${currentBoard!.id}/members/${memberId}`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["/api/boards", currentBoard?.id, "members"] }),
  });

  const isOwner = currentBoard?.role === "owner";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 px-2 max-w-[180px]" data-testid="button-board-switcher">
            <span className="truncate font-medium">{currentBoard?.name ?? "Boards"}</span>
            <ChevronDown className="h-4 w-4 ml-1 flex-shrink-0 text-gray-400" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="text-xs text-gray-500 truncate">
            {user?.primaryEmailAddress?.emailAddress}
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
              {b.role === "owner" ? (
                <Crown className="h-3.5 w-3.5 text-amber-500 ml-2" />
              ) : (
                <UserRound className="h-3.5 w-3.5 text-gray-400 ml-2" />
              )}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setShowCreate(true)} data-testid="button-new-board">
            <Plus className="h-4 w-4 mr-2" />New board
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setShowShare(true)} disabled={!currentBoard} data-testid="button-share-board">
            <Share2 className="h-4 w-4 mr-2" />Share this board
          </DropdownMenuItem>
          {isOwner && boards.filter((b) => b.role === "owner").length > 1 && (
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600"
              onClick={() => {
                if (currentBoard && window.confirm(`Delete "${currentBoard.name}" and everything on it?`)) {
                  deleteBoard.mutate(currentBoard.id);
                }
              }}
            >
              <Trash2 className="h-4 w-4 mr-2" />Delete this board
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => signOut({ redirectUrl: "/" })} data-testid="button-sign-out">
            <LogOut className="h-4 w-4 mr-2" />Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Create board */}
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

      {/* Share board */}
      <Dialog open={showShare} onOpenChange={setShowShare}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share "{currentBoard?.name}"</DialogTitle>
            <DialogDescription>
              {isOwner
                ? "Invite someone by email. They get full access to this board when they sign in with that address."
                : "Only the board owner can invite or remove members."}
            </DialogDescription>
          </DialogHeader>

          {isOwner && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (inviteEmail.trim()) addMember.mutate(inviteEmail.trim());
              }}
            >
              <Input
                type="email"
                placeholder="friend@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                data-testid="input-invite-email"
              />
              <Button type="submit" disabled={!inviteEmail.trim() || addMember.isPending} data-testid="button-invite">
                Invite
              </Button>
            </form>
          )}

          <div className="space-y-1">
            {members.length === 0 ? (
              <p className="text-sm text-gray-500">No one else has access yet.</p>
            ) : (
              members.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-gray-50">
                  <div className="min-w-0">
                    <p className="text-sm text-gray-900 truncate">{m.email}</p>
                    <p className="text-xs text-gray-400">{m.userId ? "Joined" : "Invited — hasn't signed in yet"}</p>
                  </div>
                  {isOwner && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-red-500 hover:text-red-600"
                      onClick={() => removeMember.mutate(m.id)}
                      data-testid={`button-remove-member-${m.id}`}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
