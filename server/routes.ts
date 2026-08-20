import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { executeAICommand } from "./ai-commands";
import { requireAuth } from "./auth";
import { setupRealtime, broadcastBoardChange } from "./realtime";
import { 
  insertColumnSchema, 
  insertCardSchema, 
  updateCardSchema, 
  updateColumnSchema,
  insertProjectSchema,
  updateProjectSchema,
  insertOwnerSchema,
  updateOwnerSchema,
  insertBoardSchema,
  cardApplicationLinksSchema,
} from "@shared/schema";
import { z } from "zod";

const moveCardSchema = z.object({
  cardId: z.number(),
  targetColumnId: z.number(),
  targetPosition: z.number(),
});

function parseBoardId(req: Request): number | null {
  const raw = req.query.boardId ?? req.body?.boardId;
  const id = parseInt(String(raw));
  return isNaN(id) ? null : id;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Everything under /api requires a signed-in user
  app.use("/api", requireAuth);

  /** 400 if boardId missing, 403 if the user can't access it; returns boardId or null. */
  async function requireBoardAccess(req: Request, res: Response): Promise<number | null> {
    const boardId = parseBoardId(req);
    if (boardId === null) {
      res.status(400).json({ message: "boardId is required" });
      return null;
    }
    const ok = await storage.hasBoardAccess(boardId, req.userId!, req.userEmail || "");
    if (!ok) {
      res.status(403).json({ message: "No access to this board" });
      return null;
    }
    return boardId;
  }

  /** Access check for id-based operations: resolves the entity's board. */
  async function checkAccess(req: Request, res: Response, boardId: number | undefined): Promise<boolean> {
    if (boardId === undefined) {
      res.status(404).json({ message: "Not found" });
      return false;
    }
    const ok = await storage.hasBoardAccess(boardId, req.userId!, req.userEmail || "");
    if (!ok) {
      res.status(403).json({ message: "No access to this board" });
      return false;
    }
    return true;
  }

  // ── Boards ────────────────────────────────────────────────────────────
  app.get("/api/boards", async (req, res) => {
    try {
      const boards = await storage.getBoardsForUser(req.userId!, req.userEmail || "");
      res.json(boards);
    } catch (error) {
      console.error("Failed to fetch boards:", error);
      res.status(500).json({ message: "Failed to fetch boards" });
    }
  });

  app.post("/api/boards", async (req, res) => {
    try {
      const { name } = insertBoardSchema.parse(req.body);
      const board = await storage.createBoard(name, req.userId!);
      res.status(201).json({ ...board, role: "owner" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid board data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create board" });
      }
    }
  });

  app.put("/api/boards/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (!(await storage.isBoardOwner(id, req.userId!))) {
        return res.status(403).json({ message: "Only the board owner can rename it" });
      }
      const { name } = insertBoardSchema.parse(req.body);
      const board = await storage.renameBoard(id, name);
      broadcastBoardChange(id);
      res.json(board);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid board data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to rename board" });
      }
    }
  });

  app.delete("/api/boards/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (!(await storage.isBoardOwner(id, req.userId!))) {
        return res.status(403).json({ message: "Only the board owner can delete it" });
      }
      const boards = await storage.getBoardsForUser(req.userId!, req.userEmail || "");
      if (boards.filter(b => b.role === "owner").length <= 1) {
        return res.status(400).json({ message: "You can't delete your only board" });
      }
      await storage.deleteBoard(id);
      broadcastBoardChange(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete board" });
    }
  });

  // Board members (sharing)
  app.get("/api/boards/:id/members", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const board = await storage.getBoard(id);
      if (!(await checkAccess(req, res, board?.id))) return;
      res.json(await storage.getBoardMembers(id));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch members" });
    }
  });

  app.post("/api/boards/:id/members", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (!(await storage.isBoardOwner(id, req.userId!))) {
        return res.status(403).json({ message: "Only the board owner can invite members" });
      }
      const { email } = z.object({ email: z.string().email() }).parse(req.body);
      if (email.toLowerCase().trim() === (req.userEmail || "")) {
        return res.status(400).json({ message: "You already own this board" });
      }
      const member = await storage.addBoardMember(id, email);
      res.status(201).json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "A valid email is required" });
      } else {
        res.status(500).json({ message: "Failed to add member" });
      }
    }
  });

  app.delete("/api/boards/:id/members/:memberId", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (!(await storage.isBoardOwner(id, req.userId!))) {
        return res.status(403).json({ message: "Only the board owner can remove members" });
      }
      await storage.removeBoardMember(id, parseInt(req.params.memberId));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to remove member" });
    }
  });

  // ── Kanban data ───────────────────────────────────────────────────────
  app.get("/api/kanban", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      const data = await storage.getKanbanData(boardId);
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch kanban data" });
    }
  });

  // ── Columns ───────────────────────────────────────────────────────────
  app.get("/api/columns", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      res.json(await storage.getColumns(boardId));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch columns" });
    }
  });

  app.post("/api/columns", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      const column = insertColumnSchema.parse({ ...req.body, boardId });
      const created = await storage.createColumn(column);
      broadcastBoardChange(boardId);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid column data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create column" });
      }
    }
  });

  app.put("/api/columns/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = (await storage.getColumnById?.(id)) ?? undefined;
      const boardId = existing?.boardId;
      if (!(await checkAccess(req, res, boardId))) return;
      const updates = updateColumnSchema.parse({ ...req.body, id, boardId });
      const updated = await storage.updateColumn(updates);
      broadcastBoardChange(boardId!);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid column data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update column" });
      }
    }
  });

  app.delete("/api/columns/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getColumnById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      await storage.deleteColumn(id);
      broadcastBoardChange(existing!.boardId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete column" });
    }
  });

  // ── Cards ─────────────────────────────────────────────────────────────
  app.get("/api/cards", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      res.json(await storage.getCards(boardId));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch cards" });
    }
  });

  app.get("/api/cards/archived", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      res.json(await storage.getArchivedCards(boardId));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch archived cards" });
    }
  });

  app.post("/api/cards", async (req, res) => {
    try {
      const card = insertCardSchema.parse(req.body);
      const col = await storage.getColumnById?.(card.columnId);
      if (!(await checkAccess(req, res, col?.boardId))) return;
      const created = await storage.createCard(card);
      broadcastBoardChange(col!.boardId);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid card data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create card" });
      }
    }
  });

  app.put("/api/cards/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getCardById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      const updates = updateCardSchema.parse({ ...req.body, id, boardId: existing!.boardId });
      const applicationLinks = Object.prototype.hasOwnProperty.call(updates, "applicationLinks")
        ? updates.applicationLinks
        : existing!.applicationLinks;
      cardApplicationLinksSchema.parse({
        cardType: updates.cardType ?? existing!.cardType ?? "task",
        applicationLinks,
      });
      if (updates.columnId !== undefined && updates.columnId !== existing!.columnId) {
        const targetCol = await storage.getColumnById(updates.columnId);
        if (!targetCol || targetCol.boardId !== existing!.boardId) {
          return res.status(400).json({ message: "Target column is not on this board" });
        }
      }
      const updated = await storage.updateCard(updates);
      broadcastBoardChange(existing!.boardId);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid card data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update card" });
      }
    }
  });

  app.delete("/api/cards/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getCardById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      await storage.deleteCard(id);
      broadcastBoardChange(existing!.boardId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete card" });
    }
  });

  app.post("/api/cards/move", async (req, res) => {
    try {
      const moveRequest = moveCardSchema.parse(req.body);
      const existing = await storage.getCardById?.(moveRequest.cardId);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      const targetCol = await storage.getColumnById(moveRequest.targetColumnId);
      if (!targetCol || targetCol.boardId !== existing!.boardId) {
        return res.status(400).json({ message: "Target column is not on this board" });
      }
      await storage.moveCard(moveRequest);
      broadcastBoardChange(existing!.boardId);
      res.status(200).json({ message: "Card moved successfully" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid move request", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to move card" });
      }
    }
  });

  app.post("/api/cards/:id/archive", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getCardById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      const card = await storage.archiveCard(id);
      broadcastBoardChange(existing!.boardId);
      res.json(card);
    } catch (error) {
      res.status(500).json({ message: "Failed to archive card" });
    }
  });

  app.post("/api/cards/:id/unarchive", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getCardById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      const card = await storage.unarchiveCard(id);
      broadcastBoardChange(existing!.boardId);
      res.json(card);
    } catch (error) {
      res.status(500).json({ message: "Failed to unarchive card" });
    }
  });

  // ── Projects ──────────────────────────────────────────────────────────
  app.get("/api/projects", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      res.json(await storage.getProjects(boardId));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      const project = insertProjectSchema.parse({ ...req.body, boardId });
      const created = await storage.createProject(project);
      broadcastBoardChange(boardId);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid project data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create project" });
      }
    }
  });

  app.put("/api/projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getProjectById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      const updates = updateProjectSchema.parse({ ...req.body, id, boardId: existing!.boardId });
      const updated = await storage.updateProject(updates);
      broadcastBoardChange(existing!.boardId);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid project data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update project" });
      }
    }
  });

  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getProjectById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      await storage.deleteProject(id);
      broadcastBoardChange(existing!.boardId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // ── Owners ────────────────────────────────────────────────────────────
  app.get("/api/owners", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      res.json(await storage.getOwners(boardId));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch owners" });
    }
  });

  app.post("/api/owners", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      const owner = insertOwnerSchema.parse({ ...req.body, boardId });
      const created = await storage.createOwner(owner);
      broadcastBoardChange(boardId);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid owner data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create owner" });
      }
    }
  });

  app.patch("/api/owners/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        res.status(400).json({ message: "Invalid owner ID" });
        return;
      }
      const existing = await storage.getOwnerById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      const updateData = updateOwnerSchema.parse({ ...req.body, id, boardId: existing!.boardId });
      const updated = await storage.updateOwner(updateData);
      broadcastBoardChange(existing!.boardId);
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid owner data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update owner" });
      }
    }
  });

  app.delete("/api/owners/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getOwnerById?.(id);
      if (!(await checkAccess(req, res, existing?.boardId))) return;
      await storage.deleteOwner(id);
      broadcastBoardChange(existing!.boardId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete owner" });
    }
  });

  // ── Link preview ──────────────────────────────────────────────────────
  app.post("/api/link-preview", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url || typeof url !== "string") {
        res.status(400).json({ message: "URL is required" });
        return;
      }

      // Auto-detect URL type for tags + time estimate
      const detectUrlMeta = (u: string): { tags: string[]; timeToConsume: string; urlType: string } => {
        const l = u.toLowerCase();
        if (l.includes("youtube.com") || l.includes("youtu.be") || l.includes("vimeo.com"))
          return { tags: ["Video"], timeToConsume: "Video", urlType: "video" };
        if (l.includes("spotify.com/episode") || l.includes("podcasts.apple.com") || l.includes("podbean.com") || l.includes("anchor.fm") || l.includes("overcast.fm") || l.includes("pocketcasts.com") || l.includes("buzzsprout.com") || l.includes("simplecast.com"))
          return { tags: ["Podcast", "Audio"], timeToConsume: "Audio", urlType: "audio" };
        if (l.includes("instagram.com") || l.includes("pinterest.com") || l.includes("behance.net") || l.includes("dribbble.com") || l.includes("unsplash.com"))
          return { tags: ["Visual", "Inspiration"], timeToConsume: "< 5 mins", urlType: "visual" };
        if (l.includes("medium.com") || l.includes("substack.com"))
          return { tags: ["Reading"], timeToConsume: "Deep Dive", urlType: "article" };
        if (l.includes("twitter.com") || l.includes("x.com"))
          return { tags: ["Social"], timeToConsume: "< 5 mins", urlType: "social" };
        if (l.includes("github.com"))
          return { tags: ["Code", "Reference"], timeToConsume: "5–15 mins", urlType: "article" };
        if (l.includes("reddit.com"))
          return { tags: ["Discussion"], timeToConsume: "5–15 mins", urlType: "article" };
        if (l.includes("netflix.com") || l.includes("hulu.com") || l.includes("disneyplus.com") || l.includes("primevideo.com"))
          return { tags: ["Video", "Streaming"], timeToConsume: "Video", urlType: "video" };
        if (l.includes("amazon.com") || l.includes("etsy.com") || l.includes("ebay.com"))
          return { tags: ["Shopping"], timeToConsume: "< 5 mins", urlType: "shopping" };
        if (l.includes("spotify.com"))
          return { tags: ["Music", "Audio"], timeToConsume: "Audio", urlType: "audio" };
        return { tags: ["Article"], timeToConsume: "5–15 mins", urlType: "article" };
      };

      const { tags, timeToConsume, urlType } = detectUrlMeta(url);

      let html = "";
      try {
        const response = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; ProjectFlow/1.0)" },
          signal: AbortSignal.timeout(8000),
        });
        if (response.ok) {
          html = await response.text();
        }
      } catch {
        // Proceed with just URL-based detection
      }

      const getMeta = (property: string): string | undefined => {
        if (!html) return undefined;
        const ogMatch = html.match(new RegExp(`<meta[^>]+property=["']og:${property}["'][^>]+content=["']([^"']+)["']`, "i"));
        if (ogMatch) return ogMatch[1];
        const nameMatch = html.match(new RegExp(`<meta[^>]+name=["']${property}["'][^>]+content=["']([^"']+)["']`, "i"));
        if (nameMatch) return nameMatch[1];
        const revMatch = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property=["']og:${property}["']|name=["']${property}["'])`, "i"));
        return revMatch?.[1];
      };

      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

      // Estimate reading time from word count
      let computedTimeToConsume = timeToConsume;
      if (html && urlType === "article") {
        const textContent = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        const wordCount = textContent.split(" ").length;
        const minutesRead = Math.round(wordCount / 200);
        if (minutesRead <= 4) computedTimeToConsume = "< 5 mins";
        else if (minutesRead <= 15) computedTimeToConsume = "5–15 mins";
        else computedTimeToConsume = "Deep Dive";
      }

      const preview = {
        title: getMeta("title") || (titleMatch ? titleMatch[1].trim() : undefined),
        description: getMeta("description"),
        image: getMeta("image"),
        siteName: getMeta("site_name"),
        url,
        autoTags: tags,
        timeToConsume: computedTimeToConsume,
        urlType,
      };

      res.json(preview);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to fetch link preview" });
    }
  });

  // ── AI command ────────────────────────────────────────────────────────
  app.post("/api/ai-command", async (req, res) => {
    try {
      const boardId = await requireBoardAccess(req, res);
      if (boardId === null) return;
      const { command } = req.body;
      if (!command || typeof command !== "string") {
        res.status(400).json({ message: "Command is required" });
        return;
      }
      const result = await executeAICommand(command, boardId);
      broadcastBoardChange(boardId);
      res.json(result);
    } catch (error: any) {
      console.error("AI command error:", error);
      res.status(500).json({ message: error.message || "Failed to execute AI command" });
    }
  });

  const httpServer = createServer(app);
  setupRealtime(httpServer);
  return httpServer;
}
