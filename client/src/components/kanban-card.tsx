import { format } from "date-fns";
import { Calendar, Edit3, User } from "lucide-react";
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

const projectColors: Record<string, string> = {
  "Website Redesign": "bg-blue-100 text-blue-700",
  "Mobile App": "bg-green-100 text-green-700",
  "Marketing Campaign": "bg-purple-100 text-purple-700",
  default: "bg-gray-100 text-gray-700",
};

const ownerColors: Record<string, string> = {
  "John Smith": "bg-blue-500",
  "Sarah Johnson": "bg-pink-500",
  "Mike Chen": "bg-green-500",
  default: "bg-gray-500",
};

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

function getProjectColor(project: string, projects: Project[] = []): string {
  const projectData = projects.find(p => p.name === project);
  if (projectData?.color) {
    return `text-white`;
  }
  return projectColors[project] || projectColors.default;
}

export function KanbanCard({ card, onEdit, isDragging, owners = [], projects = [] }: KanbanCardProps) {
  const dueDate = card.dueDate ? new Date(card.dueDate) : null;
  const isOverdue = dueDate && dueDate < new Date();
  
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
      
      {card.project && (
        <div className="mb-3">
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
        </div>
      )}
      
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
