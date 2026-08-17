import OpenAI from "openai";
import { storage } from "./storage";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

interface ActionResult {
  action: string;
  detail: string;
  success: boolean;
}

export async function executeAICommand(userCommand: string, boardId: number): Promise<{ message: string; actions: ActionResult[] }> {
  const kanbanData = await storage.getKanbanData(boardId);

  const boardState = {
    columns: kanbanData.columns.map(c => ({ id: c.id, title: c.title, position: c.position })),
    cards: kanbanData.cards.map(c => ({
      id: c.id,
      title: c.title,
      project: c.project,
      owner: c.owner,
      priority: c.priority,
      dueDate: c.dueDate,
      columnId: c.columnId,
      columnTitle: kanbanData.columns.find(col => col.id === c.columnId)?.title || "Unknown"
    })),
    projects: kanbanData.projects.map(p => ({ id: p.id, name: p.name })),
    owners: kanbanData.owners.map(o => ({ id: o.id, name: o.name })),
  };

  const systemPrompt = `You are an AI assistant for a Kanban board application. The user will give you a natural language command, and you must interpret it and return a JSON plan of actions to execute on the board.

Current board state:
${JSON.stringify(boardState, null, 2)}

Available actions:
1. "create_column" - Create a new column. Params: { title: string, position: number }
2. "move_cards" - Move cards to a column. Params: { cardIds: number[], targetColumnId: number }
3. "create_card" - Create a new card. Params: { title: string, columnId: number, project?: string, owner?: string, priority?: string, description?: string, dueDate?: string }
4. "update_card" - Update a card. Params: { cardId: number, title?: string, project?: string, owner?: string, priority?: string, description?: string }
5. "delete_card" - Delete a card. Params: { cardId: number }
6. "archive_card" - Archive a card. Params: { cardId: number }
7. "rename_column" - Rename a column. Params: { columnId: number, title: string }

Important rules:
- When the user says "except those that are complete" or "except done", exclude cards in the last column (the rightmost column is typically the "done" column).
- When filtering by project, match by the project name field on cards.
- When the user says to move cards "to" a column, if that column doesn't exist yet, include a "create_column" action first, then reference its title for the move.
- For "create_column", use position = total columns count (append to end).
- For "move_cards", you need the actual targetColumnId. If creating a new column, use "NEW_COLUMN" as a placeholder targetColumnId and I'll resolve it.

Respond with ONLY valid JSON in this exact format:
{
  "summary": "Brief description of what will be done",
  "actions": [
    { "type": "action_name", "params": { ... } }
  ]
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-5-nano",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userCommand }
    ],
    response_format: { type: "json_object" },
    max_completion_tokens: 8192,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    return { message: "Sorry, I couldn't understand that command.", actions: [] };
  }

  let plan: { summary: string; actions: Array<{ type: string; params: Record<string, any> }> };
  try {
    plan = JSON.parse(content);
  } catch {
    return { message: "Sorry, I had trouble interpreting that command.", actions: [] };
  }

  const results: ActionResult[] = [];
  let newColumnId: number | null = null;

  // Guard every model-supplied id against cross-board access.
  const assertCardOnBoard = async (cardId: number) => {
    const card = await storage.getCardById(cardId);
    if (!card || card.boardId !== boardId) throw new Error(`Card #${cardId} is not on this board`);
    return card;
  };
  const assertColumnOnBoard = async (columnId: number) => {
    const col = await storage.getColumnById(columnId);
    if (!col || col.boardId !== boardId) throw new Error(`Column #${columnId} is not on this board`);
    return col;
  };

  for (const action of plan.actions) {
    try {
      switch (action.type) {
        case "create_column": {
          const col = await storage.createColumn({
            boardId,
            title: action.params.title,
            position: action.params.position ?? kanbanData.columns.length,
          });
          newColumnId = col.id;
          results.push({ action: "create_column", detail: `Created column "${action.params.title}"`, success: true });
          break;
        }

        case "move_cards": {
          let targetId = action.params.targetColumnId;
          if (targetId === "NEW_COLUMN" && newColumnId) {
            targetId = newColumnId;
          }
          await assertColumnOnBoard(targetId);
          const cardIds: number[] = action.params.cardIds || [];
          for (let i = 0; i < cardIds.length; i++) {
            await assertCardOnBoard(cardIds[i]);
            await storage.moveCard({
              cardId: cardIds[i],
              targetColumnId: targetId,
              targetPosition: i,
            });
          }
          results.push({ action: "move_cards", detail: `Moved ${cardIds.length} card(s)`, success: true });
          break;
        }

        case "create_card": {
          await assertColumnOnBoard(action.params.columnId);
          await storage.createCard({
            title: action.params.title,
            columnId: action.params.columnId,
            project: action.params.project || null,
            owner: action.params.owner || null,
            priority: action.params.priority || "medium",
            description: action.params.description || null,
            dueDate: action.params.dueDate || null,
            position: 0,
          });
          results.push({ action: "create_card", detail: `Created card "${action.params.title}"`, success: true });
          break;
        }

        case "update_card": {
          await assertCardOnBoard(action.params.cardId);
          const updateData: Record<string, any> = { id: action.params.cardId };
          if (action.params.title) updateData.title = action.params.title;
          if (action.params.project) updateData.project = action.params.project;
          if (action.params.owner) updateData.owner = action.params.owner;
          if (action.params.priority) updateData.priority = action.params.priority;
          if (action.params.description) updateData.description = action.params.description;
          await storage.updateCard(updateData as any);
          results.push({ action: "update_card", detail: `Updated card #${action.params.cardId}`, success: true });
          break;
        }

        case "delete_card": {
          await assertCardOnBoard(action.params.cardId);
          await storage.deleteCard(action.params.cardId);
          results.push({ action: "delete_card", detail: `Deleted card #${action.params.cardId}`, success: true });
          break;
        }

        case "archive_card": {
          await assertCardOnBoard(action.params.cardId);
          await storage.archiveCard(action.params.cardId);
          results.push({ action: "archive_card", detail: `Archived card #${action.params.cardId}`, success: true });
          break;
        }

        case "rename_column": {
          await assertColumnOnBoard(action.params.columnId);
          await storage.updateColumn({ id: action.params.columnId, title: action.params.title });
          results.push({ action: "rename_column", detail: `Renamed column to "${action.params.title}"`, success: true });
          break;
        }

        default:
          results.push({ action: action.type, detail: "Unknown action type", success: false });
      }
    } catch (err: any) {
      results.push({ action: action.type, detail: err.message || "Failed", success: false });
    }
  }

  return { message: plan.summary, actions: results };
}
