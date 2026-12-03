import { askConfirm } from "@/lib/confirm";
import { useState, useEffect } from "react";
import { X, Plus, Edit, Trash2, User, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VoiceInputField } from "@/components/ui/voice-input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateOwner, useUpdateOwner, useDeleteOwner } from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import type { Owner, InsertOwner, UpdateOwner } from "@shared/schema";

interface OwnersManagerProps {
  isOpen: boolean;
  onClose: () => void;
  owners: Owner[];
}

export function OwnersManager({ isOpen, onClose, owners }: OwnersManagerProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingOwner, setEditingOwner] = useState<Owner | null>(null);
  const [formData, setFormData] = useState({ name: "", email: "", color: "#6B7280" });
  const [defaultOwnerName, setDefaultOwnerName] = useState<string | null>(null);

  useEffect(() => {
    setDefaultOwnerName(localStorage.getItem("defaultOwner"));
  }, [isOpen]);

  const toggleDefaultOwner = (ownerName: string) => {
    if (defaultOwnerName === ownerName) {
      localStorage.removeItem("defaultOwner");
      setDefaultOwnerName(null);
    } else {
      localStorage.setItem("defaultOwner", ownerName);
      setDefaultOwnerName(ownerName);
    }
  };

  const colorOptions = [
    "#6B7280", // Gray
    "#3B82F6", // Blue
    "#10B981", // Emerald
    "#8B5CF6", // Purple
    "#F59E0B", // Amber
    "#EF4444", // Red
    "#EC4899", // Pink
    "#06B6D4", // Cyan
    "#84CC16", // Lime
    "#F97316", // Orange
  ];

  const createOwner = useCreateOwner();
  const updateOwner = useUpdateOwner();
  const deleteOwner = useDeleteOwner();
  const { toast } = useToast();

  const handleCreate = async () => {
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Owner name is required",
        variant: "destructive",
      });
      return;
    }

    try {
      const ownerData: InsertOwner = {
        name: formData.name.trim(),
        email: formData.email.trim() || undefined,
        color: formData.color,
      };

      await createOwner.mutateAsync(ownerData);
      
      toast({
        title: "Success",
        description: "Owner created successfully",
      });
      
      setFormData({ name: "", email: "", color: "#6B7280" });
      setShowCreateForm(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create owner",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (owner: Owner) => {
    setEditingOwner(owner);
    setFormData({ name: owner.name, email: owner.email || "", color: owner.color || "#6B7280" });
  };

  const handleUpdate = async () => {
    if (!editingOwner || !formData.name.trim()) return;

    try {
      const updateData: UpdateOwner = {
        id: editingOwner.id,
        name: formData.name.trim(),
        email: formData.email.trim() || undefined,
        color: formData.color,
      };

      await updateOwner.mutateAsync(updateData);
      
      toast({
        title: "Success",
        description: "Owner updated successfully",
      });
      
      setEditingOwner(null);
      setFormData({ name: "", email: "", color: "#6B7280" });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update owner",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (owner: Owner) => {
    if (!await askConfirm(`Are you sure you want to delete "${owner.name}"?`)) return;

    try {
      await deleteOwner.mutateAsync(owner.id);
      
      toast({
        title: "Success",
        description: "Owner deleted successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete owner",
        variant: "destructive",
      });
    }
  };

  const handleClose = () => {
    setShowCreateForm(false);
    setEditingOwner(null);
    setFormData({ name: "", email: "", color: "#6B7280" });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
              <User className="text-white h-4 w-4" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900">Manage Owners</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={handleClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Create New Owner */}
          <div className="mb-6">
            {!showCreateForm ? (
              <Button
                onClick={() => setShowCreateForm(true)}
                className="w-full"
                variant="outline"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add New Owner
              </Button>
            ) : (
              <div className="border rounded-lg p-4 space-y-4">
                <h3 className="font-medium text-gray-900">Create New Owner</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="new-owner-name">Name *</Label>
                    <VoiceInputField
                      value={formData.name}
                      onChange={(value) => setFormData(prev => ({ ...prev, name: value }))}
                      placeholder="Enter owner name or use voice input..."
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="new-owner-email">Email</Label>
                    <VoiceInputField
                      value={formData.email}
                      onChange={(value) => setFormData(prev => ({ ...prev, email: value }))}
                      placeholder="Enter email address or use voice input..."
                      type="email"
                    />
                  </div>
                </div>

                <div>
                  <Label>Owner Color</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {colorOptions.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`w-8 h-8 rounded-full border-2 ${
                          formData.color === color ? "border-gray-800" : "border-gray-300"
                        }`}
                        style={{ backgroundColor: color }}
                        onClick={() => setFormData(prev => ({ ...prev, color }))}
                      />
                    ))}
                  </div>
                </div>
                
                <div className="flex space-x-2">
                  <Button
                    onClick={handleCreate}
                    disabled={createOwner.isPending || !formData.name.trim()}
                  >
                    {createOwner.isPending ? "Creating..." : "Create Owner"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowCreateForm(false);
                      setFormData({ name: "", email: "", color: "#6B7280" });
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Owners List */}
          <div className="space-y-3">
            <h3 className="font-medium text-gray-900">Existing Owners ({owners.length})</h3>
            
            {owners.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No owners found</p>
                <p className="text-sm">Create your first owner to get started</p>
              </div>
            ) : (
              <div className="space-y-2">
                {owners.map(owner => (
                  <div
                    key={owner.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center space-x-3">
                      <div 
                        className="w-8 h-8 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: owner.color || "#6B7280" }}
                      >
                        <span className="text-white text-xs font-medium">
                          {owner.name.split(" ").map(n => n[0]).join("").toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-medium">{owner.name}</span>
                          {defaultOwnerName === owner.name && (
                            <span className="text-xs bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded font-medium">Default</span>
                          )}
                        </div>
                        {owner.email && (
                          <p className="text-sm text-gray-500">{owner.email}</p>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleDefaultOwner(owner.name)}
                        title={defaultOwnerName === owner.name ? "Remove as default" : "Set as default owner for new cards"}
                      >
                        <Star className={`h-4 w-4 ${defaultOwnerName === owner.name ? "fill-yellow-400 text-yellow-400" : "text-gray-400"}`} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(owner)}
                        disabled={updateOwner.isPending}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(owner)}
                        disabled={deleteOwner.isPending}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Edit Owner Dialog */}
        <Dialog open={!!editingOwner} onOpenChange={() => setEditingOwner(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Owner</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-owner-name">Name *</Label>
                <Input
                  id="edit-owner-name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter owner name"
                />
              </div>
              
              <div>
                <Label htmlFor="edit-owner-email">Email</Label>
                <Input
                  id="edit-owner-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="Enter email address"
                />
              </div>

              <div>
                <Label>Owner Color</Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {colorOptions.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`w-8 h-8 rounded-full border-2 ${
                        formData.color === color ? "border-gray-800" : "border-gray-300"
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFormData(prev => ({ ...prev, color }))}
                    />
                  ))}
                </div>
              </div>
              
              <div className="flex space-x-2 pt-4">
                <Button
                  onClick={handleUpdate}
                  disabled={updateOwner.isPending || !formData.name.trim()}
                >
                  {updateOwner.isPending ? "Updating..." : "Update Owner"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditingOwner(null);
                    setFormData({ name: "", email: "", color: "#6B7280" });
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}