import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useBoardId } from "@/lib/board-context";
import type { 
  KanbanData, 
  Column, 
  Card,
  Project,
  Owner,
  InsertColumn, 
  InsertCard, 
  UpdateCard, 
  UpdateColumn,
  InsertProject,
  UpdateProject,
  InsertOwner,
  UpdateOwner,
  MoveCardRequest
} from "@shared/schema";

export function useKanbanData() {
  const boardId = useBoardId();
  return useQuery<KanbanData>({
    queryKey: ["/api/kanban", boardId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/kanban?boardId=${boardId}`);
      return res.json();
    },
    enabled: boardId !== null,
  });
}

export function useCreateColumn() {
  const queryClient = useQueryClient();
  const boardId = useBoardId();
  
  return useMutation({
    mutationFn: async (column: InsertColumn): Promise<Column> => {
      const res = await apiRequest("POST", "/api/columns", { ...column, boardId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
    },
  });
}

export function useUpdateColumn() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (update: UpdateColumn): Promise<Column> => {
      const res = await apiRequest("PUT", `/api/columns/${update.id}`, update);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
    },
  });
}

export function useDeleteColumn() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: number): Promise<void> => {
      await apiRequest("DELETE", `/api/columns/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
    },
  });
}

export function useCreateCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (card: InsertCard): Promise<Card> => {
      const res = await apiRequest("POST", "/api/cards", card);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
    },
  });
}

export function useUpdateCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (update: UpdateCard): Promise<Card> => {
      const res = await apiRequest("PUT", `/api/cards/${update.id}`, update);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
    },
  });
}

export function useDeleteCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: number): Promise<void> => {
      await apiRequest("DELETE", `/api/cards/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
    },
  });
}

export function useMoveCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (moveRequest: MoveCardRequest): Promise<void> => {
      await apiRequest("POST", "/api/cards/move", moveRequest);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
    },
  });
}

// Projects hooks
export function useCreateProject() {
  const queryClient = useQueryClient();
  const boardId = useBoardId();
  
  return useMutation({
    mutationFn: async (project: InsertProject): Promise<Project> => {
      const res = await apiRequest("POST", "/api/projects", { ...project, boardId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (update: UpdateProject): Promise<Project> => {
      const res = await apiRequest("PUT", `/api/projects/${update.id}`, update);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: number): Promise<void> => {
      await apiRequest("DELETE", `/api/projects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });
}

export function useCreateOwner() {
  const queryClient = useQueryClient();
  const boardId = useBoardId();
  
  return useMutation({
    mutationFn: async (owner: InsertOwner): Promise<Owner> => {
      const res = await apiRequest("POST", "/api/owners", { ...owner, boardId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/owners"] });
    },
  });
}

export function useUpdateOwner() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (update: UpdateOwner): Promise<Owner> => {
      const res = await apiRequest("PATCH", `/api/owners/${update.id}`, update);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/owners"] });
    },
  });
}

export function useDeleteOwner() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: number): Promise<void> => {
      await apiRequest("DELETE", `/api/owners/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/owners"] });
    },
  });
}

export function useArchivedCards() {
  const boardId = useBoardId();
  return useQuery<Card[]>({
    queryKey: ["/api/cards/archived", boardId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/cards/archived?boardId=${boardId}`);
      return res.json();
    },
    enabled: boardId !== null,
  });
}

export function useArchiveCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: number): Promise<Card> => {
      const res = await apiRequest("POST", `/api/cards/${id}/archive`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cards/archived"] });
    },
  });
}

export function useUnarchiveCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: number): Promise<Card> => {
      const res = await apiRequest("POST", `/api/cards/${id}/unarchive`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cards/archived"] });
    },
  });
}
