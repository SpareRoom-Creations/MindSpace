import { askConfirm } from "@/lib/confirm";
import { format } from "date-fns";
import { Link } from "wouter";
import { ArrowLeft, Archive, RotateCcw, Trash2, Calendar, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useArchivedCards, useUnarchiveCard, useDeleteCard, useKanbanData } from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import type { Card as CardType } from "@shared/schema";

function getOwnerColor(owner: string, owners: { name: string; color: string | null }[] = []): string {
  const ownerData = owners.find(o => o.name === owner);
  return ownerData?.color || "#6B7280";
}

function getInitials(name: string): string {
  return name.split(" ").map(n => n[0]).join("").toUpperCase();
}

const priorityConfig: Record<string, { label: string; dot: string }> = {
  low: { label: "Low", dot: "bg-blue-500" },
  medium: { label: "Med", dot: "bg-yellow-500" },
  high: { label: "High", dot: "bg-orange-500" },
  urgent: { label: "Urgent", dot: "bg-red-500" },
};

export default function ArchivePage() {
  const [search, setSearch] = useState("");
  const { data: archivedCards, isLoading } = useArchivedCards();
  const { data: kanbanData } = useKanbanData();
  const unarchiveCard = useUnarchiveCard();
  const deleteCard = useDeleteCard();
  const { toast } = useToast();

  const projects = kanbanData?.projects || [];
  const owners = kanbanData?.owners || [];

  const filteredCards = (archivedCards || []).filter(card => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      card.title.toLowerCase().includes(q) ||
      (card.project || "").toLowerCase().includes(q) ||
      (card.owner || "").toLowerCase().includes(q) ||
      (card.description || "").toLowerCase().includes(q)
    );
  });

  const handleUnarchive = async (card: CardType) => {
    try {
      await unarchiveCard.mutateAsync(card.id);
      toast({ title: "Restored", description: `"${card.title}" moved back to the board` });
    } catch {
      toast({ title: "Error", description: "Failed to restore card", variant: "destructive" });
    }
  };

  const handleDelete = async (card: CardType) => {
    if (!await askConfirm(`Permanently delete "${card.title}"? This cannot be undone.`)) return;
    try {
      await deleteCard.mutateAsync(card.id);
      toast({ title: "Deleted", description: "Card permanently deleted" });
    } catch {
      toast({ title: "Error", description: "Failed to delete card", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <div className="h-screen overflow-y-auto bg-gray-50">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading archive...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-y-auto bg-gray-50">
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Board
                </Button>
              </Link>
              <div className="flex items-center space-x-2">
                <Archive className="h-5 w-5 text-gray-600" />
                <h1 className="text-2xl font-bold text-gray-900">Archive</h1>
              </div>
              <Badge variant="secondary">{archivedCards?.length || 0} cards</Badge>
            </div>
          </div>
          <p className="text-sm text-gray-500 mt-2">
            Cards in the Done column are automatically archived after 30 days. You can restore or permanently delete them here.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search archived cards..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <div className="text-center py-16">
            <Archive className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-500">
              {search ? "No matching archived cards" : "No archived cards"}
            </h3>
            <p className="text-sm text-gray-400 mt-1">
              {search ? "Try a different search term" : "Cards in Done for 30+ days will appear here"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCards.map((card) => {
              const dueDate = card.dueDate ? new Date(card.dueDate) : null;
              const archivedDate = card.archivedAt ? new Date(card.archivedAt) : null;
              const priority = priorityConfig[card.priority || "medium"];

              return (
                <div
                  key={card.id}
                  className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0 mr-4">
                      <h3 className="font-medium text-gray-900 mb-1">{card.title}</h3>
                      {card.description && (
                        <p className="text-sm text-gray-500 line-clamp-2 mb-2">{card.description}</p>
                      )}
                      <div className="flex items-center flex-wrap gap-2">
                        {card.project && (
                          <Badge
                            variant="secondary"
                            className="text-xs"
                            style={{
                              backgroundColor: projects.find(p => p.name === card.project)?.color || undefined,
                              color: projects.find(p => p.name === card.project)?.color ? "white" : undefined,
                            }}
                          >
                            {card.project}
                          </Badge>
                        )}
                        {priority && (
                          <Badge variant="outline" className="text-xs">
                            <span className={`w-1.5 h-1.5 rounded-full ${priority.dot} mr-1`} />
                            {priority.label}
                          </Badge>
                        )}
                        {dueDate && (
                          <div className="flex items-center space-x-1 text-xs text-gray-500">
                            <Calendar className="h-3 w-3" />
                            <span>{format(dueDate, "MMM dd, yyyy")}</span>
                          </div>
                        )}
                        {card.owner && (
                          <div className="flex items-center space-x-1">
                            <div
                              className="w-4 h-4 rounded-full flex items-center justify-center"
                              style={{ backgroundColor: getOwnerColor(card.owner, owners) }}
                            >
                              <span className="text-white text-[8px] font-medium">
                                {getInitials(card.owner)}
                              </span>
                            </div>
                            <span className="text-xs text-gray-500">{card.owner}</span>
                          </div>
                        )}
                        {archivedDate && (
                          <span className="text-xs text-gray-400">
                            Archived {format(archivedDate, "MMM dd, yyyy")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 flex-shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleUnarchive(card)}
                        disabled={unarchiveCard.isPending}
                      >
                        <RotateCcw className="h-3 w-3 mr-1" />
                        Restore
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(card)}
                        disabled={deleteCard.isPending}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
