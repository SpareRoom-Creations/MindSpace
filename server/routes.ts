import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { executeAICommand } from "./ai-commands";
import { 
  insertColumnSchema, 
  insertCardSchema, 
  updateCardSchema, 
  updateColumnSchema,
  insertProjectSchema,
  updateProjectSchema,
  insertOwnerSchema,
  updateOwnerSchema,
  type MoveCardRequest
} from "@shared/schema";
import { z } from "zod";

const moveCardSchema = z.object({
  cardId: z.number(),
  targetColumnId: z.number(),
  targetPosition: z.number(),
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Get all kanban data
  app.get("/api/kanban", async (req, res) => {
    try {
      const data = await storage.getKanbanData();
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch kanban data" });
    }
  });

  // Columns endpoints
  app.get("/api/columns", async (req, res) => {
    try {
      const columns = await storage.getColumns();
      res.json(columns);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch columns" });
    }
  });

  app.post("/api/columns", async (req, res) => {
    try {
      const column = insertColumnSchema.parse(req.body);
      const created = await storage.createColumn(column);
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
      const updates = updateColumnSchema.parse({ ...req.body, id });
      const updated = await storage.updateColumn(updates);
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
      await storage.deleteColumn(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete column" });
    }
  });

  // Cards endpoints
  app.get("/api/cards", async (req, res) => {
    try {
      const cards = await storage.getCards();
      res.json(cards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch cards" });
    }
  });

  app.get("/api/cards/column/:columnId", async (req, res) => {
    try {
      const columnId = parseInt(req.params.columnId);
      const cards = await storage.getCardsByColumn(columnId);
      res.json(cards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch cards" });
    }
  });

  app.post("/api/cards", async (req, res) => {
    try {
      const card = insertCardSchema.parse(req.body);
      const created = await storage.createCard(card);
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
      const updates = updateCardSchema.parse({ ...req.body, id });
      const updated = await storage.updateCard(updates);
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
      await storage.deleteCard(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete card" });
    }
  });

  app.post("/api/cards/move", async (req, res) => {
    try {
      const moveRequest = moveCardSchema.parse(req.body);
      await storage.moveCard(moveRequest);
      res.status(200).json({ message: "Card moved successfully" });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid move request", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to move card" });
      }
    }
  });

  // Archive endpoints
  app.get("/api/cards/archived", async (req, res) => {
    try {
      const archivedCards = await storage.getArchivedCards();
      res.json(archivedCards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch archived cards" });
    }
  });

  app.post("/api/cards/:id/archive", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const card = await storage.archiveCard(id);
      res.json(card);
    } catch (error) {
      res.status(500).json({ message: "Failed to archive card" });
    }
  });

  app.post("/api/cards/:id/unarchive", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const card = await storage.unarchiveCard(id);
      res.json(card);
    } catch (error) {
      res.status(500).json({ message: "Failed to unarchive card" });
    }
  });

  // Projects endpoints
  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    try {
      const project = insertProjectSchema.parse(req.body);
      const created = await storage.createProject(project);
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
      const updates = updateProjectSchema.parse({ ...req.body, id });
      const updated = await storage.updateProject(updates);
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
      await storage.deleteProject(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Owners endpoints
  app.get("/api/owners", async (req, res) => {
    try {
      const owners = await storage.getOwners();
      res.json(owners);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch owners" });
    }
  });

  app.post("/api/owners", async (req, res) => {
    try {
      const owner = insertOwnerSchema.parse(req.body);
      const created = await storage.createOwner(owner);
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
      
      const updateData = updateOwnerSchema.parse({ ...req.body, id });
      const updated = await storage.updateOwner(updateData);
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
      await storage.deleteOwner(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete owner" });
    }
  });

  // Link preview endpoint
  app.post("/api/link-preview", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url || typeof url !== "string") {
        res.status(400).json({ message: "URL is required" });
        return;
      }

      // Auto-detect URL type for tags + time estimate
      function detectUrlMeta(u: string): { tags: string[]; timeToConsume: string; urlType: string } {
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
      }

      const { tags, timeToConsume, urlType } = detectUrlMeta(url);

      // For video/audio, return early with just detection — no HTML fetch needed
      if (urlType === "video" || urlType === "audio") {
        // Still try to fetch for better title/image
      }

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

  // AI Command endpoint
  app.post("/api/ai-command", async (req, res) => {
    try {
      const { command } = req.body;
      if (!command || typeof command !== "string") {
        res.status(400).json({ message: "Command is required" });
        return;
      }
      const result = await executeAICommand(command);
      res.json(result);
    } catch (error: any) {
      console.error("AI command error:", error);
      res.status(500).json({ message: error.message || "Failed to execute AI command" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
