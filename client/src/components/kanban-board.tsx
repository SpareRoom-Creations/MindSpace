import { useState, useMemo, type WheelEvent } from "react";
import { DragDropContext, type DragResult } from "@/lib/dnd";
import { Plus, Filter, Settings, Users, BarChart3, List, Columns, Archive, Sparkles, Shuffle, X, ExternalLink, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { ReminderBell } from "./reminder-bell";
import { BoardSwitcher } from "./board-switcher";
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
  cardType: string;
}

function filterCards(cards: Card[], filters: Filters): Card[] {
  return cards.filter(card => {
    if (filters.column && filters.column !== "all" && card.columnId.toString() !== filters.column) {
      return false;
    }

    if (filters.cardType && filters.cardType !== "all" && (card.cardType || "task") !== filters.cardType) {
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

function vibeIsPlayable(url: string): boolean {
  const l = (url || "").toLowerCase();
  return ["youtube.com", "youtu.be", "vimeo.com", "spotify.com", "podcasts.apple.com", "overcast.fm", "pocketcasts.com", "anchor.fm"].some(d => l.includes(d));
}

interface Vibe {
  id: string;
  emoji: string;
  label: string;
  desc: string;
  match: (c: Card) => boolean;
}

const VIBES: Vibe[] = [
  {
    id: "quick", emoji: "⚡", label: "10 minutes to kill", desc: "Quick reads & watches",
    match: (c) => c.cardType === "bookmark" && ["< 5 mins", "5–15 mins", "Quick Watch"].includes(c.timeToConsume || ""),
  },
  {
    id: "create", emoji: "🛠️", label: "I want to create / build", desc: "Your build & app projects",
    match: (c) => !!c.project && /build|app/i.test(c.project),
  },
  {
    id: "chill", emoji: "🎧", label: "Chill / passive mood", desc: "Audio & video to lean back with",
    match: (c) => c.cardType === "bookmark" && (["Audio", "Video"].includes(c.timeToConsume || "") || ((c.autoTags as string[] | null) || []).some(t => /audio|video|podcast|watch|listen/i.test(t)) || vibeIsPlayable(c.linkUrl || "")),
  },
  {
    id: "errands", emoji: "📦", label: "Sort out errands", desc: "Deliveries to unbox & check off",
    match: (c) => c.cardType === "purchase" && ["out_for_delivery", "arrived"].includes(c.shippingStage || ""),
  },
];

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
  const [vibe, setVibe] = useState<string | null>(null);
  const [vibeOpen, setVibeOpen] = useState(false);
  const [sparkCard, setSparkCard] = useState<Card | null>(null);
  const [filters, setFilters] = useState<Filters>({
    column: "all",
    project: "all",
    owner: "all",
    dueDate: "all",
    cardType: "all"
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

  const highlightedIds = useMemo(() => {
    if (!vibe || !kanbanData?.cards) return null;
    const v = VIBES.find(x => x.id === vibe);
    if (!v) return null;
    return new Set(kanbanData.cards.filter(v.match).map(c => c.id));
  }, [vibe, kanbanData?.cards]);

  const activeVibe = VIBES.find(v => v.id === vibe) || null;
  const vibeMatchCount = highlightedIds?.size ?? 0;

  const handleNavigationWheel = (event: WheelEvent<HTMLDivElement>) => {
    const navigation = event.currentTarget;
    const canScrollHorizontally = navigation.scrollWidth > navigation.clientWidth;

    if (canScrollHorizontally && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      navigation.scrollLeft += event.deltaY;
      event.preventDefault();
    }
  };

  const handleFindSpark = () => {
    const allCards = kanbanData?.cards || [];
    const cols = kanbanData?.columns || [];
    const sourceCols = cols.filter(c => /backlog|idea|inbox|scratchpad/i.test(c.title));
    if (sourceCols.length === 0) {
      toast({ title: "No idea lists", description: "Create a Backlog / Ideas or Inbox / Scratchpad column to find a spark." });
      return;
    }
    const sourceIds = new Set(sourceCols.map(c => c.id));
    const pool = allCards.filter(c => sourceIds.has(c.columnId));
    if (pool.length === 0) {
      toast({ title: "Nothing to spark", description: "Your Backlog / Ideas and Inbox / Scratchpad lists are empty." });
      return;
    }
    // Avoid re-picking the card already showing when others are available
    const candidates = sparkCard && pool.length > 1
      ? pool.filter(c => c.id !== sparkCard.id)
      : pool;
    if (sparkCard && pool.length === 1) {
      toast({ title: "That's your only spark", description: "Add more cards to Backlog / Ideas for variety." });
      return;
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setSparkCard(pick);
  };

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
            <div className="flex items-center space-x-2 flex-shrink-0 min-w-0">
              <img src={mindspaceLogo} alt="MindSpace" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover" />
              <h1 className="text-base sm:text-xl font-semibold text-gray-900 hidden lg:block">MindSpace</h1>
              <BoardSwitcher />
            </div>
            
            <div
              aria-label="Board navigation"
              className="ml-2 min-w-0 flex-1 overflow-x-auto overscroll-x-contain py-1"
              onWheel={handleNavigationWheel}
            >
              <div className="flex w-max items-center space-x-1.5 sm:space-x-3 pr-1">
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

              {/* Secondary actions — inline on wide screens */}
              <div className="hidden 2xl:flex items-center space-x-1.5">
                <Link href="/analytics">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                  >
                    <BarChart3 className="h-4 w-4" />
                    <span>Analytics</span>
                  </Button>
                </Link>

                <Link href="/archive">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                  >
                    <Archive className="h-4 w-4" />
                    <span>Archive</span>
                  </Button>
                </Link>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowFilterSidebar(true)}
                  className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                >
                  <Filter className="h-4 w-4" />
                  <span>Filters</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowProjectsManager(true)}
                  className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                >
                  <Settings className="h-4 w-4" />
                  <span>Projects</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowOwnersManager(true)}
                  className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                >
                  <Users className="h-4 w-4" />
                  <span>Owners</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleFindSpark}
                  className="flex items-center space-x-1.5 flex-shrink-0 h-8"
                  title="Find a Spark — pull a random idea from your backlog"
                >
                  <Shuffle className="h-4 w-4" />
                  <span>Spark</span>
                </Button>
              </div>

              {/* Secondary actions — collapsed menu on narrow screens */}
              <div className="2xl:hidden flex-shrink-0">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 px-2 flex-shrink-0" title="More actions">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link href="/analytics">
                        <BarChart3 className="h-4 w-4 mr-2" />Analytics
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/archive">
                        <Archive className="h-4 w-4 mr-2" />Archive
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setShowFilterSidebar(true)}>
                      <Filter className="h-4 w-4 mr-2" />Filters
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setShowProjectsManager(true)}>
                      <Settings className="h-4 w-4 mr-2" />Projects
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setShowOwnersManager(true)}>
                      <Users className="h-4 w-4 mr-2" />Owners
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleFindSpark}>
                      <Shuffle className="h-4 w-4 mr-2" />Find a Spark
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <ReminderBell onOpenCard={handleEditCard} />
              <AICommandBar />

              <Button size="sm" className="flex-shrink-0 h-8" onClick={() => handleAddCard(columns[0]?.id || 1)}>
                <Plus className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Add Card</span>
              </Button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {viewMode === "board" ? (
        <main className="h-[calc(100vh-4rem)] overflow-hidden px-4 sm:px-6 lg:px-8 py-6">
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="flex space-x-4 sm:space-x-6 overflow-x-auto h-full pb-4 scroll-smooth kanban-scroll">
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
                    highlightedIds={highlightedIds}
                  />
                );
              })}
              
              {/* Add Column Button */}
              <div className="flex-shrink-0 w-[85vw] sm:w-80">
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

      {/* Vibe Check floating control (board view only) */}
      {viewMode === "board" && (
        <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
          {vibeOpen && (
            <div className="w-72 bg-white rounded-2xl shadow-2xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-gray-900 text-sm flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-purple-500" />Vibe Check
                </h3>
                <button onClick={() => setVibeOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-gray-500 mb-3">How are you feeling? I'll surface the cards that match and dim the rest.</p>
              <div className="space-y-1.5">
                {VIBES.map(v => (
                  <button
                    key={v.id}
                    onClick={() => { setVibe(v.id); setVibeOpen(false); }}
                    className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-xl border transition-all ${vibe === v.id ? "border-purple-400 bg-purple-50" : "border-gray-100 hover:border-purple-200 hover:bg-purple-50/50"}`}
                  >
                    <span className="text-lg leading-none mt-0.5">{v.emoji}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-gray-800">{v.label}</span>
                      <span className="block text-xs text-gray-400">{v.desc}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeVibe ? (
            <div className="flex items-center gap-1 bg-white rounded-full shadow-lg border border-purple-200 p-1.5">
              <button onClick={() => setVibeOpen(o => !o)} className="flex items-center gap-2 pl-2 pr-1 py-0.5">
                <span className="text-sm">{activeVibe.emoji}</span>
                <span className="text-xs font-medium text-gray-700">{vibeMatchCount} match{vibeMatchCount === 1 ? "" : "es"}</span>
              </button>
              <button
                onClick={() => { setVibe(null); setVibeOpen(false); }}
                className="rounded-full bg-gray-100 hover:bg-gray-200 p-1 text-gray-500"
                title="Clear Vibe Check"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Button
              onClick={() => setVibeOpen(o => !o)}
              className="rounded-full h-12 px-5 shadow-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white"
            >
              <Sparkles className="h-4 w-4 mr-2" />Vibe Check
            </Button>
          )}
        </div>
      )}

      {/* Find a Spark dialog */}
      <Dialog open={!!sparkCard} onOpenChange={(o) => { if (!o) setSparkCard(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-500" />Your Spark
            </DialogTitle>
          </DialogHeader>
          {sparkCard && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-50 to-indigo-50 p-5">
                {sparkCard.project && (
                  <span className="inline-block text-xs font-medium text-purple-600 bg-white/70 rounded-full px-2 py-0.5 mb-2">
                    {sparkCard.project}
                  </span>
                )}
                <h3 className="text-lg font-semibold text-gray-900 mb-1">{sparkCard.title || "Untitled"}</h3>
                {sparkCard.description && (
                  <p className="text-sm text-gray-600 whitespace-pre-wrap line-clamp-5">{sparkCard.description}</p>
                )}
                {sparkCard.linkUrl && (
                  <a
                    href={sparkCard.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-purple-600 hover:underline mt-2"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />Open link
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={handleFindSpark}>
                  <Shuffle className="h-4 w-4 mr-2" />Spark again
                </Button>
                <Button className="flex-1" onClick={() => { const c = sparkCard; setSparkCard(null); if (c) handleEditCard(c); }}>
                  Open card
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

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
