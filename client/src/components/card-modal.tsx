import { useState, useEffect } from "react";
import { X, Trash2 } from "lucide-react";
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
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateCard, useUpdateCard, useDeleteCard } from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import type { Card, Column, InsertCard, UpdateCard } from "@shared/schema";

interface CardModalProps {
  isOpen: boolean;
  onClose: () => void;
  card?: Card | null;
  columns: Column[];
  defaultColumnId?: number;
}

const projects = [
  "Website Redesign",
  "Mobile App",
  "Marketing Campaign",
  "Other"
];

const owners = [
  "John Smith",
  "Sarah Johnson", 
  "Mike Chen"
];

export function CardModal({ 
  isOpen, 
  onClose, 
  card, 
  columns,
  defaultColumnId 
}: CardModalProps) {
  const [formData, setFormData] = useState({
    title: "",
    project: "",
    description: "",
    dueDate: "",
    owner: "",
    columnId: defaultColumnId || (columns[0]?.id ?? 1)
  });

  const { toast } = useToast();
  const createCard = useCreateCard();
  const updateCard = useUpdateCard();
  const deleteCard = useDeleteCard();

  const isEditing = !!card;

  useEffect(() => {
    if (card) {
      setFormData({
        title: card.title,
        project: card.project || "none",
        description: card.description || "",
        dueDate: card.dueDate || "",
        owner: card.owner || "unassigned",
        columnId: card.columnId
      });
    } else {
      setFormData({
        title: "",
        project: "none",
        description: "",
        dueDate: "",
        owner: "unassigned",
        columnId: defaultColumnId || (columns[0]?.id ?? 1)
      });
    }
  }, [card, defaultColumnId, columns]);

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
          columnId: formData.columnId
        };
        await updateCard.mutateAsync(updateData);
        toast({
          title: "Success",
          description: "Card updated successfully"
        });
      } else {
        // Get the highest position in the target column
        const cardsInColumn = columns.find(c => c.id === formData.columnId);
        const maxPosition = 0; // Will be handled by backend
        
        const insertData: InsertCard = {
          title: formData.title,
          project: formData.project === "none" ? null : formData.project || null,
          description: formData.description || null,
          dueDate: formData.dueDate || null,
          owner: formData.owner === "unassigned" ? null : formData.owner || null,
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Card" : "Create New Card"}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Title */}
          <div>
            <Label htmlFor="title" className="text-sm font-medium text-gray-700 mb-2">
              Title *
            </Label>
            <Input
              id="title"
              type="text"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Enter card title..."
              required
            />
          </div>
          
          {/* Project */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2">Project</Label>
            <Select 
              value={formData.project} 
              onValueChange={(value) => setFormData(prev => ({ ...prev, project: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select project..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Project</SelectItem>
                {projects.map(project => (
                  <SelectItem key={project} value={project}>
                    {project}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Description */}
          <div>
            <Label htmlFor="description" className="text-sm font-medium text-gray-700 mb-2">
              Description
            </Label>
            <Textarea
              id="description"
              rows={4}
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Add a description..."
              className="resize-none"
            />
          </div>
          
          {/* Due Date and Owner Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Due Date */}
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
            
            {/* Owner */}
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
                  {owners.map(owner => (
                    <SelectItem key={owner} value={owner}>
                      {owner}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Column Selection for new cards */}
          {!isEditing && (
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
          )}
          
          {/* Action Buttons */}
          <div className="flex justify-between pt-4">
            {isEditing && (
              <Button 
                type="button" 
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteCard.isPending}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Card
              </Button>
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
