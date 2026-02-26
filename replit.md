# ProjectFlow - Kanban Board Application

## Overview
A comprehensive Kanban Board application with customizable columns, drag-and-drop card functionality, filtering, analytics, and voice-to-text input.

## Architecture
- **Frontend**: React + Vite, TailwindCSS, shadcn/ui, react-beautiful-dnd, recharts
- **Backend**: Express.js with Drizzle ORM
- **Database**: PostgreSQL

## Key Features
- Kanban board with customizable columns (default: Ideas, In Progress, Done)
- **Dual view mode**: Toggle between Board (Kanban) and Checklist views
- Drag-and-drop card management
- Cards with Title, Project, Description, Due Date, Owner, and Priority fields
- Priority levels: Low, Medium, High, Urgent (color-coded)
- Dynamic project/owner management with color customization
- Filtering by column, project, owner, due date
- Advanced analytics dashboard (Overview, Performance, Distribution, Trends)
- Voice-to-text input using Web Speech API

## File Structure
- `shared/schema.ts` - Drizzle models (columns, cards, projects, owners)
- `server/routes.ts` - API routes
- `server/storage.ts` - Storage interface and implementation
- `client/src/components/kanban-board.tsx` - Main board component with view toggle
- `client/src/components/kanban-column.tsx` - Column component
- `client/src/components/kanban-card.tsx` - Card component
- `client/src/components/checklist-view.tsx` - Checklist view component
- `client/src/components/card-modal.tsx` - Card create/edit modal
- `client/src/components/filter-sidebar.tsx` - Filter sidebar
- `client/src/components/projects-manager.tsx` - Projects manager dialog
- `client/src/components/owners-manager.tsx` - Owners manager dialog
- `client/src/pages/analytics.tsx` - Analytics dashboard
- `client/src/hooks/use-kanban.ts` - Data fetching hooks
- `client/src/hooks/use-speech-recognition.ts` - Speech recognition hook
- `client/src/components/ui/voice-input.tsx` - Voice input components

## View Modes
- **Board**: Traditional Kanban columns with drag-and-drop
- **Checklist**: List view grouped by columns, with circle/check icons to mark items done (moves cards to last column)
