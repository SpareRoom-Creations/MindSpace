import { format } from "date-fns";
import { Calendar, Edit3, ChevronDown, ChevronRight, CheckCircle2, Circle } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMoveCard } from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import type { Card as CardType, Column, Owner, Project } from "@shared/schema";

interface ChecklistViewProps {
  columns: Column[];
  cards: CardType[];
  owners: Owner[];
  projects: Project[];
  onEditCard: (card: CardType) => void;
}

function getOwnerColor(owner: string, owners: Owner[] = []): string {
  const ownerData = owners.find(o => o.name === owner);
  return ownerData?.color || "#6B7280";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase();
}

export function ChecklistView({ columns, cards, owners, projects, onEditCard }: ChecklistViewProps) {
  const [collapsedColumns, setCollapsedColumns] = useState<Set<number>>(new Set());
  const moveCard = useMoveCard();
  const { toast } = useToast();

  const sortedColumns = [...columns].sort((a, b) => a.position - b.position);
  const lastColumn = sortedColumns[sortedColumns.length - 1];
  const firstColumn = sortedColumns[0];

  const toggleColumn = (columnId: number) => {
    setCollapsedColumns(prev => {
      const next = new Set(prev);
      if (next.has(columnId)) {
        next.delete(columnId);
      } else {
        next.add(columnId);
      }
      return next;
    });
  };

  const handleToggleDone = async (card: CardType) => {
    if (!lastColumn || !firstColumn) return;

    const isInLastColumn = card.columnId === lastColumn.id;
    const targetColumn = isInLastColumn ? firstColumn : lastColumn;
    const targetCards = cards.filter(c => c.columnId === targetColumn.id);

    try {
      await moveCard.mutateAsync({
        cardId: card.id,
        targetColumnId: targetColumn.id,
        targetPosition: isInLastColumn ? 0 : targetCards.length,
      });
    } catch {
      toast({
        title: "Error",
        description: "Failed to update card status",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {sortedColumns.map((column) => {
        const columnCards = cards
          .filter(c => c.columnId === column.id)
          .sort((a, b) => a.position - b.position);
        const isCollapsed = collapsedColumns.has(column.id);
        const isLastColumn = column.id === lastColumn?.id;

        return (
          <div key={column.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <button
              className="w-full flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
              onClick={() => toggleColumn(column.id)}
            >
              <div className="flex items-center space-x-3">
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4 text-gray-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-gray-400" />
                )}
                <h3 className="font-semibold text-gray-900">{column.title}</h3>
                <Badge variant="secondary" className="text-xs">
                  {columnCards.length}
                </Badge>
              </div>
              {isLastColumn && (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              )}
            </button>

            {!isCollapsed && (
              <div className="border-t border-gray-100">
                {columnCards.length === 0 ? (
                  <div className="px-5 py-4 text-sm text-gray-400 italic">
                    No cards in this column
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {columnCards.map((card) => {
                      const dueDate = card.dueDate ? new Date(card.dueDate) : null;
                      const isOverdue = dueDate && dueDate < new Date();
                      const isDone = card.columnId === lastColumn?.id;

                      return (
                        <li
                          key={card.id}
                          className="flex items-center px-5 py-3 hover:bg-gray-50 transition-colors group"
                        >
                          <button
                            onClick={() => handleToggleDone(card)}
                            className="mr-4 flex-shrink-0 focus:outline-none"
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-5 w-5 text-green-500" />
                            ) : (
                              <Circle className="h-5 w-5 text-gray-300 hover:text-gray-400 transition-colors" />
                            )}
                          </button>

                          <div className="flex-1 min-w-0 mr-4 cursor-pointer" onClick={() => onEditCard(card)}>
                            <div className="flex items-center space-x-2">
                              <span className={`text-sm font-medium ${isDone ? "line-through text-gray-400" : "text-gray-900"}`}>
                                {card.title}
                              </span>
                            </div>
                            {card.description && (
                              <p className={`text-xs mt-0.5 line-clamp-1 ${isDone ? "text-gray-300" : "text-gray-500"}`}>
                                {card.description}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center space-x-3 flex-shrink-0">
                            {card.priority && card.priority !== "medium" && (
                              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                card.priority === "low" ? "bg-blue-500" :
                                card.priority === "high" ? "bg-orange-500" :
                                card.priority === "urgent" ? "bg-red-500" :
                                "bg-yellow-500"
                              }`} title={card.priority} />
                            )}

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

                            {dueDate && (
                              <div className={`flex items-center space-x-1 text-xs ${
                                isDone ? "text-gray-400" : isOverdue ? "text-red-600" : "text-amber-600"
                              }`}>
                                <Calendar className="h-3 w-3" />
                                <span>{format(dueDate, "MMM dd")}</span>
                              </div>
                            )}

                            {card.owner && (
                              <div className="flex items-center space-x-1">
                                <div
                                  className="w-5 h-5 rounded-full flex items-center justify-center"
                                  style={{ backgroundColor: getOwnerColor(card.owner, owners) }}
                                >
                                  <span className="text-white text-[10px] font-medium">
                                    {getInitials(card.owner)}
                                  </span>
                                </div>
                                <span className="text-xs text-gray-500 hidden sm:inline">
                                  {card.owner.split(" ")[0]}
                                </span>
                              </div>
                            )}

                            <Button
                              variant="ghost"
                              size="sm"
                              className="p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => onEditCard(card)}
                            >
                              <Edit3 className="h-3 w-3 text-gray-400" />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
