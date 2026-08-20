import { useState } from "react";
import { X, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { Column, Project, Owner } from "@shared/schema";

interface FilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  columns: Column[];
  projects: Project[];
  owners: Owner[];
  filters: {
    column: string;
    project: string;
    owner: string;
    dueDate: string;
    cardType: string;
  };
  onFiltersChange: (filters: any) => void;
}

const dueDateOptions = [
  { value: "overdue", label: "Overdue" },
  { value: "this-week", label: "This Week" },
  { value: "next-week", label: "Next Week" },
  { value: "this-month", label: "This Month" }
];

const cardTypeOptions = [
  { value: "task", label: "Task" },
  { value: "idea", label: "Idea" },
  { value: "purchase", label: "Purchase" },
  { value: "bookmark", label: "Bookmark" },
  { value: "job_application", label: "Job Application" },
  { value: "note", label: "Note / Scratchpad" },
  { value: "gift", label: "Gift / Occasion" },
  { value: "habit", label: "Habit / Routine" }
];

export function FilterSidebar({ 
  isOpen, 
  onClose, 
  columns, 
  projects,
  owners,
  filters, 
  onFiltersChange 
}: FilterSidebarProps) {
  const [localFilters, setLocalFilters] = useState(filters);

  const handleApplyFilters = () => {
    onFiltersChange(localFilters);
    onClose();
  };

  const handleClearFilters = () => {
    const emptyFilters = {
      column: "all",
      project: "all",
      owner: "all",
      dueDate: "all",
      cardType: "all"
    };
    setLocalFilters(emptyFilters);
    onFiltersChange(emptyFilters);
  };

  return (
    <div className={`fixed top-16 right-0 h-full w-80 bg-white shadow-xl transform transition-transform duration-300 z-30 border-l border-gray-200 ${
      isOpen ? "translate-x-0" : "translate-x-full"
    }`}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center">
            <Filter className="h-5 w-5 mr-2" />
            Filters
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-5 w-5 text-gray-500" />
          </Button>
        </div>
        
        <div className="space-y-6">
          {/* Filter by Column */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2">Column</Label>
            <Select 
              value={localFilters.column} 
              onValueChange={(value) => setLocalFilters(prev => ({ ...prev, column: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Columns" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Columns</SelectItem>
                {columns.map(column => (
                  <SelectItem key={column.id} value={column.id.toString()}>
                    {column.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Filter by Card Type */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2">Card Type</Label>
            <Select 
              value={localFilters.cardType} 
              onValueChange={(value) => setLocalFilters(prev => ({ ...prev, cardType: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {cardTypeOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Filter by Project */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2">Project</Label>
            <Select 
              value={localFilters.project} 
              onValueChange={(value) => setLocalFilters(prev => ({ ...prev, project: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Projects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Projects</SelectItem>
                <SelectItem value="__none__">No Project</SelectItem>
                {(projects || []).map(project => (
                  <SelectItem key={project.id.toString()} value={project.name}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Filter by Owner */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2">Owner</Label>
            <Select 
              value={localFilters.owner} 
              onValueChange={(value) => setLocalFilters(prev => ({ ...prev, owner: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Owners" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Owners</SelectItem>
                {(owners || []).map(owner => (
                  <SelectItem key={owner.id.toString()} value={owner.name}>
                    {owner.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Filter by Due Date */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2">Due Date</Label>
            <Select 
              value={localFilters.dueDate} 
              onValueChange={(value) => setLocalFilters(prev => ({ ...prev, dueDate: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Dates" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dates</SelectItem>
                {dueDateOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex space-x-3 pt-4">
            <Button 
              onClick={handleApplyFilters}
              className="flex-1"
            >
              Apply Filters
            </Button>
            <Button 
              variant="outline" 
              onClick={handleClearFilters}
            >
              Clear
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
