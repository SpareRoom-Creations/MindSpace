import { askConfirm } from "@/lib/confirm";
import { useState } from "react";
import { Plus, Edit3, Trash2, X, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VoiceInputField } from "@/components/ui/voice-input";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { 
  useCreateProject, 
  useUpdateProject, 
  useDeleteProject 
} from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Project, Owner, InsertProject, UpdateProject } from "@shared/schema";

interface ProjectsManagerProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  owners: Owner[];
}

const colorOptions = [
  "#3B82F6", // Blue
  "#10B981", // Green
  "#8B5CF6", // Purple
  "#F59E0B", // Yellow
  "#EF4444", // Red
  "#06B6D4", // Cyan
  "#84CC16", // Lime
  "#F97316", // Orange
  "#EC4899", // Pink
  "#6B7280", // Gray
];

export function ProjectsManager({ isOpen, onClose, projects, owners }: ProjectsManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    color: "#3B82F6",
    defaultOwner: ""
  });

  const { toast } = useToast();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();

  const resetForm = () => {
    setFormData({ name: "", color: "#3B82F6", defaultOwner: "" });
    setIsCreating(false);
    setEditingProject(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Project name is required",
        variant: "destructive"
      });
      return;
    }

    try {
      const projectData: InsertProject = {
        name: formData.name.trim(),
        color: formData.color,
        defaultOwner: formData.defaultOwner === "none" ? null : formData.defaultOwner || null
      };
      
      await createProject.mutateAsync(projectData);
      toast({
        title: "Success",
        description: "Project created successfully"
      });
      resetForm();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create project",
        variant: "destructive"
      });
    }
  };

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    setFormData({
      name: project.name,
      color: project.color || "#3B82F6",
      defaultOwner: project.defaultOwner || "none"
    });
    setIsCreating(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!editingProject || !formData.name.trim()) {
      toast({
        title: "Error",
        description: "Project name is required",
        variant: "destructive"
      });
      return;
    }

    try {
      const updateData: UpdateProject = {
        id: editingProject.id,
        name: formData.name.trim(),
        color: formData.color,
        defaultOwner: formData.defaultOwner === "none" ? null : formData.defaultOwner || null
      };
      
      await updateProject.mutateAsync(updateData);
      toast({
        title: "Success",
        description: "Project updated successfully"
      });
      resetForm();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update project",
        variant: "destructive"
      });
    }
  };

  const handleDelete = async (project: Project) => {
    if (!await askConfirm(`Are you sure you want to delete "${project.name}"? This will remove the project from all cards.`)) {
      return;
    }

    try {
      await deleteProject.mutateAsync(project.id);
      toast({
        title: "Success",
        description: "Project deleted successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete project",
        variant: "destructive"
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Manage Projects</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCreating(true)}
              disabled={isCreating}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Project
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Create/Edit Form */}
          {isCreating && (
            <div className="border rounded-lg p-4 bg-gray-50">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-medium">
                  {editingProject ? "Edit Project" : "Create New Project"}
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetForm}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <form onSubmit={editingProject ? handleUpdate : handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="projectName">Project Name</Label>
                  <VoiceInputField
                    value={formData.name}
                    onChange={(value) => setFormData(prev => ({ ...prev, name: value }))}
                    placeholder="Enter project name or use voice input..."
                  />
                </div>

                <div>
                  <Label>Project Color</Label>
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

                <div>
                  <Label>Default Owner</Label>
                  <Select
                    value={formData.defaultOwner || "none"}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, defaultOwner: value }))}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="No default owner" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No default owner</SelectItem>
                      {owners.map(owner => (
                        <SelectItem key={owner.id} value={owner.name}>
                          {owner.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-500 mt-1">
                    Auto-fills the Owner field when this project is selected on a new card
                  </p>
                </div>

                <div className="flex space-x-2">
                  <Button 
                    type="submit" 
                    disabled={createProject.isPending || updateProject.isPending}
                  >
                    {editingProject ? "Update Project" : "Create Project"}
                  </Button>
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* Projects List */}
          <div className="space-y-3">
            <h3 className="font-medium text-gray-900">Existing Projects ({projects.length})</h3>
            
            {projects.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Palette className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No projects yet. Create your first project to get started.</p>
              </div>
            ) : (
              <div className="grid gap-2">
                {projects.map((project) => (
                  <div
                    key={project.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: project.color || "#3B82F6" }}
                      />
                      <div>
                        <span className="font-medium">{project.name}</span>
                        {project.defaultOwner && (
                          <span className="text-xs text-gray-500 ml-2">
                            → {project.defaultOwner}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(project)}
                        disabled={isCreating}
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(project)}
                        disabled={deleteProject.isPending}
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
      </DialogContent>
    </Dialog>
  );
}