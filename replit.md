# ProjectFlow - Kanban Board Application

## Overview
A comprehensive Kanban Board application with customizable columns, drag-and-drop card functionality, filtering, analytics, voice-to-text input, archive system, and AI-powered automation.

## Architecture
- **Frontend**: React + Vite, TailwindCSS, shadcn/ui, react-beautiful-dnd, recharts
- **Backend**: Express.js with Drizzle ORM
- **Database**: PostgreSQL
- **AI**: OpenAI via Replit AI Integrations (gpt-5-nano for command interpretation)

## Key Features
- Kanban board with customizable columns (default: To Do, Doing, Done)
- **Dual view mode**: Toggle between Board (Kanban) and Checklist views
- Drag-and-drop card management
- Cards with Title, Project, Description, Due Date, Owner, and Priority fields
- Priority levels: Low, Medium, High, Urgent (color-coded)
- Dynamic project/owner management with color customization
- Projects support a **default owner** that auto-fills the Owner field when creating new cards
- Default owner selection in Owners Manager (star icon, persisted in localStorage)
- Filtering by column, project, owner, due date
- Advanced analytics dashboard (Overview, Performance, Distribution, Trends)
- Voice-to-text input using Web Speech API
- **Archive system**: Cards in Done column auto-archived after 30 days; manual archive/unarchive; searchable archive page
- **AI Command Bar**: Natural language commands to automate board actions (Ctrl+K to toggle, supports voice input)

## File Structure
- `shared/schema.ts` - Drizzle models (columns, cards, projects, owners, conversations, messages)
- `server/routes.ts` - API routes including archive and AI command endpoints
- `server/storage.ts` - Storage interface with archive/unarchive/autoArchive methods
- `server/ai-commands.ts` - AI command interpreter using OpenAI
- `server/replit_integrations/` - OpenAI integration boilerplate (chat, audio, image, batch)
- `client/src/components/kanban-board.tsx` - Main board component with view toggle
- `client/src/components/kanban-column.tsx` - Column component
- `client/src/components/kanban-card.tsx` - Card component
- `client/src/components/checklist-view.tsx` - Checklist view component
- `client/src/components/card-modal.tsx` - Card create/edit modal with archive button and project-owner auto-fill
- `client/src/components/ai-command-bar.tsx` - AI command bar component
- `client/src/components/filter-sidebar.tsx` - Filter sidebar
- `client/src/components/projects-manager.tsx` - Projects manager dialog with default owner support
- `client/src/components/owners-manager.tsx` - Owners manager dialog with default owner star selection
- `client/src/pages/analytics.tsx` - Analytics dashboard
- `client/src/pages/archive.tsx` - Archive page with search, restore, and delete
- `client/src/hooks/use-kanban.ts` - Data fetching hooks including archive hooks

## Card Types
When creating a new card, you first choose a type — this shapes the fields you see:
- **Task** — standard card with title, description, due date, owner, priority
- **Idea** — paste a URL and get an auto-generated link preview (image, title, description); plus notes
- **Purchase** — item image URL, vendor, price, tracking number, and a visual 4-stage shipping progress bar (Ordered → Shipped → Out for Delivery → Arrived)
- **Bookmark** — URL with auto-tags, time-to-consume badge, and a key quote/highlight field
- **Note / Scratchpad** — large plain-text area with inline markdown (bold, bullets, headings); can be pinned to top of column; "Convert to →" button converts to Task, Purchase, Gift, Bookmark, or Idea
- **Gift / Occasion** — recipient, occasion/deadline text, estimated vs actual budget, status progression (💡 Idea → 🛠 In Progress → 🎁 Wrapped & Ready)
- **Habit / Routine** — frequency toggle (Daily/Weekly/Fortnightly), streak counter with flame icon, one-click "Check in" button directly on the card face (no modal needed); resets per frequency window
- **All types** — optional checklist sub-tasks with checkboxes and a progress bar

Cards on the board visually reflect their type: type icon, cover image for purchases, link preview snippet for ideas, checklist progress bar, shipping stage indicator, gift status badge, habit streak + check-in button, pinned note indicator (orange ring + pin icon).

## AI Command Bar
- Activated via the sparkle AI button in the header or Ctrl+K keyboard shortcut
- Accepts natural language commands like "Create a column called Backlog and move all high priority cards there"
- Supports voice input via microphone button
- Interprets commands using OpenAI, generates a plan, and executes actions on the board
- Shows results with success/failure indicators for each action
- Available actions: create/rename columns, move/create/update/delete/archive cards

## View Modes
- **Board**: Traditional Kanban columns with drag-and-drop
- **Checklist**: List view grouped by columns, with circle/check icons to mark items done (moves cards to last column)

## Archive System
- Auto-archives: Cards in the last column (Done) with a due date older than 30 days are automatically archived on each data fetch
- Manual archive: Archive button in the card edit modal
- Archive page (`/archive`): Browse, search, restore, or permanently delete archived cards
- Unarchiving restores cards to the first column
