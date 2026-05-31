import { format } from "date-fns";
import { Calendar, Edit3, Link, ShoppingBag, Lightbulb, ClipboardList, CheckSquare, Package, Truck, MapPin, Home, Bookmark, Play, Clock, Quote } from "lucide-react";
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
  low:    { label: "Low",    color: "bg-blue-50 text-blue-700 border-blue-200",      dot: "bg-blue-500" },
  medium: { label: "Med",    color: "bg-yellow-50 text-yellow-700 border-yellow-200", dot: "bg-yellow-500" },
  high:   { label: "High",   color: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
  urgent: { label: "Urgent", color: "bg-red-50 text-red-700 border-red-200",          dot: "bg-red-500" },
};

const SHIPPING_STAGES: { value: ShippingStage; label: string; icon: typeof Package }[] = [
  { value: "ordered",          label: "Ordered",          icon: Package },
  { value: "shipped",          label: "Shipped",          icon: Truck },
  { value: "out_for_delivery", label: "Out for Delivery", icon: MapPin },
  { value: "arrived",          label: "Arrived",          icon: Home },
];

const typeIconMap: Record<string, { icon: typeof ClipboardList; color: string }> = {
  task:     { icon: ClipboardList, color: "text-blue-400" },
  idea:     { icon: Lightbulb,     color: "text-amber-400" },
  purchase: { icon: ShoppingBag,   color: "text-emerald-500" },
  bookmark: { icon: Bookmark,      color: "text-purple-500" },
};

function isVisualUrl(url: string): boolean {
  const l = url.toLowerCase();
  return l.includes("instagram.com") || l.includes("pinterest.com") || l.includes("behance.net") || l.includes("dribbble.com") || l.includes("unsplash.com");
}

function isPlayableUrl(url: string): boolean {
  const l = url.toLowerCase();
  return l.includes("youtube.com") || l.includes("youtu.be") || l.includes("vimeo.com") || l.includes("spotify.com/episode") || l.includes("podcasts.apple.com") || l.includes("overcast.fm") || l.includes("pocketcasts.com") || l.includes("anchor.fm");
}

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
  const autoTags = (card.autoTags as string[] | null) || [];
  const shippingStage = card.shippingStage as ShippingStage | null;
  const stageIndex = shippingStage ? SHIPPING_STAGES.findIndex(s => s.value === shippingStage) : -1;
  const StageIcon = stageIndex >= 0 ? SHIPPING_STAGES[stageIndex].icon : null;

  const linkUrl = card.linkUrl || "";
  const isVisual = linkUrl ? isVisualUrl(linkUrl) : false;
  const isPlayable = linkUrl ? isPlayableUrl(linkUrl) : false;

  // Determine cover image
  const coverImage = card.imageUrl || linkPreview?.image;
  const showWideCover = isVisual && coverImage;

  return (
    <Card
      className={`overflow-hidden hover:shadow-md transition-shadow cursor-move group ${
        isDragging ? "opacity-50 rotate-2 scale-105 shadow-xl" : ""
      }`}
      onDoubleClick={() => onEdit(card)}
    >
      {/* Visual/mood-board: full-width cover with no padding overlay */}
      {showWideCover ? (
        <div className="relative">
          <div className="h-40 overflow-hidden bg-gray-100">
            <img src={coverImage!} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.parentElement!.style.display = "none")} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <h3 className="font-semibold text-white text-sm line-clamp-2">{card.title}</h3>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 bg-black/30 hover:bg-black/50 rounded-md"
            onClick={e => { e.stopPropagation(); onEdit(card); }}
          >
            <Edit3 className="h-3 w-3 text-white" />
          </Button>
        </div>
      ) : (
        <>
          {/* Standard cover image (purchase or idea non-visual) */}
          {coverImage && (
            <div className={`relative overflow-hidden bg-gray-100 ${isPlayable ? "h-28" : "h-28"}`}>
              <img src={coverImage} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.parentElement!.style.display = "none")} />
              {/* Play button overlay for video/podcast */}
              {isPlayable && (
                <a
                  href={linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                  className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                    <Play className="h-4 w-4 text-gray-800 ml-0.5" fill="currentColor" />
                  </div>
                </a>
              )}
            </div>
          )}

          {/* Play button when no image but playable link */}
          {isPlayable && !coverImage && (
            <a
              href={linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex items-center gap-2 px-3 py-2 bg-gray-50 border-b hover:bg-gray-100 transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
                <Play className="h-3 w-3 text-white ml-0.5" fill="currentColor" />
              </div>
              <span className="text-xs text-gray-500 truncate">{linkUrl.replace(/^https?:\/\/(www\.)?/, "")}</span>
            </a>
          )}
        </>
      )}

      <div className={`p-3 ${showWideCover ? "" : ""}`}>
        {/* Header row — skip if already shown in visual cover */}
        {!showWideCover && (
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
        )}

        {/* Visual card: edit button + badges below image */}
        {showWideCover && (
          <div className="flex items-center justify-between mb-2">
            <TypeIcon className={`h-3.5 w-3.5 flex-shrink-0 ${TypeInfo.color}`} />
            <Button
              variant="ghost"
              size="sm"
              className="p-1 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={e => { e.stopPropagation(); onEdit(card); }}
            >
              <Edit3 className="h-3 w-3 text-gray-400" />
            </Button>
          </div>
        )}

        {/* Badges */}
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

        {/* Bookmark: auto-tags + time badge */}
        {cardType === "bookmark" && (autoTags.length > 0 || card.timeToConsume) && (
          <div className="flex flex-wrap gap-1 mb-2">
            {autoTags.map(tag => (
              <span key={tag} className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 text-xs font-medium border border-purple-100">
                {tag}
              </span>
            ))}
            {card.timeToConsume && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50 text-gray-500 text-xs border border-gray-200">
                <Clock className="h-2.5 w-2.5" />
                {card.timeToConsume}
              </span>
            )}
          </div>
        )}

        {/* Idea: link preview snippet */}
        {cardType === "idea" && !isVisual && linkPreview?.title && (
          <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-2 mb-2">
            <Link className="h-3 w-3 text-amber-500 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              {linkPreview.siteName && <p className="text-xs text-amber-400 uppercase tracking-wide leading-none mb-0.5">{linkPreview.siteName}</p>}
              <p className="text-xs font-medium text-gray-700 line-clamp-1">{linkPreview.title}</p>
            </div>
          </div>
        )}

        {/* Bookmark: highlight/quote */}
        {cardType === "bookmark" && card.highlight && (
          <div className="flex items-start gap-1.5 bg-purple-50 border-l-2 border-purple-300 px-2.5 py-2 mb-2 rounded-r-lg">
            <Quote className="h-3 w-3 text-purple-400 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-gray-600 italic line-clamp-2">{card.highlight}</p>
          </div>
        )}

        {/* Purchase: shipping progress */}
        {cardType === "purchase" && shippingStage && (
          <div className="mb-2">
            <div className="flex gap-0.5 mb-1">
              {SHIPPING_STAGES.map((s, i) => (
                <div key={s.value} className={`flex-1 h-1.5 rounded-full ${i <= stageIndex ? "bg-emerald-500" : "bg-gray-200"}`} />
              ))}
            </div>
            <div className="flex items-center gap-1">
              {StageIcon && <StageIcon className="h-3 w-3 text-emerald-600" />}
              <span className="text-xs text-emerald-700 font-medium">{SHIPPING_STAGES[stageIndex]?.label}</span>
              {card.vendor && <span className="text-xs text-gray-400 ml-auto">{card.vendor}</span>}
            </div>
          </div>
        )}

        {/* Description (task only) */}
        {cardType === "task" && card.description && (
          <p className="text-gray-500 text-xs mb-2 line-clamp-2">{card.description}</p>
        )}

        {/* Checklist progress */}
        {checklist.length > 0 && (
          <div className="flex items-center gap-1.5 mb-2">
            <CheckSquare className="h-3 w-3 text-gray-400 flex-shrink-0" />
            <div className="flex-1 bg-gray-100 rounded-full h-1.5">
              <div className="bg-green-500 h-1.5 rounded-full transition-all" style={{ width: `${(checkedCount / checklist.length) * 100}%` }} />
            </div>
            <span className="text-xs text-gray-400">{checkedCount}/{checklist.length}</span>
          </div>
        )}

        {/* Footer */}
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
              <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ backgroundColor: getOwnerColor(card.owner, owners) }}>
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
