import { useState, useEffect, useRef } from "react";
import { X, Trash2, Archive, Plus, CheckSquare, Link, ShoppingBag, Lightbulb, ClipboardList, Loader2, Check, Bookmark, Quote, Clock } from "lucide-react";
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
import { useCreateCard, useUpdateCard, useDeleteCard, useArchiveCard } from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Card, Column, Project, Owner, InsertCard, UpdateCard, ChecklistItem, LinkPreview, ShippingStage } from "@shared/schema";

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
  { value: "ordered", label: "Ordered" },
  { value: "shipped", label: "Shipped" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "arrived", label: "Arrived" },
];

const TIME_OPTIONS = ["< 5 mins", "5–15 mins", "Deep Dive", "Video", "Audio", "Quick Watch"];

const CARD_TYPES = [
  {
    value: "task",
    label: "Task",
    description: "Track work with due dates and owners",
    icon: ClipboardList,
    color: "bg-blue-50 border-blue-200 text-blue-700",
    selectedColor: "bg-blue-600 text-white border-blue-600",
  },
  {
    value: "idea",
    label: "Idea",
    description: "Capture inspiration with links & rich previews",
    icon: Lightbulb,
    color: "bg-amber-50 border-amber-200 text-amber-700",
    selectedColor: "bg-amber-500 text-white border-amber-500",
  },
  {
    value: "purchase",
    label: "Purchase",
    description: "Track orders with shipping stages",
    icon: ShoppingBag,
    color: "bg-emerald-50 border-emerald-200 text-emerald-700",
    selectedColor: "bg-emerald-600 text-white border-emerald-600",
  },
  {
    value: "bookmark",
    label: "Bookmark",
    description: "Save links with auto-tags and a key quote",
    icon: Bookmark,
    color: "bg-purple-50 border-purple-200 text-purple-700",
    selectedColor: "bg-purple-600 text-white border-purple-600",
  },
];

function generateId() {
  return Math.random().toString(36).slice(2, 10);
}

export function CardModal({
  isOpen,
  onClose,
  card,
  columns,
  projects,
  owners,
  defaultColumnId,
}: CardModalProps) {
  const [step, setStep] = useState<"type" | "form">("type");
  const [cardType, setCardType] = useState<string>("task");
  const [formData, setFormData] = useState({
    title: "",
    project: "",
    description: "",
    dueDate: "",
    owner: "",
    priority: "medium",
    columnId: defaultColumnId || (columns[0]?.id ?? 1),
    imageUrl: "",
    linkUrl: "",
    trackingNumber: "",
    shippingStage: "ordered" as ShippingStage,
    vendor: "",
    price: "",
    highlight: "",
    timeToConsume: "",
  });
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [autoTags, setAutoTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [linkPreview, setLinkPreview] = useState<LinkPreview | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);
  const [urlType, setUrlType] = useState<string>("");
  const linkDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { toast } = useToast();
  const createCard = useCreateCard();
  const updateCard = useUpdateCard();
  const deleteCard = useDeleteCard();
  const archiveCard = useArchiveCard();

  const isEditing = !!card;

  useEffect(() => {
    if (isOpen) {
      if (card) {
        setStep("form");
        setCardType(card.cardType || "task");
        setFormData({
          title: card.title,
          project: card.project || "none",
          description: card.description || "",
          dueDate: card.dueDate || "",
          owner: card.owner || "unassigned",
          priority: card.priority || "medium",
          columnId: card.columnId,
          imageUrl: card.imageUrl || "",
          linkUrl: card.linkUrl || "",
          trackingNumber: card.trackingNumber || "",
          shippingStage: (card.shippingStage as ShippingStage) || "ordered",
          vendor: card.vendor || "",
          price: card.price || "",
          highlight: card.highlight || "",
          timeToConsume: card.timeToConsume || "",
        });
        setChecklist((card.checklistItems as ChecklistItem[]) || []);
        setAutoTags((card.autoTags as string[]) || []);
        setLinkPreview((card.linkPreviewData as LinkPreview) || null);
        setUrlType("");
      } else {
        setStep("type");
        setCardType("task");
        const savedDefaultOwner = localStorage.getItem("defaultOwner");
        const validDefault = savedDefaultOwner && owners.some(o => o.name === savedDefaultOwner);
        setFormData({
          title: "",
          project: "none",
          description: "",
          dueDate: "",
          owner: validDefault ? savedDefaultOwner! : "unassigned",
          priority: "medium",
          columnId: defaultColumnId || (columns[0]?.id ?? 1),
          imageUrl: "",
          linkUrl: "",
          trackingNumber: "",
          shippingStage: "ordered",
          vendor: "",
          price: "",
          highlight: "",
          timeToConsume: "",
        });
        setChecklist([]);
        setAutoTags([]);
        setLinkPreview(null);
        setNewChecklistItem("");
        setUrlType("");
      }
    }
  }, [card, defaultColumnId, columns, owners, isOpen]);

  const fetchLinkPreview = async (url: string) => {
    if (!url || !url.startsWith("http")) {
      setLinkPreview(null);
      setAutoTags([]);
      setUrlType("");
      return;
    }
    setLinkLoading(true);
    try {
      const res = await apiRequest("POST", "/api/link-preview", { url });
      const data = await res.json();
      setLinkPreview(data);
      if (data.autoTags) setAutoTags(data.autoTags);
      if (data.timeToConsume && !formData.timeToConsume) {
        setFormData(prev => ({ ...prev, timeToConsume: data.timeToConsume }));
      }
      if (data.urlType) setUrlType(data.urlType);
      if (data.title && !formData.title) {
        setFormData(prev => ({ ...prev, title: data.title }));
      }
    } catch {
      setLinkPreview(null);
    } finally {
      setLinkLoading(false);
    }
  };

  const handleLinkChange = (url: string) => {
    setFormData(prev => ({ ...prev, linkUrl: url }));
    if (linkDebounceRef.current) clearTimeout(linkDebounceRef.current);
    linkDebounceRef.current = setTimeout(() => fetchLinkPreview(url), 800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast({ title: "Error", description: "Title is required", variant: "destructive" });
      return;
    }

    const baseData = {
      title: formData.title,
      project: formData.project === "none" ? null : formData.project || null,
      description: formData.description || null,
      dueDate: formData.dueDate || null,
      owner: formData.owner === "unassigned" ? null : formData.owner || null,
      priority: formData.priority,
      columnId: formData.columnId,
      cardType,
      imageUrl: formData.imageUrl || null,
      linkUrl: ["idea", "bookmark"].includes(cardType) ? (formData.linkUrl || null) : null,
      linkPreviewData: ["idea", "bookmark"].includes(cardType) ? (linkPreview || null) : null,
      checklistItems: checklist.length > 0 ? checklist : null,
      trackingNumber: cardType === "purchase" ? (formData.trackingNumber || null) : null,
      shippingStage: cardType === "purchase" ? formData.shippingStage : null,
      vendor: cardType === "purchase" ? (formData.vendor || null) : null,
      price: cardType === "purchase" ? (formData.price || null) : null,
      highlight: cardType === "bookmark" ? (formData.highlight || null) : null,
      timeToConsume: cardType === "bookmark" ? (formData.timeToConsume || null) : null,
      autoTags: cardType === "bookmark" ? (autoTags.length > 0 ? autoTags : null) : null,
    };

    try {
      if (isEditing && card) {
        await updateCard.mutateAsync({ ...baseData, id: card.id } as UpdateCard);
        toast({ title: "Success", description: "Card updated" });
      } else {
        await createCard.mutateAsync({ ...baseData, position: 0 } as InsertCard);
        toast({ title: "Success", description: "Card created" });
      }
      onClose();
    } catch {
      toast({ title: "Error", description: isEditing ? "Failed to update card" : "Failed to create card", variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!card) return;
    try {
      await deleteCard.mutateAsync(card.id);
      toast({ title: "Success", description: "Card deleted" });
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to delete card", variant: "destructive" });
    }
  };

  const handleArchive = async () => {
    if (!card) return;
    try {
      await archiveCard.mutateAsync(card.id);
      toast({ title: "Archived", description: "Card moved to archive" });
      onClose();
    } catch {
      toast({ title: "Error", description: "Failed to archive card", variant: "destructive" });
    }
  };

  const handleProjectChange = (value: string) => {
    const updates: Record<string, string | number> = { project: value };
    if (value !== "none") {
      const selectedProject = projects.find(p => p.name === value);
      if (selectedProject?.defaultOwner && (formData.owner === "unassigned" || !formData.owner)) {
        updates.owner = selectedProject.defaultOwner;
      }
    }
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const addChecklistItem = () => {
    if (!newChecklistItem.trim()) return;
    setChecklist(prev => [...prev, { id: generateId(), text: newChecklistItem.trim(), checked: false }]);
    setNewChecklistItem("");
  };

  const toggleChecklistItem = (id: string) => {
    setChecklist(prev => prev.map(item => item.id === id ? { ...item, checked: !item.checked } : item));
  };

  const removeChecklistItem = (id: string) => {
    setChecklist(prev => prev.filter(item => item.id !== id));
  };

  const addTag = (tag: string) => {
    const t = tag.trim();
    if (t && !autoTags.includes(t)) setAutoTags(prev => [...prev, t]);
    setNewTag("");
  };

  const removeTag = (tag: string) => setAutoTags(prev => prev.filter(t => t !== tag));

  const checkedCount = checklist.filter(i => i.checked).length;

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? `Edit ${CARD_TYPES.find(t => t.value === cardType)?.label || "Card"}`
              : step === "type"
              ? "What are you adding?"
              : `New ${CARD_TYPES.find(t => t.value === cardType)?.label}`}
          </DialogTitle>
        </DialogHeader>

        {/* Type selection step */}
        {step === "type" && !isEditing && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-500">Choose a card type — it shapes the fields you'll see.</p>
            <div className="grid grid-cols-1 gap-3">
              {CARD_TYPES.map(type => {
                const Icon = type.icon;
                const isSelected = cardType === type.value;
                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => setCardType(type.value)}
                    className={`flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                      isSelected ? type.selectedColor : `${type.color} hover:opacity-90`
                    }`}
                  >
                    <Icon className="h-6 w-6 flex-shrink-0" />
                    <div>
                      <div className="font-semibold text-sm">{type.label}</div>
                      <div className={`text-xs mt-0.5 ${isSelected ? "opacity-80" : "opacity-70"}`}>{type.description}</div>
                    </div>
                    {isSelected && <Check className="h-5 w-5 ml-auto flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
            <Button className="w-full mt-2" onClick={() => setStep("form")}>
              Continue as {CARD_TYPES.find(t => t.value === cardType)?.label}
            </Button>
          </div>
        )}

        {/* Form step */}
        {(step === "form" || isEditing) && (
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Card type badge (editing) */}
            {isEditing && (
              <div className="flex items-center gap-2">
                {(() => {
                  const type = CARD_TYPES.find(t => t.value === cardType);
                  if (!type) return null;
                  const Icon = type.icon;
                  return (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${type.color}`}>
                      <Icon className="h-3.5 w-3.5" />{type.label}
                    </span>
                  );
                })()}
              </div>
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

            {/* Bookmark / Idea: link + preview */}
            {(cardType === "bookmark" || cardType === "idea") && (
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                  <Link className="h-3.5 w-3.5" />
                  {cardType === "bookmark" ? "URL to Save" : "Link"}
                  <span className="text-gray-400 font-normal">(optional)</span>
                </Label>
                <div className="relative">
                  <Input value={formData.linkUrl} onChange={e => handleLinkChange(e.target.value)} placeholder="https://..." />
                  {linkLoading && <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-gray-400" />}
                </div>
                {linkPreview && (
                  <a href={formData.linkUrl} target="_blank" rel="noopener noreferrer" className="block mt-2 rounded-xl border overflow-hidden hover:shadow-md transition-shadow">
                    {linkPreview.image && (
                      <img src={linkPreview.image} alt="" className="w-full h-36 object-cover" onError={e => (e.currentTarget.style.display = "none")} />
                    )}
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
              <Label htmlFor="title" className="text-sm font-medium text-gray-700 mb-2">Title *</Label>
              <VoiceInputField
                value={formData.title}
                onChange={value => setFormData(prev => ({ ...prev, title: value }))}
                placeholder={
                  cardType === "idea" ? "Name this idea..." :
                  cardType === "purchase" ? "What are you buying?" :
                  cardType === "bookmark" ? "What is this?" :
                  "Enter card title or use voice input..."
                }
              />
            </div>

            {/* Bookmark: auto-tags + time to consume */}
            {cardType === "bookmark" && (
              <>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                    Auto-Tags
                    {autoTags.length > 0 && <span className="text-xs text-gray-400 font-normal">click to remove</span>}
                  </Label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {autoTags.map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium hover:bg-red-100 hover:text-red-600 transition-colors"
                      >
                        {tag} <X className="h-3 w-3" />
                      </button>
                    ))}
                    <div className="flex gap-1">
                      <Input
                        value={newTag}
                        onChange={e => setNewTag(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag(newTag))}
                        placeholder="Add tag..."
                        className="h-7 text-xs w-24 px-2"
                      />
                      <Button type="button" variant="outline" size="sm" className="h-7 px-2" onClick={() => addTag(newTag)}>
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Time to Consume
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {TIME_OPTIONS.map(opt => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, timeToConsume: prev.timeToConsume === opt ? "" : opt }))}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                          formData.timeToConsume === opt
                            ? "bg-purple-600 text-white border-purple-600"
                            : "bg-gray-50 text-gray-600 border-gray-200 hover:border-purple-300"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                    <Quote className="h-3.5 w-3.5" /> Key Quote / Highlight
                    <span className="text-gray-400 font-normal text-xs">optional</span>
                  </Label>
                  <Textarea
                    value={formData.highlight}
                    onChange={e => setFormData(prev => ({ ...prev, highlight: e.target.value }))}
                    placeholder="Paste the quote, idea, or snippet that made you save this..."
                    rows={3}
                    className="text-sm italic"
                  />
                </div>
              </>
            )}

            {/* Purchase: vendor, price, tracking, stage */}
            {cardType === "purchase" && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Store / Vendor</Label>
                    <Input value={formData.vendor} onChange={e => setFormData(prev => ({ ...prev, vendor: e.target.value }))} placeholder="Amazon, Etsy..." />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Price</Label>
                    <Input value={formData.price} onChange={e => setFormData(prev => ({ ...prev, price: e.target.value }))} placeholder="$0.00" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Tracking Number</Label>
                    <Input value={formData.trackingNumber} onChange={e => setFormData(prev => ({ ...prev, trackingNumber: e.target.value }))} placeholder="1Z999AA10123456784" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-gray-700 mb-2">Shipping Stage</Label>
                    <Select value={formData.shippingStage} onValueChange={v => setFormData(prev => ({ ...prev, shippingStage: v as ShippingStage }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SHIPPING_STAGES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex justify-between">
                  {SHIPPING_STAGES.map((s, i) => {
                    const stageIndex = SHIPPING_STAGES.findIndex(x => x.value === formData.shippingStage);
                    const active = i <= stageIndex;
                    return (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, shippingStage: s.value }))}
                        className={`flex-1 text-center text-xs py-1.5 font-medium transition-colors first:rounded-l-lg last:rounded-r-lg border-y border-r first:border-l ${
                          active ? "bg-emerald-600 text-white border-emerald-600" : "bg-gray-100 text-gray-400 border-gray-200"
                        }`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Description / Notes */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2">
                {cardType === "idea" ? "Notes" : cardType === "bookmark" ? "Notes" : "Description"}
              </Label>
              <VoiceTextArea
                value={formData.description}
                onChange={value => setFormData(prev => ({ ...prev, description: value }))}
                placeholder={cardType === "bookmark" ? "Additional context..." : cardType === "idea" ? "Jot down your thoughts..." : "Add a description or use voice input..."}
                rows={3}
              />
            </div>

            {/* Checklist */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                <CheckSquare className="h-3.5 w-3.5" />
                Checklist
                {checklist.length > 0 && <span className="ml-auto text-xs font-normal text-gray-400">{checkedCount}/{checklist.length}</span>}
              </Label>
              {checklist.length > 0 && (
                <div className="space-y-1.5 mb-2">
                  {checklist.length > 1 && (
                    <div className="w-full bg-gray-100 rounded-full h-1 mb-2">
                      <div className="bg-green-500 h-1 rounded-full transition-all" style={{ width: `${(checkedCount / checklist.length) * 100}%` }} />
                    </div>
                  )}
                  {checklist.map(item => (
                    <div key={item.id} className="flex items-center gap-2 group">
                      <Checkbox checked={item.checked} onCheckedChange={() => toggleChecklistItem(item.id)} id={`check-${item.id}`} />
                      <label htmlFor={`check-${item.id}`} className={`flex-1 text-sm cursor-pointer ${item.checked ? "line-through text-gray-400" : "text-gray-700"}`}>
                        {item.text}
                      </label>
                      <button type="button" onClick={() => removeChecklistItem(item.id)} className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-opacity">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  value={newChecklistItem}
                  onChange={e => setNewChecklistItem(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addChecklistItem())}
                  placeholder="Add an item..."
                  className="text-sm"
                />
                <Button type="button" variant="outline" size="sm" onClick={addChecklistItem}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Common fields */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2">Project</Label>
              <Select value={formData.project} onValueChange={handleProjectChange}>
                <SelectTrigger><SelectValue placeholder="Select project..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Project</SelectItem>
                  {(projects || []).map(project => (
                    <SelectItem key={project.id} value={project.name}>{project.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cardType !== "purchase" && (
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2">Due Date</Label>
                  <Input type="date" value={formData.dueDate} onChange={e => setFormData(prev => ({ ...prev, dueDate: e.target.value }))} />
                </div>
              )}
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">Priority</Label>
                <Select value={formData.priority} onValueChange={value => setFormData(prev => ({ ...prev, priority: value }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center space-x-2">
                          <span className={`inline-block w-2 h-2 rounded-full ${option.value === "low" ? "bg-blue-500" : option.value === "medium" ? "bg-yellow-500" : option.value === "high" ? "bg-orange-500" : "bg-red-500"}`} />
                          <span>{option.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">Owner</Label>
                <Select value={formData.owner} onValueChange={value => setFormData(prev => ({ ...prev, owner: value }))}>
                  <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {(owners || []).map(owner => (
                      <SelectItem key={owner.id.toString()} value={owner.name}>{owner.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2">Column</Label>
                <Select value={formData.columnId.toString()} onValueChange={value => setFormData(prev => ({ ...prev, columnId: parseInt(value) }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {columns.map(column => (
                      <SelectItem key={column.id} value={column.id.toString()}>{column.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              {isEditing && (
                <div className="flex space-x-2">
                  <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleteCard.isPending}>
                    <Trash2 className="h-4 w-4 mr-2" />Delete
                  </Button>
                  <Button type="button" variant="outline" onClick={handleArchive} disabled={archiveCard.isPending}>
                    <Archive className="h-4 w-4 mr-2" />Archive
                  </Button>
                </div>
              )}
              <div className="flex space-x-3 ml-auto">
                {!isEditing && (
                  <Button type="button" variant="ghost" onClick={() => setStep("type")}>← Back</Button>
                )}
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="submit" disabled={createCard.isPending || updateCard.isPending}>
                  {isEditing ? "Save Changes" : "Create Card"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
