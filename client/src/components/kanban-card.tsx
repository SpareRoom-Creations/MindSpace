import { format } from "date-fns";
import { Calendar, Edit3, Link, ShoppingBag, Lightbulb, ClipboardList, CheckSquare, Package, Truck, MapPin, Home } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Card as CardType, Owner, Project, ChecklistItem, LinkPreview, ShippingStage } from "@shared/schema";

interface KanbanCardProps {
  card: CardType;
  onEdit: (card: CardType) => void;
  isDragging?: boolean;
  owners?: Owner[];
  projects?: Project[];
}

function getInitials(name: string): string {
  return name.split(" ").map(n => n[0]).join("").toUpperCase();
}

function getOwnerColor(owner: string, owners: Owner[] = []): string {
  const ownerData = owners.find(o => o.name === owner);
  return ownerData?.color || "#6B7280";
}

const priorityConfig: Record<string, { label: string; color: string; dot: string }> = {
  low:    { label: "Low",    color: "bg-blue-50 text-blue-700 border-blue-200",     dot: "bg-blue-500" },
  medium: { label: "Med",    color: "bg-yellow-50 text-yellow-700 border-yellow-200", dot: "bg-yellow-500" },
  high:   { label: "High",   color: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
  urgent: { label: "Urgent", color: "bg-red-50 text-red-700 border-red-200",        dot: "bg-red-500" },
};

const SHIPPING_STAGES: { value: ShippingStage; label: string; icon: typeof Package }[] = [
  { value: "ordered",          label: "Ordered",         icon: Package },
  { value: "shipped",          label: "Shipped",         icon: Truck },
  { value: "out_for_delivery", label: "Out for Delivery", icon: MapPin },
  { value: "arrived",          label: "Arrived",         icon: Home },
];

const typeIconMap: Record<string, { icon: typeof ClipboardList; color: string }> = {
  task:     { icon: ClipboardList, color: "text-blue-400" },
  idea:     { icon: Lightbulb,     color: "text-amber-400" },
  purchase: { icon: ShoppingBag,   color: "text-emerald-500" },
};

export function KanbanCard({ card, onEdit, isDragging, owners = [], projects = [] }: KanbanCardProps) {
  const dueDate = card.dueDate ? new Date(card.dueDate) : null;
  const isOverdue = dueDate && dueDate < new Date();
  const priority = priorityConfig[card.priority || "medium"];
  const cardType = card.cardType || "task";
  const TypeInfo = typeIconMap[cardType] || typeIconMap.task;
  const TypeIcon = TypeInfo.icon;

  const checklist = (card.checklistItems as ChecklistItem[] | null) || [];
  const checkedCount = checklist.filter(i => i.checked).length;
  const linkPreview = (card.linkPreviewData as LinkPreview | null);
  const shippingStage = card.shippingStage as ShippingStage | null;
  const stageIndex = shippingStage ? SHIPPING_STAGES.findIndex(s => s.value === shippingStage) : -1;
  const StageIcon = stageIndex >= 0 ? SHIPPING_STAGES[stageIndex].icon : null;

  return (
    <Card
      className={`overflow-hidden hover:shadow-md transition-shadow cursor-move group ${
        isDragging ? "opacity-50 rotate-2 scale-105 shadow-xl" : ""
      }`}
      onDoubleClick={() => onEdit(card)}
    >
      {/* Cover image — purchase item image or idea link preview image */}
      {card.imageUrl && cardType === "purchase" && (
        <div className="h-28 overflow-hidden bg-gray-100">
          <img src={card.imageUrl} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.parentElement!.style.display = "none")} />
        </div>
      )}
      {cardType === "idea" && linkPreview?.image && !card.imageUrl && (
        <div className="h-28 overflow-hidden bg-gray-100">
          <img src={linkPreview.image} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.parentElement!.style.display = "none")} />
        </div>
      )}

      <div className="p-3">
        {/* Header row */}
        <div className="flex items-start justify-between mb-2 gap-1">
          <div className="flex items-start gap-1.5 min-w-0">
            <TypeIcon className={`h-3.5 w-3.5 mt-0.5 flex-shrink-0 ${TypeInfo.color}`} />
            <h3 className="font-medium text-gray-900 text-sm line-clamp-2">{card.title}</h3>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="p-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
            onClick={e => { e.stopPropagation(); onEdit(card); }}
          >
            <Edit3 className="h-3 w-3 text-gray-400" />
          </Button>
        </div>

        {/* Badges row */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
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
            <Badge variant="outline" className={`text-xs border ${priority.color}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${priority.dot} mr-1`} />
              {priority.label}
            </Badge>
          )}
        </div>

        {/* Idea: link preview snippet */}
        {cardType === "idea" && linkPreview?.title && (
          <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-2 mb-2">
            <Link className="h-3 w-3 text-amber-500 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              {linkPreview.siteName && <p className="text-xs text-amber-400 uppercase tracking-wide leading-none mb-0.5">{linkPreview.siteName}</p>}
              <p className="text-xs font-medium text-gray-700 line-clamp-1">{linkPreview.title}</p>
            </div>
          </div>
        )}

        {/* Purchase: shipping stage */}
        {cardType === "purchase" && shippingStage && (
          <div className="mb-2">
            <div className="flex gap-0.5 mb-1">
              {SHIPPING_STAGES.map((s, i) => (
                <div
                  key={s.value}
                  className={`flex-1 h-1.5 rounded-full ${i <= stageIndex ? "bg-emerald-500" : "bg-gray-200"}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              {StageIcon && <StageIcon className="h-3 w-3 text-emerald-600" />}
              <span className="text-xs text-emerald-700 font-medium">
                {SHIPPING_STAGES[stageIndex]?.label}
              </span>
              {card.vendor && <span className="text-xs text-gray-400 ml-auto">{card.vendor}</span>}
            </div>
          </div>
        )}

        {/* Description (task only, idea uses notes shown on open) */}
        {cardType === "task" && card.description && (
          <p className="text-gray-500 text-xs mb-2 line-clamp-2">{card.description}</p>
        )}

        {/* Checklist progress */}
        {checklist.length > 0 && (
          <div className="flex items-center gap-1.5 mb-2">
            <CheckSquare className="h-3 w-3 text-gray-400 flex-shrink-0" />
            <div className="flex-1 bg-gray-100 rounded-full h-1.5">
              <div
                className="bg-green-500 h-1.5 rounded-full transition-all"
                style={{ width: `${(checkedCount / checklist.length) * 100}%` }}
              />
            </div>
            <span className="text-xs text-gray-400">{checkedCount}/{checklist.length}</span>
          </div>
        )}

        {/* Footer: date + owner */}
        <div className="flex items-center justify-between text-xs">
          {dueDate && (
            <div className={`flex items-center space-x-1 ${isOverdue ? "text-red-600" : "text-amber-600"}`}>
              <Calendar className="h-3 w-3" />
              <span>{format(dueDate, "MMM dd")}</span>
            </div>
          )}
          {card.price && cardType === "purchase" && !dueDate && (
            <span className="text-xs text-gray-500 font-medium">{card.price}</span>
          )}
          {card.owner && (
            <div className="flex items-center space-x-1 ml-auto">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center"
                style={{ backgroundColor: getOwnerColor(card.owner, owners) }}
              >
                <span className="text-white text-xs font-medium">{getInitials(card.owner)}</span>
              </div>
              <span className="text-gray-500">{card.owner.split(" ")[0]}</span>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
