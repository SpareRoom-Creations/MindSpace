import { useState, useRef } from "react";
import { Plus, MoreHorizontal, Trash2, Link, Loader2 } from "lucide-react";
import { Droppable, Draggable } from "@/lib/dnd";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { KanbanCard } from "./kanban-card";
import { useCreateCard } from "@/hooks/use-kanban";
import { apiRequest } from "@/lib/queryClient";
import type { Column, Card, Owner, Project } from "@shared/schema";

interface KanbanColumnProps {
  column: Column;
  cards: Card[];
  onEditCard: (card: Card) => void;
  onAddCard: (columnId: number) => void;
  onUpdateColumn: (id: number, title: string) => void;
  onDeleteColumn: (id: number) => void;
  canDelete: boolean;
  owners: Owner[];
  projects: Project[];
  highlightedIds?: Set<number> | null;
}

const columnCaptions: Record<string, string> = {
  "Inbox / Scratchpad":   "The Braindump List",
  "Backlog / Ideas":      "The Someday List",
  "Queue / To Do":        "The Next List",
  "Active / In Progress": "The Doing List",
  "Archived / Done":      "The Completed List",
};

const columnIndicatorColors: Record<string, string> = {
  "Inbox / Scratchpad":   "bg-indigo-400",
  "Backlog / Ideas":      "bg-purple-400",
  "Queue / To Do":        "bg-orange-400",
  "Active / In Progress": "bg-amber-400",
  "Archived / Done":      "bg-green-500",
  "To Do":                "bg-gray-400",
  "Doing":                "bg-amber-400",
  "Done":                 "bg-green-500",
  default:                "bg-blue-400",
};

function getColumnColor(title: string): string {
  return columnIndicatorColors[title] || columnIndicatorColors.default;
}

function isUrl(str: string): boolean {
  try {
    const u = new URL(str);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function KanbanColumn({
  column,
  cards,
  onEditCard,
  onAddCard,
  onUpdateColumn,
  onDeleteColumn,
  canDelete,
  owners,
  projects,
  highlightedIds = null,
}: KanbanColumnProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(column.title);
  const [quickPaste, setQuickPaste] = useState("");
  const [quickPasteLoading, setQuickPasteLoading] = useState(false);
  const quickPasteRef = useRef<HTMLInputElement>(null);
  const createCard = useCreateCard();

  const handleTitleSubmit = () => {
    if (title.trim() && title !== column.title) {
      onUpdateColumn(column.id, title.trim());
    }
    setIsEditing(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleTitleSubmit();
    else if (e.key === "Escape") { setTitle(column.title); setIsEditing(false); }
  };

  const handleQuickPaste = async (e: React.KeyboardEvent<HTMLInputElement> | React.ClipboardEvent<HTMLInputElement>, pastedValue?: string) => {
    const value = pastedValue ?? quickPaste;
    if (!isUrl(value.trim())) return;

    setQuickPasteLoading(true);
    try {
      let cardTitle = value;
      let linkPreviewData = null;
      let autoTags: string[] = [];
      let timeToConsume = "";

      try {
        const res = await apiRequest("POST", "/api/link-preview", { url: value.trim() });
        const data = await res.json();
        if (data.title) cardTitle = data.title;
        linkPreviewData = data;
        autoTags = data.autoTags || [];
        timeToConsume = data.timeToConsume || "";
      } catch {
        // Use URL as title fallback
      }

      await createCard.mutateAsync({
        title: cardTitle,
        columnId: column.id,
        position: 0,
        cardType: "bookmark",
        linkUrl: value.trim(),
        linkPreviewData,
        autoTags: autoTags.length > 0 ? autoTags : null,
        timeToConsume: timeToConsume || null,
        priority: "medium",
      } as any);

      setQuickPaste("");
      quickPasteRef.current?.blur();
    } catch {
      // silently fail
    } finally {
      setQuickPasteLoading(false);
    }
  };

  const handleQuickPasteKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && quickPaste.trim()) {
      handleQuickPaste(e);
    } else if (e.key === "Escape") {
      setQuickPaste("");
      quickPasteRef.current?.blur();
    }
  };

  const handleQuickPasteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuickPaste(value);
    if (isUrl(value.trim())) {
      handleQuickPaste(e as any, value.trim());
    }
  };

  return (
    <div className="flex-shrink-0 w-[85vw] sm:w-80 bg-white rounded-xl shadow-sm border border-gray-200">
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${getColumnColor(column.title)}`} />
            {isEditing ? (
              <Input
                value={title}
                onChange={e => setTitle(e.target.value)}
                onBlur={handleTitleSubmit}
                onKeyDown={handleKeyPress}
                className="font-semibold text-gray-900 bg-transparent border-none outline-none focus:bg-gray-50 px-1 py-1 rounded h-auto"
                autoFocus
              />
            ) : (
              <button
                onClick={() => setIsEditing(true)}
                className="font-semibold text-gray-900 hover:bg-gray-50 px-1 py-1 rounded transition-colors"
              >
                {column.title}
              </button>
            )}
          </div>
          <div className="flex items-center space-x-1">
            <Badge variant="secondary" className="text-xs">{cards.length}</Badge>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="p-1">
                  <MoreHorizontal className="h-4 w-4 text-gray-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => onAddCard(column.id)}>
                  <Plus className="h-4 w-4 mr-2" />Add Card
                </DropdownMenuItem>
                {canDelete && (
                  <DropdownMenuItem onClick={() => onDeleteColumn(column.id)} className="text-red-600">
                    <Trash2 className="h-4 w-4 mr-2" />Delete Column
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {columnCaptions[column.title] && (
          <p className="text-xs text-gray-400 mt-1 pl-5">{columnCaptions[column.title]}</p>
        )}

        {/* Quick Paste URL input */}
        <div className="relative mt-3">
          <Link className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-300 pointer-events-none" />
          {quickPasteLoading && (
            <Loader2 className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-purple-400 animate-spin" />
          )}
          <Input
            ref={quickPasteRef}
            value={quickPaste}
            onChange={handleQuickPasteChange}
            onKeyDown={handleQuickPasteKeyDown}
            placeholder="Paste a URL to quick-save..."
            className="pl-7 pr-7 h-8 text-xs text-gray-500 placeholder:text-gray-300 border-dashed border-gray-200 focus:border-purple-300 focus:ring-purple-100"
            disabled={quickPasteLoading}
          />
        </div>
      </div>

      <Droppable droppableId={column.id.toString()}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`p-4 space-y-3 min-h-96 ${
              snapshot.isDraggingOver ? "bg-blue-50 border-2 border-dashed border-blue-300" : ""
            }`}
          >
            {cards.map((card, index) => (
              <Draggable key={card.id} draggableId={card.id.toString()} index={index}>
                {(provided, snapshot) => (
                  <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                    <KanbanCard
                      card={card}
                      onEdit={onEditCard}
                      isDragging={snapshot.isDragging}
                      owners={owners}
                      projects={projects}
                      highlightedIds={highlightedIds}
                    />
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}

            <Button
              variant="ghost"
              className="w-full p-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-gray-400 hover:text-gray-600 transition-colors text-sm"
              onClick={() => onAddCard(column.id)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add a card
            </Button>
          </div>
        )}
      </Droppable>
    </div>
  );
}
