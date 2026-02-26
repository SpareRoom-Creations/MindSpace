import { useState, useEffect } from "react";
import { X, Trash2, Archive } from "lucide-react";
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
import { VoiceInputField, VoiceTextArea } from "@/components/ui/voice-input";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateCard, useUpdateCard, useDeleteCard, useArchiveCard } from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import type { Card, Column, Project, Owner, InsertCard, UpdateCard } from "@shared/schema";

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
  { value: "low", label: "Low", color: "bg-blue-100 text-blue-700" },
  { value: "medium", label: "Medium", color: "bg-yellow-100 text-yellow-700" },
  { value: "high", label: "High", color: "bg-orange-100 text-orange-700" },
  { value: "urgent", label: "Urgent", color: "bg-red-100 text-red-700" },
];

export function CardModal({ 
  isOpen, 
  onClose, 
  card, 
  columns,
  projects,
  owners,
  defaultColumnId 
}: CardModalProps) {
  const [formData, setFormData] = useState({
    title: "",
    project: "",
    description: "",
    dueDate: "",
    owner: "",
    priority: "medium",
    columnId: defaultColumnId || (columns[0]?.id ?? 1)
  });

  const { toast } = useToast();
  const createCard = useCreateCard();
  const updateCard = useUpdateCard();
  const deleteCard = useDeleteCard();
  const archiveCard = useArchiveCard();

  const isEditing = !!card;

  useEffect(() => {
    if (card) {
      setFormData({
        title: card.title,
        project: card.project || "none",
        description: card.description || "",
        dueDate: card.dueDate || "",
        owner: card.owner || "unassigned",
        priority: card.priority || "medium",
        columnId: card.columnId
      });
    } else {
      const savedDefaultOwner = localStorage.getItem("defaultOwner");
      const validDefault = savedDefaultOwner && owners.some(o => o.name === savedDefaultOwner);
      setFormData({
        title: "",
        project: "none",
        description: "",
        dueDate: "",
        owner: validDefault ? savedDefaultOwner : "unassigned",
        priority: "medium",
        columnId: defaultColumnId || (columns[0]?.id ?? 1)
      });
    }
  }, [card, defaultColumnId, columns, owners]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      toast({
        title: "Error",
        description: "Title is required",
        variant: "destructive"
      });
      return;
    }

    try {
      if (isEditing && card) {
        const updateData: UpdateCard = {
          id: card.id,
          title: formData.title,
          project: formData.project === "none" ? null : formData.project || null,
          description: formData.description || null,
          dueDate: formData.dueDate || null,
          owner: formData.owner === "unassigned" ? null : formData.owner || null,
          priority: formData.priority,
          columnId: formData.columnId
        };
        await updateCard.mutateAsync(updateData);
        toast({
          title: "Success",
          description: "Card updated successfully"
        });
      } else {
        const maxPosition = 0;
        
        const insertData: InsertCard = {
          title: formData.title,
          project: formData.project === "none" ? null : formData.project || null,
          description: formData.description || null,
          dueDate: formData.dueDate || null,
          owner: formData.owner === "unassigned" ? null : formData.owner || null,
          priority: formData.priority,
          columnId: formData.columnId,
          position: maxPosition
        };
        await createCard.mutateAsync(insertData);
        toast({
          title: "Success",
          description: "Card created successfully"
        });
      }
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: isEditing ? "Failed to update card" : "Failed to create card",
        variant: "destructive"
      });
    }
  };

  const handleDelete = async () => {
    if (!card) return;
    
    try {
      await deleteCard.mutateAsync(card.id);
      toast({
        title: "Success",
        description: "Card deleted successfully"
      });
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete card",
        variant: "destructive"
      });
    }
  };

  const handleArchive = async () => {
    if (!card) return;
    
    try {
      await archiveCard.mutateAsync(card.id);
      toast({
        title: "Archived",
        description: "Card moved to archive"
      });
      onClose();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to archive card",
        variant: "destructive"
      });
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Card" : "Create New Card"}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <Label htmlFor="title" className="text-sm font-medium text-gray-700 mb-2">
              Title *
            </Label>
            <VoiceInputField
              value={formData.title}
              onChange={(value) => setFormData(prev => ({ ...prev, title: value }))}
              placeholder="Enter card title or use voice input..."
            />
          </div>
          
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2">Project</Label>
            <Select 
              value={formData.project} 
              onValueChange={handleProjectChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select project..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Project</SelectItem>
                {(projects || []).map(project => (
                  <SelectItem key={project.id} value={project.name}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div>
            <Label htmlFor="description" className="text-sm font-medium text-gray-700 mb-2">
              Description
            </Label>
            <VoiceTextArea
              value={formData.description}
              onChange={(value) => setFormData(prev => ({ ...prev, description: value }))}
              placeholder="Add a description or use voice input..."
              rows={4}
            />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="dueDate" className="text-sm font-medium text-gray-700 mb-2">
                Due Date
              </Label>
              <Input
                id="dueDate"
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
              />
            </div>
            
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2">Priority</Label>
              <Select 
                value={formData.priority} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, priority: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select priority..." />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex items-center space-x-2">
                        <span className={`inline-block w-2 h-2 rounded-full ${
                          option.value === "low" ? "bg-blue-500" :
                          option.value === "medium" ? "bg-yellow-500" :
                          option.value === "high" ? "bg-orange-500" :
                          "bg-red-500"
                        }`} />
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
              <Select 
                value={formData.owner} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, owner: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {(owners || []).map(owner => (
                    <SelectItem key={owner.id.toString()} value={owner.name}>
                      {owner.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2">Column</Label>
              <Select 
                value={formData.columnId.toString()} 
                onValueChange={(value) => setFormData(prev => ({ ...prev, columnId: parseInt(value) }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.map(column => (
                    <SelectItem key={column.id} value={column.id.toString()}>
                      {column.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="flex justify-between pt-4">
            {isEditing && (
              <div className="flex space-x-2">
                <Button 
                  type="button" 
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteCard.isPending}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={handleArchive}
                  disabled={archiveCard.isPending}
                >
                  <Archive className="h-4 w-4 mr-2" />
                  Archive
                </Button>
              </div>
            )}
            
            <div className="flex space-x-3 ml-auto">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createCard.isPending || updateCard.isPending}
              >
                {isEditing ? "Save Changes" : "Create Card"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
