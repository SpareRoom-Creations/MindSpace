import { useState, useMemo } from "react";
import { DragDropContext, type DragResult } from "@/lib/dnd";
import { Plus, Filter, Settings, Users, BarChart3, List, Columns, Archive } from "lucide-react";
import mindspaceLogo from "@assets/4_1780269724494.png";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { KanbanColumn } from "./kanban-column";
import { ChecklistView } from "./checklist-view";
import { CardModal } from "./card-modal";
import { FilterSidebar } from "./filter-sidebar";
import { ProjectsManager } from "./projects-manager";
import { OwnersManager } from "./owners-manager";
import { AICommandBar } from "./ai-command-bar";
import { 
  useKanbanData, 
  useCreateColumn, 
  useUpdateColumn, 
  useDeleteColumn,
  useMoveCard 
} from "@/hooks/use-kanban";
import { useToast } from "@/hooks/use-toast";
import type { Card, Column } from "@shared/schema";

interface Filters {
  column: string;
  project: string;
  owner: string;
  dueDate: string;
}

function filterCards(cards: Card[], filters: Filters): Card[] {
  return cards.filter(card => {
    if (filters.column && filters.column !== "all" && card.columnId.toString() !== filters.column) {
      return false;
    }
    
    if (filters.project && filters.project !== "all") {
      if (filters.project === "__none__") {
        if (card.project) return false;
      } else if (card.project !== filters.project) {
        return false;
      }
    }
    
    if (filters.owner && filters.owner !== "all" && card.owner !== filters.owner) {
      return false;
    }
    
    if (filters.dueDate && filters.dueDate !== "all") {
      const today = new Date();
      const cardDate = card.dueDate ? new Date(card.dueDate) : null;
      
      switch (filters.dueDate) {
        case "overdue":
          if (!cardDate || cardDate >= today) return false;
          break;
        case "this-week":
          if (!cardDate) return false;
          const weekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
          if (cardDate < today || cardDate > weekFromNow) return false;
          break;
        case "next-week":
          if (!cardDate) return false;
          const nextWeekStart = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
          const nextWeekEnd = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
          if (cardDate < nextWeekStart || cardDate > nextWeekEnd) return false;
          break;
        case "this-month":
          if (!cardDate) return false;
          const monthFromNow = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());
          if (cardDate < today || cardDate > monthFromNow) return false;
          break;
      }
    }
    
    return true;
  });
}

export function KanbanBoard() {
  const [viewMode, setViewMode] = useState<"board" | "checklist">("board");
  const [showCardModal, setShowCardModal] = useState(false);
  const [showColumnModal, setShowColumnModal] = useState(false);
  const [showFilterSidebar, setShowFilterSidebar] = useState(false);
  const [showProjectsManager, setShowProjectsManager] = useState(false);
  const [showOwnersManager, setShowOwnersManager] = useState(false);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [selectedColumnId, setSelectedColumnId] = useState<number | undefined>();
  const [newColumnTitle, setNewColumnTitle] = useState("");
  const [filters, setFilters] = useState<Filters>({
    column: "all",
    project: "all",
    owner: "all",
    dueDate: "all"
  });

  const { data: kanbanData, isLoading } = useKanbanData();
  const createColumn = useCreateColumn();
  const updateColumn = useUpdateColumn();
  const deleteColumn = useDeleteColumn();
  const moveCard = useMoveCard();
  const { toast } = useToast();

  const filteredCards = useMemo(() => {
    if (!kanbanData?.cards) return [];
    return filterCards(kanbanData.cards, filters);
  }, [kanbanData?.cards, filters]);

  const handleDragEnd = async (result: DragResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const cardId = parseInt(draggableId);
    const targetColumnId = parseInt(destination.droppableId);
    const targetPosition = destination.index;

    try {
      await moveCard.mutateAsync({
        cardId,
        targetColumnId,
        targetPosition,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to move card",
        variant: "destructive"
      });
    }
  };

  const handleEditCard = (card: Card) => {
    setSelectedCard(card);
    setShowCardModal(true);
  };

  const handleAddCard = (columnId: number) => {
    setSelectedCard(null);
    setSelectedColumnId(columnId);
    setShowCardModal(true);
  };

  const handleCloseCardModal = () => {
    setShowCardModal(false);
    setSelectedCard(null);
    setSelectedColumnId(undefined);
  };

  const handleUpdateColumn = async (id: number, title: string) => {
    try {
      await updateColumn.mutateAsync({ id, title });
      toast({
        title: "Success",
        description: "Column updated successfully"
      });
    } catch (error) {
      toast({
        title: "Error", 
        description: "Failed to update column",
        variant: "destructive"
      });
    }
  };

  const handleDeleteColumn = async (id: number) => {
    try {
      await deleteColumn.mutateAsync(id);
      toast({
        title: "Success",
        description: "Column deleted successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete column",
        variant: "destructive"
      });
    }
  };

  const handleCreateColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newColumnTitle.trim()) {
      toast({
        title: "Error",
        description: "Column title is required",
        variant: "destructive"
      });
      return;
    }

    try {
      const maxPosition = Math.max(...(kanbanData?.columns.map(c => c.position) || []), -1);
      await createColumn.mutateAsync({
        title: newColumnTitle.trim(),
        position: maxPosition + 1,
      });
      setNewColumnTitle("");
      setShowColumnModal(false);
      toast({
        title: "Success",
        description: "Column created successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create column",
        variant: "destructive"
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  const columns = kanbanData?.columns || [];
  const projects = kanbanData?.projects || [];
  const owners = kanbanData?.owners || [];
  const cards = filteredCards;

  return (
    <>
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 min-w-0">
            <div className="flex items-center space-x-2 flex-shrink-0">
              <img src={mindspaceLogo} alt="MindSpace" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover" />
              <h1 className="text-base sm:text-xl font-semibold text-gray-900 hidden sm:block">MindSpace</h1>
            </div>
            
            <div className="flex items-center space-x-1.5 sm:space-x-3 overflow-x-auto ml-2 scrollbar-hide">
              <div className="flex items-center bg-gray-100 rounded-lg p-0.5 flex-shrink-0">
                <Button
                  variant={viewMode === "board" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("board")}
                  className="flex items-center space-x-1 h-7 sm:h-8 px-2 sm:px-3"
                >
                  <Columns className="h-4 w-4" />
                  <span className="hidden sm:inline">Board</span>
                </Button>
                <Button
                  variant={viewMode === "checklist" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("checklist")}
                  className="flex items-center space-x-1 h-7 sm:h-8 px-2 sm:px-3"
                >
                  <List className="h-4 w-4" />
                  <span className="hidden sm:inline">Checklist</span>
                </Button>
              </div>

              <Link href="/analytics">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                >
                  <BarChart3 className="h-4 w-4" />
                  <span className="hidden md:inline">Analytics</span>
                </Button>
              </Link>
              
              <Link href="/archive">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                >
                  <Archive className="h-4 w-4" />
                  <span className="hidden md:inline">Archive</span>
                </Button>
              </Link>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowFilterSidebar(true)}
                className="flex items-center space-x-1.5 flex-shrink-0 h-8"
              >
                <Filter className="h-4 w-4" />
                <span className="hidden md:inline">Filters</span>
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowProjectsManager(true)}
                className="flex items-center space-x-1.5 flex-shrink-0 h-8"
              >
                <Settings className="h-4 w-4" />
                <span className="hidden md:inline">Projects</span>
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowOwnersManager(true)}
                className="flex items-center space-x-1.5 flex-shrink-0 h-8"
              >
                <Users className="h-4 w-4" />
                <span className="hidden md:inline">Owners</span>
              </Button>
              
              <AICommandBar />

              <Button size="sm" className="flex-shrink-0 h-8" onClick={() => handleAddCard(columns[0]?.id || 1)}>
                <Plus className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Add Card</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {viewMode === "board" ? (
        <main className="h-[calc(100vh-4rem)] overflow-hidden px-4 sm:px-6 lg:px-8 py-6">
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="flex space-x-6 overflow-x-auto h-full pb-4 scroll-smooth kanban-scroll">
              {columns.map((column) => {
                const columnCards = cards
                  .filter(card => card.columnId === column.id)
                  .sort((a, b) => {
                    const aPinned = a.isPinned === "true" ? 0 : 1;
                    const bPinned = b.isPinned === "true" ? 0 : 1;
                    if (aPinned !== bPinned) return aPinned - bPinned;
                    return a.position - b.position;
                  });
                
                return (
                  <KanbanColumn
                    key={column.id}
                    column={column}
                    cards={columnCards}
                    onEditCard={handleEditCard}
                    onAddCard={handleAddCard}
                    onUpdateColumn={handleUpdateColumn}
                    onDeleteColumn={handleDeleteColumn}
                    canDelete={columns.length > 1}
                    owners={owners}
                    projects={projects}
                  />
                );
              })}
              
              {/* Add Column Button */}
              <div className="flex-shrink-0 w-80">
                <Button
                  variant="outline"
                  className="w-full h-20 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 hover:border-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-all"
                  onClick={() => setShowColumnModal(true)}
                >
                  <Plus className="h-5 w-5 mr-2" />
                  <span className="font-medium">Add Column</span>
                </Button>
              </div>
            </div>
          </DragDropContext>
        </main>
      ) : (
        <main className="h-[calc(100vh-4rem)] overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          <ChecklistView
            columns={columns}
            cards={cards}
            owners={owners}
            projects={projects}
            onEditCard={handleEditCard}
          />
        </main>
      )}

      {/* Card Modal */}
      <CardModal
        isOpen={showCardModal}
        onClose={handleCloseCardModal}
        card={selectedCard}
        columns={columns}
        projects={projects}
        owners={owners}
        defaultColumnId={selectedColumnId}
      />

      {/* Column Modal */}
      <Dialog open={showColumnModal} onOpenChange={setShowColumnModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Column</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateColumn} className="space-y-4">
            <div>
              <Label htmlFor="columnTitle">Column Title</Label>
              <Input
                id="columnTitle"
                value={newColumnTitle}
                onChange={(e) => setNewColumnTitle(e.target.value)}
                placeholder="Enter column title..."
                required
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setShowColumnModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createColumn.isPending}>
                Create Column
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Filter Sidebar */}
      <FilterSidebar
        isOpen={showFilterSidebar}
        onClose={() => setShowFilterSidebar(false)}
        columns={columns}
        projects={projects}
        owners={owners}
        filters={filters}
        onFiltersChange={setFilters}
      />

      {/* Projects Manager */}
      <ProjectsManager
        isOpen={showProjectsManager}
        onClose={() => setShowProjectsManager(false)}
        projects={projects}
        owners={owners}
      />

      {/* Owners Manager */}
      <OwnersManager
        isOpen={showOwnersManager}
        onClose={() => setShowOwnersManager(false)}
        owners={owners}
      />
    </>
  );
}
