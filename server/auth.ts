import type { Request, Response, NextFunction } from "express";
import { getAuth, clerkClient } from "@clerk/express";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      userEmail?: string;
    }
  }
}

// Small in-memory cache of Clerk userId -> primary email
const emailCache = new Map<string, { email: string; at: number }>();
const EMAIL_TTL_MS = 5 * 60 * 1000;

export async function getUserEmail(userId: string): Promise<string> {
  const hit = emailCache.get(userId);
  if (hit && Date.now() - hit.at < EMAIL_TTL_MS) return hit.email;
  try {
    const user = await clerkClient.users.getUser(userId);
    const primary =
      user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId) ??
      user.emailAddresses[0];
    const email = (primary?.emailAddress ?? "").toLowerCase();
    emailCache.set(userId, { email, at: Date.now() });
    return email;
  } catch {
    return hit?.email ?? "";
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  req.userId = userId;
  req.userEmail = await getUserEmail(userId);
  next();
}
