import { format } from "date-fns";
import { Calendar, Edit3, Link, ShoppingBag, Lightbulb, ClipboardList, CheckSquare, Package, Truck, MapPin, Home, Bookmark, Play, Clock, Quote, Gift, Pin, StickyNote, Repeat, Flame, Check, Heart, CalendarHeart, Bell, Briefcase, ExternalLink } from "lucide-react";
import { differenceInCalendarDays } from "date-fns";
import { parseLocalDate } from "@shared/dates";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useUpdateCard } from "@/hooks/use-kanban";
import type { Card as CardType, Owner, Project, ChecklistItem, LinkPreview, ShippingStage } from "@shared/schema";

interface KanbanCardProps {
  card: CardType;
  onEdit: (card: CardType) => void;
  isDragging?: boolean;
  owners?: Owner[];
  projects?: Project[];
  highlightedIds?: Set<number> | null;
}

function getInitials(name: string): string {
  return name.split(" ").map(n => n[0]).join("").toUpperCase();
}

function getOwnerColor(owner: string, owners: Owner[] = []): string {
  return owners.find(o => o.name === owner)?.color || "#6B7280";
}

const priorityConfig: Record<string, { label: string; color: string; dot: string }> = {
  low:    { label: "Low",    color: "bg-blue-50 text-blue-700 border-blue-200",      dot: "bg-blue-500" },
  medium: { label: "Med",    color: "bg-yellow-50 text-yellow-700 border-yellow-200", dot: "bg-yellow-500" },
  high:   { label: "High",   color: "bg-orange-50 text-orange-700 border-orange-200", dot: "bg-orange-500" },
  urgent: { label: "Urgent", color: "bg-red-50 text-red-700 border-red-200",          dot: "bg-red-500" },
};

const SHIPPING_STAGES: { value: ShippingStage; label: string; icon: typeof Package }[] = [
  { value: "wishlist",         label: "Wishlist",         icon: Heart },
  { value: "ordered",          label: "Ordered",          icon: Package },
  { value: "shipped",          label: "Shipped",          icon: Truck },
  { value: "out_for_delivery", label: "Out for Delivery", icon: MapPin },
  { value: "arrived",          label: "Arrived",          icon: Home },
];

const GIFT_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  idea:        { label: "💡 Idea",            color: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  in_progress: { label: "🛠 In Progress",     color: "bg-blue-50 text-blue-700 border-blue-200" },
  wrapped:     { label: "🎁 Wrapped & Ready", color: "bg-green-50 text-green-700 border-green-200" },
};

const typeIconMap: Record<string, { icon: typeof ClipboardList; color: string }> = {
  task:     { icon: ClipboardList, color: "text-blue-400" },
  idea:     { icon: Lightbulb,     color: "text-amber-400" },
  purchase: { icon: ShoppingBag,   color: "text-emerald-500" },
  bookmark: { icon: Bookmark,      color: "text-purple-500" },
  note:     { icon: StickyNote,    color: "text-orange-400" },
  gift:     { icon: Gift,          color: "text-pink-500" },
  habit:    { icon: Repeat,        color: "text-teal-500" },
  reminder: { icon: CalendarHeart, color: "text-rose-500" },
  job_application: { icon: Briefcase, color: "text-sky-600" },
};

function isVisualUrl(url: string): boolean {
  const l = url.toLowerCase();
  return l.includes("instagram.com") || l.includes("pinterest.com") || l.includes("behance.net") || l.includes("dribbble.com") || l.includes("unsplash.com");
}

function isPlayableUrl(url: string): boolean {
  const l = url.toLowerCase();
  return l.includes("youtube.com") || l.includes("youtu.be") || l.includes("vimeo.com") || l.includes("spotify.com/episode") || l.includes("podcasts.apple.com") || l.includes("overcast.fm") || l.includes("pocketcasts.com") || l.includes("anchor.fm");
}

function todayStr() { return new Date().toISOString().split("T")[0]; }

// Simple inline markdown renderer for note cards
function renderMarkdown(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    if (line.startsWith("# ")) return <div key={i} className="font-bold text-gray-800">{line.slice(2)}</div>;
    if (line.startsWith("## ")) return <div key={i} className="font-semibold text-gray-700">{line.slice(3)}</div>;
    if (line.match(/^[-*•] /)) return <div key={i} className="flex gap-1.5"><span className="text-gray-400 mt-0.5">•</span><span>{renderInline(line.replace(/^[-*•] /, ""))}</span></div>;
    if (line.match(/^\d+\. /)) return <div key={i} className="flex gap-1.5"><span className="text-gray-400">{line.match(/^\d+/)![0]}.</span><span>{renderInline(line.replace(/^\d+\. /, ""))}</span></div>;
    if (line.trim() === "") return <div key={i} className="h-1" />;
    return <div key={i}>{renderInline(line)}</div>;
  });
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

export function KanbanCard({ card, onEdit, isDragging, owners = [], projects = [], highlightedIds = null }: KanbanCardProps) {
  const vibeActive = !!highlightedIds;
  const isVibeMatch = highlightedIds?.has(card.id) ?? false;
  const dueDate = card.dueDate ? parseLocalDate(card.dueDate) : null;
  const daysUntilDue = dueDate ? differenceInCalendarDays(dueDate, new Date()) : null;
  const isDueToday = daysUntilDue === 0;
  const isOverdue = daysUntilDue !== null && daysUntilDue < 0;
  const priority = priorityConfig[card.priority || "medium"];
  const cardType = card.cardType || "task";
  const TypeInfo = typeIconMap[cardType] || typeIconMap.task;
  const TypeIcon = TypeInfo.icon;

  const checklist = (card.checklistItems as ChecklistItem[] | null) || [];
  const applicationLinks = card.applicationLinks || [];
  const checkedCount = checklist.filter(i => i.checked).length;
  const linkPreview = (card.linkPreviewData as LinkPreview | null);
  const autoTags = (card.autoTags as string[] | null) || [];
  const shippingStage = card.shippingStage as ShippingStage | null;
  const stageIndex = shippingStage ? SHIPPING_STAGES.findIndex(s => s.value === shippingStage) : -1;
  const StageIcon = stageIndex >= 0 ? SHIPPING_STAGES[stageIndex].icon : null;
  const giftStatusCfg = card.giftStatus ? GIFT_STATUS_CONFIG[card.giftStatus] : null;

  const linkUrl = card.linkUrl || "";
  const isVisual = linkUrl ? isVisualUrl(linkUrl) : false;
  const isPlayable = linkUrl ? isPlayableUrl(linkUrl) : false;
  const coverImage = card.imageUrl || linkPreview?.image;
  const showWideCover = isVisual && coverImage;

  const isPinned = card.isPinned === "true";
  const today = todayStr();
  const isCheckedToday = card.habitLastChecked === today;

  const updateCard = useUpdateCard();

  const handleHabitCheckIn = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCheckedToday) return;
    const newStreak = (card.habitStreak || 0) + 1;
    const log = ((card.habitLog as string[] | null) || []);
    await updateCard.mutateAsync({
      id: card.id,
      habitStreak: newStreak,
      habitLastChecked: today,
      habitLog: [...log, today],
    } as any);
  };

  return (
    <Card
      className={`overflow-hidden hover:shadow-md transition-all cursor-move group ${isDragging ? "opacity-50 rotate-2 scale-105 shadow-xl" : ""} ${isPinned && !vibeActive ? "ring-2 ring-orange-300 ring-offset-1" : ""} ${vibeActive && isVibeMatch ? "ring-2 ring-purple-500 ring-offset-2 shadow-lg scale-[1.02]" : ""} ${vibeActive && !isVibeMatch ? "opacity-30 grayscale" : ""}`}
      onDoubleClick={() => onEdit(card)}
    >
      {/* Visual/mood-board: full-width cover */}
      {showWideCover ? (
        <div className="relative">
          <div className="h-40 overflow-hidden bg-gray-100">
            <img src={coverImage!} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.parentElement!.style.display = "none")} />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-3">
            {cardType === "bookmark" && linkUrl ? (
              <a href={linkUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} title="Open link in new tab"
                className="font-semibold text-white text-sm line-clamp-2 hover:underline cursor-pointer">
                {card.title || linkUrl}
              </a>
            ) : (
              <h3 className="font-semibold text-white text-sm line-clamp-2">{card.title}</h3>
            )}
          </div>
          <Button variant="ghost" size="sm" className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 bg-black/30 hover:bg-black/50 rounded-md"
            onClick={e => { e.stopPropagation(); onEdit(card); }}>
            <Edit3 className="h-3 w-3 text-white" />
          </Button>
        </div>
      ) : (
        <>
          {/* Standard cover with optional play button */}
          {coverImage && (
            <div className="relative h-28 overflow-hidden bg-gray-100">
              <img src={coverImage} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.parentElement!.style.display = "none")} />
              {isPlayable && (
                <a href={linkUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                  className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors">
                  <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                    <Play className="h-4 w-4 text-gray-800 ml-0.5" fill="currentColor" />
                  </div>
                </a>
              )}
            </div>
          )}
          {/* Play bar when no image but playable */}
          {isPlayable && !coverImage && (
            <a href={linkUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
              className="flex items-center gap-2 px-3 py-2 bg-gray-50 border-b hover:bg-gray-100 transition-colors">
              <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
                <Play className="h-3 w-3 text-white ml-0.5" fill="currentColor" />
              </div>
              <span className="text-xs text-gray-500 truncate">{linkUrl.replace(/^https?:\/\/(www\.)?/, "")}</span>
            </a>
          )}
        </>
      )}

      <div className="p-3">
        {/* Header */}
        {!showWideCover && (
          <div className="flex items-start justify-between mb-2 gap-1">
            <div className="flex items-start gap-1.5 min-w-0">
              {isPinned && <Pin className="h-3 w-3 mt-0.5 flex-shrink-0 text-orange-400 fill-orange-400" />}
              <TypeIcon className={`h-3.5 w-3.5 mt-0.5 flex-shrink-0 ${TypeInfo.color}`} />
              {cardType === "bookmark" && linkUrl ? (
                <a href={linkUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} title="Open link in new tab"
                  className="font-medium text-gray-900 text-sm line-clamp-2 hover:text-purple-600 hover:underline cursor-pointer">
                  {card.title || linkUrl}
                </a>
              ) : (
                <h3 className="font-medium text-gray-900 text-sm line-clamp-2">{card.title || <span className="text-gray-400 italic">Untitled note</span>}</h3>
              )}
            </div>
            <Button variant="ghost" size="sm" className="p-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
              onClick={e => { e.stopPropagation(); onEdit(card); }}>
              <Edit3 className="h-3 w-3 text-gray-400" />
            </Button>
          </div>
        )}

        {showWideCover && (
          <div className="flex items-center justify-between mb-2">
            <TypeIcon className={`h-3.5 w-3.5 flex-shrink-0 ${TypeInfo.color}`} />
            <Button variant="ghost" size="sm" className="p-1 opacity-0 group-hover:opacity-100"
              onClick={e => { e.stopPropagation(); onEdit(card); }}>
              <Edit3 className="h-3 w-3 text-gray-400" />
            </Button>
          </div>
        )}

        {/* Badges */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {card.project && (
            <Badge variant="secondary" className="text-xs"
              style={{ backgroundColor: projects.find(p => p.name === card.project)?.color || undefined, color: projects.find(p => p.name === card.project)?.color ? "white" : undefined }}>
              {card.project}
            </Badge>
          )}
          {priority && cardType !== "note" && cardType !== "habit" && (
            <Badge variant="outline" className={`text-xs border ${priority.color}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${priority.dot} mr-1`} />{priority.label}
            </Badge>
          )}
        </div>

        {/* NOTE: show markdown preview */}
        {cardType === "note" && card.description && (
          <div className="text-xs text-gray-600 space-y-0.5 mb-2 max-h-24 overflow-hidden">
            {renderMarkdown(card.description.slice(0, 300))}
          </div>
        )}

        {/* GIFT: recipient, occasion, status */}
        {cardType === "gift" && (
          <div className="space-y-1.5 mb-2">
            {(card.recipient || card.occasion) && (
              <div className="flex flex-wrap gap-1.5">
                {card.recipient && <span className="flex items-center gap-1 text-xs bg-pink-50 text-pink-700 border border-pink-100 rounded-full px-2 py-0.5">👤 {card.recipient}</span>}
                {card.occasion && <span className="flex items-center gap-1 text-xs bg-pink-50 text-pink-600 border border-pink-100 rounded-full px-2 py-0.5">📅 {card.occasion}</span>}
              </div>
            )}
            {(card.budgetEstimated || card.budgetActual) && (
              <div className="text-xs text-gray-500 flex gap-2">
                {card.budgetEstimated && <span>Est: <strong>{card.budgetEstimated}</strong></span>}
                {card.budgetActual && <span>Actual: <strong>{card.budgetActual}</strong></span>}
              </div>
            )}
            {giftStatusCfg && (
              <Badge variant="outline" className={`text-xs border ${giftStatusCfg.color}`}>{giftStatusCfg.label}</Badge>
            )}
          </div>
        )}

        {/* HABIT: frequency + streak + one-click check-in */}
        {cardType === "habit" && (
          <div className="mb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {card.habitFrequency && (
                  <span className="text-xs bg-teal-50 text-teal-700 border border-teal-100 rounded-full px-2 py-0.5 font-medium capitalize">{card.habitFrequency}</span>
                )}
                {(card.habitStreak || 0) > 0 && (
                  <span className="flex items-center gap-1 text-xs text-orange-600 font-semibold">
                    <Flame className="h-3.5 w-3.5 fill-orange-400" />{card.habitStreak}
                  </span>
                )}
              </div>
              <button
                onClick={handleHabitCheckIn}
                disabled={isCheckedToday || updateCard.isPending}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
                  isCheckedToday
                    ? "bg-teal-100 text-teal-700 cursor-default"
                    : "bg-teal-600 text-white hover:bg-teal-700 active:scale-95"
                }`}
              >
                <Check className="h-3 w-3" />
                {isCheckedToday ? "Done today" : "Check in"}
              </button>
            </div>
          </div>
        )}

        {/* REMINDER: countdown, occasion, age */}
        {cardType === "reminder" && (
          <div className="space-y-1.5 mb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {card.recipient && <span className="flex items-center gap-1 text-xs bg-rose-50 text-rose-700 border border-rose-100 rounded-full px-2 py-0.5">👤 {card.recipient}</span>}
              {card.occasion && <span className="text-xs bg-rose-50 text-rose-600 border border-rose-100 rounded-full px-2 py-0.5">{card.occasion}</span>}
              {card.recurrence === "yearly" && <Repeat className="h-3 w-3 text-rose-300" />}
            </div>
            {dueDate && daysUntilDue !== null && (
              <div className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border ${isDueToday ? "bg-rose-100 border-rose-200" : "bg-rose-50 border-rose-100"}`}>
                <CalendarHeart className="h-3.5 w-3.5 text-rose-500 flex-shrink-0" />
                <span className={`text-xs font-semibold ${isDueToday ? "text-rose-700" : "text-rose-600"}`}>
                  {isDueToday ? "Today! 🎉" : daysUntilDue === 1 ? "Tomorrow" : daysUntilDue > 0 ? `In ${daysUntilDue} days` : `${-daysUntilDue} days ago`}
                </span>
                <span className="text-xs text-rose-400 ml-auto">{format(dueDate, "MMM d")}</span>
              </div>
            )}
            {(() => {
              if (!card.eventDate || !dueDate) return null;
              const orig = parseLocalDate(card.eventDate);
              if (isNaN(orig.getTime())) return null;
              const years = dueDate.getFullYear() - orig.getFullYear();
              if (years <= 0 || card.recurrence !== "yearly") return null;
              return <p className="text-xs text-gray-400">Turning {years}{card.occasion === "Anniversary" ? " years" : ""}</p>;
            })()}
          </div>
        )}

        {/* BOOKMARK: auto-tags + time */}
        {cardType === "bookmark" && (autoTags.length > 0 || card.timeToConsume) && (
          <div className="flex flex-wrap gap-1 mb-2">
            {autoTags.map(tag => (
              <span key={tag} className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 text-xs font-medium border border-purple-100">{tag}</span>
            ))}
            {card.timeToConsume && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50 text-gray-500 text-xs border border-gray-200">
                <Clock className="h-2.5 w-2.5" />{card.timeToConsume}
              </span>
            )}
          </div>
        )}

        {/* BOOKMARK: highlight */}
        {cardType === "bookmark" && card.highlight && (
          <div className="flex items-start gap-1.5 bg-purple-50 border-l-2 border-purple-300 px-2.5 py-2 mb-2 rounded-r-lg">
            <Quote className="h-3 w-3 text-purple-400 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-gray-600 italic line-clamp-2">{card.highlight}</p>
          </div>
        )}

        {/* IDEA: link preview snippet */}
        {cardType === "idea" && !isVisual && linkPreview?.title && (
          <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-2 mb-2">
            <Link className="h-3 w-3 text-amber-500 mt-0.5 flex-shrink-0" />
            <div className="min-w-0">
              {linkPreview.siteName && <p className="text-xs text-amber-400 uppercase tracking-wide leading-none mb-0.5">{linkPreview.siteName}</p>}
              <p className="text-xs font-medium text-gray-700 line-clamp-1">{linkPreview.title}</p>
            </div>
          </div>
        )}

        {/* PURCHASE: shipping progress */}
        {cardType === "purchase" && shippingStage && (
          <div className="mb-2">
            <div className="flex gap-0.5 mb-1">
              {SHIPPING_STAGES.map((s, i) => <div key={s.value} className={`flex-1 h-1.5 rounded-full ${i <= stageIndex ? "bg-emerald-500" : "bg-gray-200"}`} />)}
            </div>
            <div className="flex items-center gap-1">
              {StageIcon && <StageIcon className="h-3 w-3 text-emerald-600" />}
              <span className="text-xs text-emerald-700 font-medium">{SHIPPING_STAGES[stageIndex]?.label}</span>
              {card.vendor && <span className="text-xs text-gray-400 ml-auto">{card.vendor}</span>}
            </div>
            {card.estimatedDelivery && (
              <div className="flex items-center gap-1 mt-1.5">
                <Calendar className="h-3 w-3 text-emerald-500" />
                <span className="text-xs text-emerald-700">Est. {format(new Date(card.estimatedDelivery), "MMM d")}</span>
              </div>
            )}
          </div>
        )}

        {/* TASK: description */}
        {(cardType === "task" || cardType === "job_application") && card.description && (
          <p className="text-gray-500 text-xs mb-2 line-clamp-2">{card.description}</p>
        )}

        {cardType === "job_application" && (
          <div className="mb-2 rounded-xl border border-sky-100 bg-sky-50/70 p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-700">
              <Briefcase className="h-3 w-3" /> Application trail
            </div>
            {applicationLinks.length > 0 ? (
              <div className="space-y-1">
                {applicationLinks.map(item => (
                  <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                    className="flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-medium text-sky-800 transition-colors hover:bg-white hover:text-sky-600 hover:underline"
                    aria-label={`Open ${item.label} in a new tab`}>
                    <span className="truncate">{item.label}</span>
                    <ExternalLink className="ml-auto h-3 w-3 shrink-0" />
                  </a>
                ))}
              </div>
            ) : <p className="text-xs text-sky-700/70">Add the links you’ll want at a glance.</p>}
          </div>
        )}

        {/* Checklist progress */}
        {checklist.length > 0 && (
          <div className="flex items-center gap-1.5 mb-2">
            <CheckSquare className="h-3 w-3 text-gray-400 flex-shrink-0" />
            <div className="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden">
              <div className={`${cardType === "job_application" ? "bg-sky-500" : "bg-green-500"} h-1.5 rounded-full transition-all`} style={{ width: `${(checkedCount / checklist.length) * 100}%` }} />
            </div>
            <span className="text-xs text-gray-400">{checkedCount}/{checklist.length}</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between text-xs">
          {dueDate && cardType !== "reminder" && (
            <div className={`flex items-center space-x-1 ${isOverdue ? "text-red-600 font-semibold" : isDueToday ? "text-rose-600 font-semibold" : "text-amber-600"}`}>
              <Calendar className="h-3 w-3" />
              <span>{isOverdue ? `Overdue · ${format(dueDate, "MMM dd")}` : isDueToday ? "Due today" : format(dueDate, "MMM dd")}</span>
              {cardType === "task" && card.recurrence && <Repeat className="h-3 w-3 text-gray-400 ml-0.5" />}
            </div>
          )}
          {card.reminderAt && (
            <Bell className="h-3 w-3 text-violet-400 ml-1" />
          )}
          {card.price && cardType === "purchase" && !dueDate && <span className="text-gray-500 font-medium">{card.price}</span>}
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
