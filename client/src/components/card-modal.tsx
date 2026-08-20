import { useState, useEffect, useRef } from "react";
import { X, Trash2, Archive, Plus, CheckSquare, Link, ShoppingBag, Lightbulb, ClipboardList, Loader2, Check, Bookmark, Quote, Clock, Gift, Pin, StickyNote, RefreshCw, Repeat, ArrowRight, Bell, CalendarHeart, Briefcase, Pencil } from "lucide-react";
import { NLDateInput } from "@/components/ui/nl-date-input";
import { parseLocalDate, formatDateOnly } from "@shared/dates";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { VoiceInputField, VoiceTextArea } from "@/components/ui/voice-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateCard, useUpdateCard, useDeleteCard, useArchiveCard, useCreateProject } from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { getChangedCardFields } from "@/lib/card-updates";
import type { Card, Column, Project, Owner, InsertCard, UpdateCard, ChecklistItem, LinkPreview, ShippingStage, ApplicationLink } from "@shared/schema";

interface CardModalProps {
  isOpen: boolean;
  onClose: () => void;
  card?: Card | null;
  columns: Column[];
  projects: Project[];
  owners: Owner[];
  defaultColumnId?: number;
}

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const SHIPPING_STAGES: { value: ShippingStage; label: string }[] = [
  { value: "wishlist", label: "Wishlist" },
  { value: "ordered", label: "Ordered" },
  { value: "shipped", label: "Shipped" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "arrived", label: "Arrived" },
];

const GIFT_STATUSES = [
  { value: "idea", label: "💡 Idea", color: "bg-yellow-50 text-yellow-700 border-yellow-300" },
  { value: "in_progress", label: "🛠 In Progress", color: "bg-blue-50 text-blue-700 border-blue-300" },
  { value: "wrapped", label: "🎁 Wrapped & Ready", color: "bg-green-50 text-green-700 border-green-300" },
];

const HABIT_FREQUENCIES = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "fortnightly", label: "Fortnightly" },
];

const TIME_OPTIONS = ["< 5 mins", "5–15 mins", "Deep Dive", "Video", "Audio", "Quick Watch"];

const CARD_TYPES = [
  { value: "task",     label: "Task",           description: "Track work with due dates and owners",                                       icon: ClipboardList, color: "bg-blue-50 border-blue-200 text-blue-700",       selectedColor: "bg-blue-600 text-white border-blue-600" },
  { value: "note",     label: "Note",           description: "Quick scratchpad — just write, pin to stay visible",                         icon: StickyNote,    color: "bg-orange-50 border-orange-200 text-orange-700",  selectedColor: "bg-orange-500 text-white border-orange-500" },
  { value: "idea",     label: "Idea",           description: "Capture creative sparks, project concepts, and sudden inspiration",          icon: Lightbulb,     color: "bg-amber-50 border-amber-200 text-amber-700",     selectedColor: "bg-amber-500 text-white border-amber-500" },
  { value: "bookmark", label: "Bookmark",       description: "Save external web links, articles, and references with auto-previews",       icon: Bookmark,      color: "bg-purple-50 border-purple-200 text-purple-700",  selectedColor: "bg-purple-600 text-white border-purple-600" },
  { value: "job_application", label: "Job Application", description: "Keep every application link and next step together",                 icon: Briefcase,     color: "bg-sky-50 border-sky-200 text-sky-700",        selectedColor: "bg-sky-600 text-white border-sky-600" },
  { value: "purchase", label: "Purchase",       description: "Track orders with vendor, price, and a 4-stage shipping progress bar",       icon: ShoppingBag,   color: "bg-emerald-50 border-emerald-200 text-emerald-700", selectedColor: "bg-emerald-600 text-white border-emerald-600" },
  { value: "habit",    label: "Habit / Routine", description: "Track recurring habits with streak counter and one-click check-in",         icon: Repeat,        color: "bg-teal-50 border-teal-200 text-teal-700",        selectedColor: "bg-teal-600 text-white border-teal-600" },
  { value: "gift",     label: "Gift / Occasion", description: "Track gift ideas with recipient, budget & status",                         icon: Gift,          color: "bg-pink-50 border-pink-200 text-pink-700",        selectedColor: "bg-pink-600 text-white border-pink-600" },
  { value: "reminder", label: "Reminder",        description: "Birthdays, anniversaries & significant dates — repeats every year",        icon: CalendarHeart, color: "bg-rose-50 border-rose-200 text-rose-700",        selectedColor: "bg-rose-600 text-white border-rose-600" },
];

const RECURRENCE_OPTIONS = [
  { value: "none",        label: "Doesn't repeat" },
  { value: "daily",       label: "Daily" },
  { value: "weekly",      label: "Weekly" },
  { value: "fortnightly", label: "Fortnightly" },
  { value: "monthly",     label: "Monthly" },
  { value: "yearly",      label: "Yearly" },
];

const REMINDER_OCCASIONS = ["Birthday", "Anniversary", "Renewal", "Other"];

// Next upcoming occurrence of an annual date (e.g. birthday from a birth date)
function nextAnnualOccurrence(eventDate: string): string {
  const d = parseLocalDate(eventDate);
  if (isNaN(d.getTime())) return eventDate;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const next = new Date(d);
  next.setFullYear(today.getFullYear());
  if (next < today) next.setFullYear(today.getFullYear() + 1);
  return formatDateOnly(next);
}

const TYPE_PROJECT_HINTS: Record<string, string[]> = {
  purchase: ["shopping", "shop", "buy", "order", "purchase"],
  bookmark: ["bookmark", "reading", "media", "podcast", "listen", "watch", "learn"],
  idea:     ["idea", "creative", "concept", "brainstorm", "inspiration"],
  gift:     ["gift", "occasion", "birthday", "christmas", "present"],
  habit:    ["habit", "routine", "health", "wellness", "fitness"],
  job_application: ["job", "career", "work", "application", "resume"],
  note:     [],
  task:     ["work", "task", "project", "personal"],
};

function getDefaultProjectForType(type: string, projects: Project[]): string {
  const hints = TYPE_PROJECT_HINTS[type] || [];
  if (hints.length === 0) return "none";
  const match = projects.find(p => hints.some(h => p.name.toLowerCase().includes(h)));
  return match ? match.name : "none";
}

function generateId() { return Math.random().toString(36).slice(2, 10); }
function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function CardModal({ isOpen, onClose, card, columns, projects, owners, defaultColumnId }: CardModalProps) {
  const [step, setStep] = useState<"type" | "form">("type");
  const [cardType, setCardType] = useState<string>("task");
  const [formData, setFormData] = useState({
    title: "", project: "", description: "", dueDate: "", owner: "", priority: "medium",
    columnId: defaultColumnId || (columns[0]?.id ?? 1),
    imageUrl: "", linkUrl: "",
    trackingNumber: "", shippingStage: "ordered" as ShippingStage, vendor: "", price: "", estimatedDelivery: "",
    highlight: "", timeToConsume: "",
    isPinned: "false",
    recipient: "", occasion: "", budgetEstimated: "", budgetActual: "", giftStatus: "idea",
    habitFrequency: "daily", habitStreak: 0, habitLastChecked: "",
    recurrence: "none", reminderAt: "", eventDate: "",
  });
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [editingChecklistId, setEditingChecklistId] = useState<string | null>(null);
  const [applicationLinks, setApplicationLinks] = useState<ApplicationLink[]>([]);
  const [linkLabel, setLinkLabel] = useState("");
  const [applicationUrl, setApplicationUrl] = useState("");
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [linkError, setLinkError] = useState("");
  const [autoTags, setAutoTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [linkPreview, setLinkPreview] = useState<LinkPreview | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);
  const linkDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { toast } = useToast();
  const createCard = useCreateCard();
  const updateCard = useUpdateCard();
  const deleteCard = useDeleteCard();
  const archiveCard = useArchiveCard();
  const createProject = useCreateProject();
  const [newProjectName, setNewProjectName] = useState("");
  const [showNewProjectInput, setShowNewProjectInput] = useState(false);
  const [extraProjects, setExtraProjects] = useState<typeof projects>([]);
  const pendingProjectName = useRef<string | null>(null);
  const isEditing = !!card;

  const allProjects = [
    ...projects,
    ...extraProjects.filter(ep => !projects.some(p => p.id === ep.id)),
  ];

  useEffect(() => {
    if (pendingProjectName.current && allProjects.some(p => p.name === pendingProjectName.current)) {
      const name = pendingProjectName.current;
      pendingProjectName.current = null;
      setFormData(prev => ({ ...prev, project: name }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extraProjects, projects]);

  useEffect(() => {
    if (isOpen) {
      setShowNewProjectInput(false);
      setNewProjectName("");
      setExtraProjects([]);
      pendingProjectName.current = null;
      if (card) {
        setStep("form");
        setCardType(card.cardType || "task");
        setFormData({
          title: card.title, project: card.project || "none", description: card.description || "",
          dueDate: card.dueDate || "", owner: card.owner || "unassigned", priority: card.priority || "medium",
          columnId: card.columnId, imageUrl: card.imageUrl || "", linkUrl: card.linkUrl || "",
          trackingNumber: card.trackingNumber || "", shippingStage: (card.shippingStage as ShippingStage) || "ordered",
          vendor: card.vendor || "", price: card.price || "", estimatedDelivery: card.estimatedDelivery || "",
          highlight: card.highlight || "", timeToConsume: card.timeToConsume || "",
          isPinned: card.isPinned || "false",
          recipient: card.recipient || "", occasion: card.occasion || "",
          budgetEstimated: card.budgetEstimated || "", budgetActual: card.budgetActual || "",
          giftStatus: card.giftStatus || "idea",
          habitFrequency: card.habitFrequency || "daily",
          habitStreak: card.habitStreak || 0,
          habitLastChecked: card.habitLastChecked || "",
          recurrence: card.recurrence || "none",
          reminderAt: card.reminderAt || "",
          eventDate: card.eventDate || "",
        });
        setChecklist((card.checklistItems as ChecklistItem[]) || []);
        setApplicationLinks((card.applicationLinks || []).map(link => ({ ...link })));
        setLinkLabel(""); setApplicationUrl(""); setEditingLinkId(null); setLinkError("");
        setAutoTags((card.autoTags as string[]) || []);
        setLinkPreview((card.linkPreviewData as LinkPreview) || null);
      } else {
        setStep("type"); setCardType("task");
        const savedDefault = localStorage.getItem("defaultOwner");
        const validDefault = savedDefault && owners.some(o => o.name === savedDefault);
        setFormData({
          title: "", project: "none", description: "", dueDate: "",
          owner: validDefault ? savedDefault! : "unassigned", priority: "medium",
          columnId: defaultColumnId || (columns[0]?.id ?? 1),
          imageUrl: "", linkUrl: "", trackingNumber: "", shippingStage: "ordered",
          vendor: "", price: "", estimatedDelivery: "", highlight: "", timeToConsume: "", isPinned: "false",
          recipient: "", occasion: "", budgetEstimated: "", budgetActual: "", giftStatus: "idea",
          habitFrequency: "daily", habitStreak: 0, habitLastChecked: "",
          recurrence: "none", reminderAt: "", eventDate: "",
        });
        setChecklist([]); setApplicationLinks([]); setLinkLabel(""); setApplicationUrl(""); setEditingLinkId(null); setLinkError(""); setAutoTags([]); setLinkPreview(null); setNewChecklistItem("");
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, card]);

  const fetchLinkPreview = async (url: string) => {
    if (!url || !url.startsWith("http")) { setLinkPreview(null); setAutoTags([]); return; }
    setLinkLoading(true);
    try {
      const res = await apiRequest("POST", "/api/link-preview", { url });
      const data = await res.json();
      setLinkPreview(data);
      if (data.autoTags) setAutoTags(data.autoTags);
      if (data.timeToConsume && !formData.timeToConsume) setFormData(prev => ({ ...prev, timeToConsume: data.timeToConsume }));
      if (data.title && !formData.title) setFormData(prev => ({ ...prev, title: data.title }));
    } catch { setLinkPreview(null); }
    finally { setLinkLoading(false); }
  };

  const handleLinkChange = (url: string) => {
    setFormData(prev => ({ ...prev, linkUrl: url }));
    if (linkDebounceRef.current) clearTimeout(linkDebounceRef.current);
    linkDebounceRef.current = setTimeout(() => fetchLinkPreview(url), 800);
  };

  const convertTo = (targetType: string) => {
    setCardType(targetType);
    // Keep title, description, project, owner, priority, column
  };

  const buildPayload = () => ({
    title: formData.title,
    project: formData.project === "none" ? null : formData.project || null,
    description: formData.description || null,
    dueDate: cardType === "reminder"
      ? (formData.eventDate
          ? (formData.recurrence === "yearly" ? nextAnnualOccurrence(formData.eventDate) : formData.eventDate)
          : null)
      : (formData.dueDate || null),
    owner: formData.owner === "unassigned" ? null : formData.owner || null,
    priority: formData.priority,
    columnId: formData.columnId,
    cardType,
    imageUrl: formData.imageUrl || null,
    linkUrl: ["idea", "bookmark"].includes(cardType) ? (formData.linkUrl || null) : null,
    linkPreviewData: ["idea", "bookmark"].includes(cardType) ? (linkPreview || null) : null,
    checklistItems: checklist.length > 0
      ? checklist.map(item => ({ ...item, text: item.text.trim() })).filter(item => item.text)
      : null,
    applicationLinks: cardType === "job_application" ? (applicationLinks.length > 0 ? applicationLinks : null) : null,
    trackingNumber: cardType === "purchase" ? (formData.trackingNumber || null) : null,
    shippingStage: cardType === "purchase" ? formData.shippingStage : null,
    vendor: cardType === "purchase" ? (formData.vendor || null) : null,
    price: cardType === "purchase" ? (formData.price || null) : null,
    estimatedDelivery: cardType === "purchase" ? (formData.estimatedDelivery || null) : null,
    highlight: cardType === "bookmark" ? (formData.highlight || null) : null,
    timeToConsume: cardType === "bookmark" ? (formData.timeToConsume || null) : null,
    autoTags: cardType === "bookmark" ? (autoTags.length > 0 ? autoTags : null) : null,
    isPinned: cardType === "note" ? formData.isPinned : "false",
    recipient: ["gift", "reminder"].includes(cardType) ? (formData.recipient || null) : null,
    occasion: ["gift", "reminder"].includes(cardType) ? (formData.occasion || null) : null,
    budgetEstimated: cardType === "gift" ? (formData.budgetEstimated || null) : null,
    budgetActual: cardType === "gift" ? (formData.budgetActual || null) : null,
    giftStatus: cardType === "gift" ? formData.giftStatus : null,
    habitFrequency: cardType === "habit" ? formData.habitFrequency : null,
    habitStreak: cardType === "habit" ? (formData.habitStreak || 0) : null,
    habitLastChecked: cardType === "habit" ? (formData.habitLastChecked || null) : null,
    habitLog: null,
    recurrence: cardType === "task" || cardType === "reminder"
      ? (formData.recurrence !== "none" ? formData.recurrence : null)
      : null,
    reminderAt: formData.reminderAt || null,
    // reset notification flag whenever reminder time changes
    reminderNotifiedAt: isEditing && card && card.reminderAt === (formData.reminderAt || null)
      ? card.reminderNotifiedAt
      : null,
    eventDate: cardType === "reminder" ? (formData.eventDate || null) : null,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) { toast({ title: "Error", description: "Title is required", variant: "destructive" }); return; }
    if (cardType === "job_application" && (linkLabel.trim() || applicationUrl.trim() || editingLinkId)) {
      setLinkError("Add or update this link before saving the card.");
      return;
    }
    try {
      if (isEditing && card) {
        const changedFields = getChangedCardFields(
          card as unknown as Record<string, unknown>,
          buildPayload(),
        );
        await updateCard.mutateAsync({ ...changedFields, id: card.id } as UpdateCard);
        toast({ title: "Success", description: "Card updated" });
      } else {
        await createCard.mutateAsync({ ...buildPayload(), position: 0 } as InsertCard);
        toast({ title: "Success", description: "Card created" });
      }
      onClose();
    } catch { toast({ title: "Error", description: isEditing ? "Failed to update card" : "Failed to create card", variant: "destructive" }); }
  };

  const handleDelete = async () => {
    if (!card) return;
    try { await deleteCard.mutateAsync(card.id); toast({ title: "Success", description: "Card deleted" }); onClose(); }
    catch { toast({ title: "Error", description: "Failed to delete card", variant: "destructive" }); }
  };

  const handleArchive = async () => {
    if (!card) return;
    try { await archiveCard.mutateAsync(card.id); toast({ title: "Archived", description: "Card moved to archive" }); onClose(); }
    catch { toast({ title: "Error", description: "Failed to archive card", variant: "destructive" }); }
  };

  const handleProjectChange = (value: string) => {
    const updates: Record<string, string | number> = { project: value };
    if (value !== "none") {
      const p = projects.find(p => p.name === value);
      if (p?.defaultOwner && (formData.owner === "unassigned" || !formData.owner)) updates.owner = p.defaultOwner;
    }
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const handleCreateNewProject = async () => {
    const name = newProjectName.trim();
    if (!name) return;
    try {
      const created = await createProject.mutateAsync({ name, color: "#6366f1" });
      pendingProjectName.current = created.name;
      setExtraProjects(prev => [...prev, created]);
      setNewProjectName("");
      setShowNewProjectInput(false);
    } catch {
      toast({ title: "Error", description: "Failed to create project", variant: "destructive" });
    }
  };

  const addChecklistItem = () => {
    if (!newChecklistItem.trim()) return;
    setChecklist(prev => [...prev, { id: generateId(), text: newChecklistItem.trim(), checked: false }]);
    setNewChecklistItem("");
  };

  const updateChecklistText = (id: string, text: string) => {
    setChecklist(prev => prev.map(item => item.id === id ? { ...item, text } : item));
  };

  const resetApplicationLink = () => {
    setLinkLabel(""); setApplicationUrl(""); setEditingLinkId(null); setLinkError("");
  };

  const saveApplicationLink = () => {
    const label = linkLabel.trim();
    const url = applicationUrl.trim();
    if (!label) { setLinkError("Add a short label so this link is easy to scan."); return; }
    if (!isHttpUrl(url)) { setLinkError("Use a complete HTTP(S) URL, such as https://company.com/portal."); return; }
    if (!editingLinkId && applicationLinks.length >= 20) { setLinkError("You can save up to 20 links on one application."); return; }
    setApplicationLinks(prev => editingLinkId
      ? prev.map(link => link.id === editingLinkId ? { ...link, label, url } : link)
      : [...prev, { id: generateId(), label, url }]);
    resetApplicationLink();
  };

  const addTag = (tag: string) => {
    const t = tag.trim();
    if (t && !autoTags.includes(t)) setAutoTags(prev => [...prev, t]);
    setNewTag("");
  };

  const checkedCount = checklist.filter(i => i.checked).length;

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? `Edit ${CARD_TYPES.find(t => t.value === cardType)?.label || "Card"}`
              : step === "type" ? "What are you adding?"
              : `New ${CARD_TYPES.find(t => t.value === cardType)?.label}`}
          </DialogTitle>
        </DialogHeader>

        {/* Type selection */}
        {step === "type" && !isEditing && (
          <div className="space-y-3 py-2">
            <p className="text-sm text-gray-500">Choose a card type — it shapes the fields you'll see.</p>
            <div className="grid grid-cols-1 gap-2.5">
              {CARD_TYPES.map(type => {
                const Icon = type.icon;
                const isSelected = cardType === type.value;
                return (
                  <button key={type.value} type="button" onClick={() => setCardType(type.value)}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all ${isSelected ? type.selectedColor : `${type.color} hover:opacity-90`}`}>
                    <Icon className="h-5 w-5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm">{type.label}</div>
                      <div className={`text-xs mt-0.5 ${isSelected ? "opacity-80" : "opacity-60"}`}>{type.description}</div>
                    </div>
                    {isSelected && <Check className="h-4 w-4 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
            <Button className="w-full" onClick={() => {
              const defaultProject = getDefaultProjectForType(cardType, projects);
              if (defaultProject !== "none") {
                setFormData(prev => ({ ...prev, project: defaultProject }));
              }
              setStep("form");
            }}>
              Continue as {CARD_TYPES.find(t => t.value === cardType)?.label}
            </Button>
          </div>
        )}

        {/* Form */}
        {(step === "form" || isEditing) && (
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Type badge (editing) */}
            {isEditing && (() => {
              const type = CARD_TYPES.find(t => t.value === cardType);
              if (!type) return null;
              const Icon = type.icon;
              return (
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${type.color}`}>
                  <Icon className="h-3.5 w-3.5" />{type.label}
                </span>
              );
            })()}

            {/* NOTE: pin toggle at top */}
            {cardType === "note" && (
              <button type="button" onClick={() => setFormData(prev => ({ ...prev, isPinned: prev.isPinned === "true" ? "false" : "true" }))}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium transition-colors ${formData.isPinned === "true" ? "bg-orange-100 text-orange-700 border-orange-300" : "bg-gray-50 text-gray-500 border-gray-200 hover:border-orange-200"}`}>
                <Pin className={`h-3.5 w-3.5 ${formData.isPinned === "true" ? "fill-orange-500" : ""}`} />
                {formData.isPinned === "true" ? "Pinned to top" : "Pin to top of column"}
              </button>
            )}

            {/* Purchase: cover image */}
            {cardType === "purchase" && (
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">Item Image URL <span className="text-gray-400 font-normal">(optional)</span></Label>
                <Input value={formData.imageUrl} onChange={e => setFormData(prev => ({ ...prev, imageUrl: e.target.value }))} placeholder="https://..." />
                {formData.imageUrl && (
                  <div className="mt-2 rounded-lg overflow-hidden h-32 bg-gray-100">
                    <img src={formData.imageUrl} alt="Cover" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = "none")} />
                  </div>
                )}
              </div>
            )}

            {/* Bookmark / Idea: link */}
            {(cardType === "bookmark" || cardType === "idea") && (
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                  <Link className="h-3.5 w-3.5" />{cardType === "bookmark" ? "URL to Save" : "Link"}<span className="text-gray-400 font-normal">(optional)</span>
                </Label>
                <div className="relative">
                  <Input value={formData.linkUrl} onChange={e => handleLinkChange(e.target.value)} placeholder="https://..." />
                  {linkLoading && <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-gray-400" />}
                </div>
                {linkPreview && (
                  <a href={formData.linkUrl} target="_blank" rel="noopener noreferrer" className="block mt-2 rounded-xl border overflow-hidden hover:shadow-md transition-shadow">
                    {linkPreview.image && <img src={linkPreview.image} alt="" className="w-full h-36 object-cover" onError={e => (e.currentTarget.style.display = "none")} />}
                    <div className="p-3 bg-gray-50">
                      {linkPreview.siteName && <p className="text-xs text-gray-400 uppercase tracking-wide mb-0.5">{linkPreview.siteName}</p>}
                      {linkPreview.title && <p className="text-sm font-semibold text-gray-800 line-clamp-1">{linkPreview.title}</p>}
                      {linkPreview.description && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{linkPreview.description}</p>}
                    </div>
                  </a>
                )}
              </div>
            )}

            {/* Title */}
            <div>
              <Label htmlFor="title" className="text-sm font-medium text-gray-700 mb-2">
                {cardType === "note" ? "Heading (optional)" : "Title *"}
              </Label>
              <VoiceInputField value={formData.title} onChange={value => setFormData(prev => ({ ...prev, title: value }))}
                 placeholder={cardType === "idea" ? "Name this idea..." : cardType === "purchase" ? "What are you buying?" : cardType === "bookmark" ? "What is this?" : cardType === "job_application" ? "Company · role..." : cardType === "gift" ? "What's the gift idea?" : cardType === "habit" ? "Name this habit..." : cardType === "note" ? "Title (or leave blank)..." : "Enter card title..."} />
            </div>

            {/* NOTE: large scratchpad textarea */}
            {cardType === "note" && (
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">Your Note</Label>
                <Textarea value={formData.description} onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={"Write anything here — ideas, references, bullet points...\n\n• Use • for bullet lists\n**bold** for emphasis"}
                  rows={10} className="font-mono text-sm resize-y" />
              </div>
            )}

            {/* GIFT fields */}
            {cardType === "gift" && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Recipient</Label>
                    <Input value={formData.recipient} onChange={e => setFormData(prev => ({ ...prev, recipient: e.target.value }))} placeholder="Sam, Mum, Brisbane siblings..." />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Occasion / Deadline</Label>
                    <Input value={formData.occasion} onChange={e => setFormData(prev => ({ ...prev, occasion: e.target.value }))} placeholder="Christmas 2026, Birthday..." />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Budget Estimate</Label>
                    <Input value={formData.budgetEstimated} onChange={e => setFormData(prev => ({ ...prev, budgetEstimated: e.target.value }))} placeholder="$50" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Actual Cost</Label>
                    <Input value={formData.budgetActual} onChange={e => setFormData(prev => ({ ...prev, budgetActual: e.target.value }))} placeholder="$42.50" />
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">Status</Label>
                  <div className="flex gap-2">
                    {GIFT_STATUSES.map(s => (
                      <button key={s.value} type="button"
                        onClick={() => setFormData(prev => ({ ...prev, giftStatus: s.value }))}
                        className={`flex-1 py-2 px-3 rounded-lg border text-xs font-medium transition-all ${formData.giftStatus === s.value ? s.color + " border-current" : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300"}`}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* HABIT fields */}
            {cardType === "habit" && (
              <>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5"><Repeat className="h-3.5 w-3.5" />Frequency</Label>
                  <div className="flex gap-2">
                    {HABIT_FREQUENCIES.map(f => (
                      <button key={f.value} type="button"
                        onClick={() => setFormData(prev => ({ ...prev, habitFrequency: f.value }))}
                        className={`flex-1 py-2 rounded-lg border text-xs font-medium transition-all ${formData.habitFrequency === f.value ? "bg-teal-600 text-white border-teal-600" : "bg-gray-50 text-gray-600 border-gray-200 hover:border-teal-300"}`}>
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                {isEditing && (
                  <div className="flex items-center gap-3 bg-teal-50 border border-teal-100 rounded-xl px-4 py-3">
                    <RefreshCw className="h-4 w-4 text-teal-500 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-teal-800">Current streak: {formData.habitStreak || 0}</p>
                      {formData.habitLastChecked && <p className="text-xs text-teal-600 mt-0.5">Last checked in: {formData.habitLastChecked}</p>}
                    </div>
                    <Button type="button" size="sm" variant="outline" className="ml-auto border-teal-300 text-teal-700"
                      onClick={() => setFormData(prev => ({ ...prev, habitStreak: 0, habitLastChecked: "" }))}>
                      Reset streak
                    </Button>
                  </div>
                )}
              </>
            )}

            {/* REMINDER fields */}
            {cardType === "reminder" && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Who / What</Label>
                    <Input value={formData.recipient} onChange={e => setFormData(prev => ({ ...prev, recipient: e.target.value }))} placeholder="Mum, Sam & Alex, Car rego..." />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Occasion</Label>
                    <Select value={formData.occasion || "Birthday"} onValueChange={v => setFormData(prev => ({ ...prev, occasion: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{REMINDER_OCCASIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                    <CalendarHeart className="h-3.5 w-3.5" />Date
                    <span className="text-gray-400 font-normal text-xs">include the year for birthdays to see their age</span>
                  </Label>
                  <NLDateInput value={formData.eventDate} onChange={v => setFormData(prev => ({ ...prev, eventDate: v }))} placeholder='e.g. "12 aug 1985", "june 3"' />
                </div>
                <button type="button" onClick={() => setFormData(prev => ({ ...prev, recurrence: prev.recurrence === "yearly" ? "none" : "yearly" }))}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm font-medium transition-colors ${formData.recurrence === "yearly" ? "bg-rose-100 text-rose-700 border-rose-300" : "bg-gray-50 text-gray-500 border-gray-200 hover:border-rose-200"}`}>
                  <Repeat className="h-3.5 w-3.5" />
                  {formData.recurrence === "yearly" ? "Repeats every year" : "One-time date"}
                </button>
              </>
            )}

            {/* Bookmark: auto-tags + time + quote */}
            {cardType === "bookmark" && (
              <>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">Auto-Tags{autoTags.length > 0 && <span className="text-xs text-gray-400 font-normal">click to remove</span>}</Label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {autoTags.map(tag => (
                      <button key={tag} type="button" onClick={() => setAutoTags(prev => prev.filter(t => t !== tag))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium hover:bg-red-100 hover:text-red-600 transition-colors">
                        {tag} <X className="h-3 w-3" />
                      </button>
                    ))}
                    <div className="flex gap-1">
                      <Input value={newTag} onChange={e => setNewTag(e.target.value)} onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag(newTag))} placeholder="Add tag..." className="h-7 text-xs w-24 px-2" />
                      <Button type="button" variant="outline" size="sm" className="h-7 px-2" onClick={() => addTag(newTag)}><Plus className="h-3 w-3" /></Button>
                    </div>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />Time to Consume</Label>
                  <div className="flex flex-wrap gap-2">
                    {TIME_OPTIONS.map(opt => (
                      <button key={opt} type="button" onClick={() => setFormData(prev => ({ ...prev, timeToConsume: prev.timeToConsume === opt ? "" : opt }))}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${formData.timeToConsume === opt ? "bg-purple-600 text-white border-purple-600" : "bg-gray-50 text-gray-600 border-gray-200 hover:border-purple-300"}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5"><Quote className="h-3.5 w-3.5" />Key Quote / Highlight<span className="text-gray-400 font-normal text-xs">optional</span></Label>
                  <Textarea value={formData.highlight} onChange={e => setFormData(prev => ({ ...prev, highlight: e.target.value }))} placeholder="Paste the quote or snippet that made you save this..." rows={3} className="text-sm italic" />
                </div>
              </>
            )}

            {cardType === "job_application" && (
              <section className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <div className="rounded-xl bg-sky-600 p-2 text-white"><Briefcase className="h-4 w-4" /></div>
                  <div>
                    <h3 className="text-sm font-semibold text-sky-950">Application links</h3>
                    <p className="text-xs text-sky-700/80">Keep the job post, portfolio submission, and recruiter thread in one place.</p>
                  </div>
                </div>
                {applicationLinks.length > 0 && (
                  <div className="space-y-2">
                    {applicationLinks.map(item => (
                      <div key={item.id} className="flex items-center gap-2 rounded-xl border border-sky-100 bg-white px-3 py-2">
                        <Link className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">{item.label}</span>
                        <button type="button" className="rounded-md p-1 text-slate-400 hover:bg-sky-50 hover:text-sky-700" aria-label={`Edit ${item.label}`}
                          onClick={() => { setEditingLinkId(item.id); setLinkLabel(item.label); setApplicationUrl(item.url); setLinkError(""); }}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${item.label}`}
                          onClick={() => {
                            setApplicationLinks(prev => prev.filter(link => link.id !== item.id));
                            if (editingLinkId === item.id) resetApplicationLink();
                          }}>
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[0.8fr_1.2fr_auto]">
                  <Input value={linkLabel} onChange={e => { setLinkLabel(e.target.value); setLinkError(""); }} placeholder="Label, e.g. Job post" aria-label="Link label" />
                  <Input value={applicationUrl} onChange={e => { setApplicationUrl(e.target.value); setLinkError(""); }} placeholder="https://..." aria-label="Application URL" type="url" />
                  <Button type="button" variant="outline" onClick={saveApplicationLink} className="border-sky-300 text-sky-700 hover:bg-sky-100">
                    {editingLinkId ? "Update" : <><Plus className="mr-1 h-4 w-4" />Add link</>}
                  </Button>
                </div>
                {editingLinkId && <button type="button" onClick={resetApplicationLink} className="text-xs font-medium text-sky-700 hover:underline">Cancel editing</button>}
                {linkError && <p role="alert" className="text-xs font-medium text-rose-600">{linkError}</p>}
              </section>
            )}

            {/* Purchase: shipping fields */}
            {cardType === "purchase" && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label className="text-sm font-medium text-gray-700 mb-2">Store / Vendor</Label><Input value={formData.vendor} onChange={e => setFormData(prev => ({ ...prev, vendor: e.target.value }))} placeholder="Amazon, Etsy..." /></div>
                  <div><Label className="text-sm font-medium text-gray-700 mb-2">Price</Label><Input value={formData.price} onChange={e => setFormData(prev => ({ ...prev, price: e.target.value }))} placeholder="$0.00" /></div>
                  <div><Label className="text-sm font-medium text-gray-700 mb-2">Tracking Number</Label><Input value={formData.trackingNumber} onChange={e => setFormData(prev => ({ ...prev, trackingNumber: e.target.value }))} placeholder="1Z999AA..." /></div>
                  <div><Label className="text-sm font-medium text-gray-700 mb-2">Est. Delivery Date</Label><Input type="date" value={formData.estimatedDelivery} onChange={e => setFormData(prev => ({ ...prev, estimatedDelivery: e.target.value }))} /></div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Shipping Stage</Label>
                    <Select value={formData.shippingStage} onValueChange={v => setFormData(prev => ({ ...prev, shippingStage: v as ShippingStage }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{SHIPPING_STAGES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex">
                  {SHIPPING_STAGES.map((s, i) => {
                    const idx = SHIPPING_STAGES.findIndex(x => x.value === formData.shippingStage);
                    return (
                      <button key={s.value} type="button" onClick={() => setFormData(prev => ({ ...prev, shippingStage: s.value }))}
                        className={`flex-1 text-center text-xs py-1.5 font-medium transition-colors first:rounded-l-lg last:rounded-r-lg border-y border-r first:border-l ${i <= idx ? "bg-emerald-600 text-white border-emerald-600" : "bg-gray-100 text-gray-400 border-gray-200"}`}>
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Description (not note, handled separately) */}
            {cardType !== "note" && (
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">
                  {cardType === "idea" || cardType === "bookmark" ? "Notes" : cardType === "gift" ? "Description / Ideas" : cardType === "habit" ? "Description" : "Description"}
                </Label>
                <VoiceTextArea value={formData.description} onChange={value => setFormData(prev => ({ ...prev, description: value }))}
                  placeholder={cardType === "gift" ? "Describe the gift idea in more detail..." : cardType === "habit" ? "What does this habit involve?" : "Add a description..."} rows={3} />
              </div>
            )}

            {/* Checklist */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                <CheckSquare className="h-3.5 w-3.5" />Checklist{checklist.length > 0 && <span className="ml-auto text-xs font-normal text-gray-400">{checkedCount}/{checklist.length}</span>}
              </Label>
              {checklist.length > 0 && (
                <div className="space-y-1.5 mb-2">
                  {checklist.length > 1 && <div className="w-full bg-gray-100 rounded-full h-1 mb-2"><div className="bg-green-500 h-1 rounded-full" style={{ width: `${(checkedCount / checklist.length) * 100}%` }} /></div>}
                  {checklist.map(item => (
                    <div key={item.id} className="flex items-center gap-2 group">
                      <Checkbox
                        checked={item.checked}
                        onCheckedChange={() => setChecklist(prev => prev.map(i => i.id === item.id ? { ...i, checked: !i.checked } : i))}
                        id={`c-${item.id}`}
                        aria-label={`${item.checked ? "Mark incomplete" : "Mark complete"}: ${item.text}`}
                      />
                      {editingChecklistId === item.id ? (
                        <Input autoFocus value={item.text} onChange={e => updateChecklistText(item.id, e.target.value)}
                          onBlur={() => { if (!item.text.trim()) setChecklist(prev => prev.filter(i => i.id !== item.id)); setEditingChecklistId(null); }}
                          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} className="h-8 flex-1 text-sm" aria-label="Edit checklist step" />
                      ) : (
                        <button type="button" onClick={() => setEditingChecklistId(item.id)}
                          aria-label={`Edit checklist item: ${item.text}`}
                          className={`flex-1 text-left text-sm cursor-text ${item.checked ? "line-through text-gray-400" : "text-gray-700"}`}>{item.text}</button>
                      )}
                      <button type="button" onClick={() => setChecklist(prev => prev.filter(i => i.id !== item.id))}
                        aria-label={`Remove checklist item: ${item.text}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-gray-400 hover:text-red-500"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input value={newChecklistItem} onChange={e => setNewChecklistItem(e.target.value)} onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addChecklistItem())} placeholder="Add an item..." className="text-sm" aria-label="New checklist item" maxLength={500} />
                <Button type="button" variant="outline" size="sm" onClick={addChecklistItem} aria-label="Add checklist item"><Plus className="h-4 w-4" /></Button>
              </div>
            </div>

            {/* NOTE: Convert to another type */}
            {cardType === "note" && (
              <div className="bg-orange-50 border border-orange-100 rounded-xl p-3">
                <p className="text-xs font-medium text-orange-700 mb-2 flex items-center gap-1.5"><ArrowRight className="h-3.5 w-3.5" />Convert this note to another type</p>
                <div className="flex flex-wrap gap-2">
                  {["task", "purchase", "gift", "bookmark", "idea"].map(t => {
                    const type = CARD_TYPES.find(x => x.value === t)!;
                    const Icon = type.icon;
                    return (
                      <button key={t} type="button" onClick={() => convertTo(t)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all ${type.color} hover:opacity-90`}>
                        <Icon className="h-3.5 w-3.5" />{type.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Common fields */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2">Project</Label>
              <div className="flex gap-2">
                <Select value={formData.project} onValueChange={handleProjectChange}>
                  <SelectTrigger className="flex-1"><SelectValue placeholder="Select project..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Project</SelectItem>
                    {allProjects.map(p => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  title="Add new project"
                  onClick={e => { e.preventDefault(); e.stopPropagation(); setShowNewProjectInput(v => !v); }}
                  className="shrink-0 text-indigo-600"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {showNewProjectInput && (
                <div className="flex gap-2 mt-2">
                  <Input
                    autoFocus
                    placeholder="New project name…"
                    value={newProjectName}
                    onChange={e => setNewProjectName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); handleCreateNewProject(); }
                      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setShowNewProjectInput(false); setNewProjectName(""); }
                    }}
                    className="h-9 text-sm"
                  />
                  <Button type="button" size="sm" onClick={e => { e.preventDefault(); e.stopPropagation(); handleCreateNewProject(); }} disabled={!newProjectName.trim() || createProject.isPending} className="h-9 px-3">
                    {createProject.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Add"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={e => { e.preventDefault(); e.stopPropagation(); setShowNewProjectInput(false); setNewProjectName(""); }} className="h-9 px-2">
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cardType !== "purchase" && cardType !== "note" && cardType !== "reminder" && (
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">Due Date</Label>
                  <NLDateInput value={formData.dueDate} onChange={v => setFormData(prev => ({ ...prev, dueDate: v }))} />
                </div>
              )}
              {cardType === "task" && (
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5"><Repeat className="h-3.5 w-3.5" />Repeat</Label>
                  <Select value={formData.recurrence} onValueChange={v => setFormData(prev => ({ ...prev, recurrence: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{RECURRENCE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                  </Select>
                  {formData.recurrence !== "none" && <p className="text-xs text-gray-400 mt-1">Completing this task creates the next one automatically.</p>}
                </div>
              )}
              {cardType !== "habit" && cardType !== "note" && cardType !== "reminder" && (
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">Priority</Label>
                  <Select value={formData.priority} onValueChange={value => setFormData(prev => ({ ...prev, priority: value }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PRIORITY_OPTIONS.map(o => (
                        <SelectItem key={o.value} value={o.value}>
                          <div className="flex items-center space-x-2">
                            <span className={`inline-block w-2 h-2 rounded-full ${o.value === "low" ? "bg-blue-500" : o.value === "medium" ? "bg-yellow-500" : o.value === "high" ? "bg-orange-500" : "bg-red-500"}`} />
                            <span>{o.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {["task", "reminder", "gift"].includes(cardType) && (
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                  <Bell className="h-3.5 w-3.5" />Remind me <span className="text-gray-400 font-normal text-xs">optional — sends a notification</span>
                </Label>
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <NLDateInput withTime value={formData.reminderAt} onChange={v => setFormData(prev => ({ ...prev, reminderAt: v }))} />
                  </div>
                  {formData.reminderAt && (
                    <Button type="button" variant="ghost" size="icon" className="text-gray-400 shrink-0" title="Clear reminder"
                      onClick={() => setFormData(prev => ({ ...prev, reminderAt: "" }))}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cardType !== "habit" && (
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">Owner</Label>
                  <Select value={formData.owner} onValueChange={value => setFormData(prev => ({ ...prev, owner: value }))}>
                    <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {(owners || []).map(o => <SelectItem key={o.id.toString()} value={o.name}>{o.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">Column</Label>
                <Select value={formData.columnId.toString()} onValueChange={value => setFormData(prev => ({ ...prev, columnId: parseInt(value) }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{columns.map(c => <SelectItem key={c.id} value={c.id.toString()}>{c.title}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              {isEditing && (
                <div className="flex space-x-2">
                  <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleteCard.isPending}><Trash2 className="h-4 w-4 mr-2" />Delete</Button>
                  <Button type="button" variant="outline" onClick={handleArchive} disabled={archiveCard.isPending}><Archive className="h-4 w-4 mr-2" />Archive</Button>
                </div>
              )}
              <div className="flex space-x-3 ml-auto">
                {!isEditing && <Button type="button" variant="ghost" onClick={() => setStep("type")}>← Back</Button>}
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="submit" disabled={createCard.isPending || updateCard.isPending}>{isEditing ? "Save Changes" : "Create Card"}</Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
