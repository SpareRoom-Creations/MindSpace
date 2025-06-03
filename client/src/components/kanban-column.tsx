import { useState } from "react";
import { Plus, MoreHorizontal, Trash2 } from "lucide-react";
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
}

const columnIndicatorColors: Record<string, string> = {
  "To Do": "bg-gray-400",
  "Doing": "bg-amber-400",
  "Done": "bg-green-500",
  default: "bg-blue-400",
};

function getColumnColor(title: string): string {
  return columnIndicatorColors[title] || columnIndicatorColors.default;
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
  projects
}: KanbanColumnProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(column.title);

  const handleTitleSubmit = () => {
    if (title.trim() && title !== column.title) {
      onUpdateColumn(column.id, title.trim());
    }
    setIsEditing(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleTitleSubmit();
    } else if (e.key === "Escape") {
      setTitle(column.title);
      setIsEditing(false);
    }
  };

  return (
    <div className="flex-shrink-0 w-80 bg-white rounded-xl shadow-sm border border-gray-200">
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${getColumnColor(column.title)}`} />
            {isEditing ? (
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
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
            <Badge variant="secondary" className="text-xs">
              {cards.length}
            </Badge>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="p-1">
                  <MoreHorizontal className="h-4 w-4 text-gray-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => onAddCard(column.id)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Card
                </DropdownMenuItem>
                {canDelete && (
                  <DropdownMenuItem 
                    onClick={() => onDeleteColumn(column.id)}
                    className="text-red-600"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Column
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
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
              <Draggable 
                key={card.id} 
                draggableId={card.id.toString()} 
                index={index}
              >
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                  >
                    <KanbanCard
                      card={card}
                      onEdit={onEditCard}
                      isDragging={snapshot.isDragging}
                      owners={owners}
                      projects={projects}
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
