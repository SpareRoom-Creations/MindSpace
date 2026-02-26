# ProjectFlow - Kanban Board Application

## Overview
A comprehensive Kanban Board application with customizable columns, drag-and-drop card functionality, filtering, analytics, voice-to-text input, and archive system.

## Architecture
- **Frontend**: React + Vite, TailwindCSS, shadcn/ui, react-beautiful-dnd, recharts
- **Backend**: Express.js with Drizzle ORM
- **Database**: PostgreSQL

## Key Features
- Kanban board with customizable columns (default: To Do, Doing, Done)
- **Dual view mode**: Toggle between Board (Kanban) and Checklist views
- Drag-and-drop card management
- Cards with Title, Project, Description, Due Date, Owner, and Priority fields
- Priority levels: Low, Medium, High, Urgent (color-coded)
- Dynamic project/owner management with color customization
- Projects support a **default owner** that auto-fills the Owner field when creating new cards
- Filtering by column, project, owner, due date
- Advanced analytics dashboard (Overview, Performance, Distribution, Trends)
- Voice-to-text input using Web Speech API
- **Archive system**: Cards in Done column auto-archived after 30 days; manual archive/unarchive; searchable archive page

## File Structure
- `shared/schema.ts` - Drizzle models (columns, cards, projects, owners) with archivedAt and defaultOwner fields
- `server/routes.ts` - API routes including archive endpoints
- `server/storage.ts` - Storage interface with archive/unarchive/autoArchive methods
- `client/src/components/kanban-board.tsx` - Main board component with view toggle
- `client/src/components/kanban-column.tsx` - Column component
- `client/src/components/kanban-card.tsx` - Card component
- `client/src/components/checklist-view.tsx` - Checklist view component
- `client/src/components/card-modal.tsx` - Card create/edit modal with archive button and project-owner auto-fill
- `client/src/components/filter-sidebar.tsx` - Filter sidebar
- `client/src/components/projects-manager.tsx` - Projects manager dialog with default owner support
- `client/src/components/owners-manager.tsx` - Owners manager dialog
- `client/src/pages/analytics.tsx` - Analytics dashboard
- `client/src/pages/archive.tsx` - Archive page with search, restore, and delete
- `client/src/hooks/use-kanban.ts` - Data fetching hooks including archive hooks
- `client/src/hooks/use-speech-recognition.ts` - Speech recognition hook
- `client/src/components/ui/voice-input.tsx` - Voice input components

## View Modes
- **Board**: Traditional Kanban columns with drag-and-drop
- **Checklist**: List view grouped by columns, with circle/check icons to mark items done (moves cards to last column)

## Archive System
- Auto-archives: Cards in the last column (Done) with a due date older than 30 days are automatically archived on each data fetch
- Manual archive: Archive button in the card edit modal
- Archive page (`/archive`): Browse, search, restore, or permanently delete archived cards
- Unarchiving restores cards to the first column
