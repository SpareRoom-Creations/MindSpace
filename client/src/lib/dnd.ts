import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';

export { DragDropContext, Droppable, Draggable };

export interface DragResult {
  draggableId: string;
  type: string;
  source: {
    droppableId: string;
    index: number;
  };
  destination?: {
    droppableId: string;
    index: number;
  } | null;
  reason: string;
}
