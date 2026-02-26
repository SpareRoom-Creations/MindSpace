import { format } from "date-fns";
import { Calendar, Edit3 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Card as CardType, Owner, Project } from "@shared/schema";

interface KanbanCardProps {
  card: CardType;
  onEdit: (card: CardType) => void;
  isDragging?: boolean;
  owners?: Owner[];
  projects?: Project[];
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map(n => n[0])
    .join("")
    .toUpperCase();
}

function getOwnerColor(owner: string, owners: Owner[] = []): string {
  const ownerData = owners.find(o => o.name === owner);
  return ownerData?.color || "#6B7280";
}

const priorityConfig: Record<string, { label: string; color: string; dot: string }> = {
  low: { label: "Low", color: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-500" },
  medium: { label: "Med", color: "bg-yellow-50 text-yellow-700 border-yellow-200", dot: "bg-yellow-500" },
  high: { label: "High", color: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
  urgent: { label: "Urgent", color: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500" },
};

export function KanbanCard({ card, onEdit, isDragging, owners = [], projects = [] }: KanbanCardProps) {
  const dueDate = card.dueDate ? new Date(card.dueDate) : null;
  const isOverdue = dueDate && dueDate < new Date();
  const priority = priorityConfig[card.priority || "medium"];
  
  return (
    <Card 
      className={`p-4 hover:shadow-md transition-shadow cursor-move group ${
        isDragging ? "opacity-50 rotate-2 scale-105 shadow-xl" : ""
      }`}
      onDoubleClick={() => onEdit(card)}
    >
      <div className="flex items-start justify-between mb-2">
        <h3 className="font-medium text-gray-900 text-sm line-clamp-2">
          {card.title}
        </h3>
        <Button
          variant="ghost"
          size="sm"
          className="p-1 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(card);
          }}
        >
          <Edit3 className="h-3 w-3 text-gray-400" />
        </Button>
      </div>
      
      <div className="flex items-center space-x-2 mb-3">
        {card.project && (
          <Badge 
            variant="secondary" 
            className="text-xs"
            style={{
              backgroundColor: projects.find(p => p.name === card.project)?.color || undefined,
              color: projects.find(p => p.name === card.project)?.color ? 'white' : undefined
            }}
          >
            {card.project}
          </Badge>
        )}
        {priority && (
          <Badge variant="outline" className={`text-xs border ${priority.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${priority.dot} mr-1`} />
            {priority.label}
          </Badge>
        )}
      </div>
      
      {card.description && (
        <p className="text-gray-600 text-xs mb-3 line-clamp-2">
          {card.description}
        </p>
      )}
      
      <div className="flex items-center justify-between text-xs">
        {dueDate && (
          <div className={`flex items-center space-x-1 ${
            isOverdue ? "text-red-600" : "text-amber-600"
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
              <span className="text-white text-xs font-medium">
                {getInitials(card.owner)}
              </span>
            </div>
            <span className="text-gray-500">{card.owner.split(" ")[0]}</span>
          </div>
        )}
      </div>
    </Card>
  );
}
