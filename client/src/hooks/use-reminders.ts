import { useEffect, useMemo, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { useKanbanData, useUpdateCard } from "@/hooks/use-kanban";
import type { Card } from "@shared/schema";

export interface ReminderItem {
  card: Card;
  at: Date;
  overdue: boolean;
}

/**
 * Watches cards for due reminders. When a reminder time passes:
 * - shows an in-app toast
 * - fires a browser notification (if permission granted)
 * - marks the card so it only notifies once
 * Also exposes the upcoming/missed reminder list for the bell.
 */
export function useReminders(onOpenCard?: (card: Card) => void) {
  const { data } = useKanbanData();
  const updateCard = useUpdateCard();
  const { toast } = useToast();
  const firing = useRef<Set<number>>(new Set());

  const cards = data?.cards || [];

  const reminders: ReminderItem[] = useMemo(() => {
    const now = new Date();
    return cards
      .filter(c => c.reminderAt && !c.archivedAt)
      .map(c => ({ card: c, at: new Date(c.reminderAt!), overdue: new Date(c.reminderAt!) < now }))
      .filter(r => !isNaN(r.at.getTime()))
      .sort((a, b) => a.at.getTime() - b.at.getTime());
  }, [cards]);

  const pending = reminders.filter(r => !r.card.reminderNotifiedAt);

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      for (const r of pending) {
        if (r.at.getTime() > now) continue;
        if (firing.current.has(r.card.id)) continue;
        firing.current.add(r.card.id);

        toast({
          title: "⏰ Reminder",
          description: r.card.title,
          duration: 10000,
        });
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification("MindSpace reminder", { body: r.card.title, tag: `card-${r.card.id}` });
          } catch { /* some browsers restrict constructor */ }
        }
        updateCard.mutate({ id: r.card.id, reminderNotifiedAt: new Date().toISOString() } as any);
      }
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending.map(p => p.card.id).join(",")]);

  const requestPermission = async () => {
    if (typeof Notification === "undefined") return "unsupported";
    if (Notification.permission === "default") {
      return await Notification.requestPermission();
    }
    return Notification.permission;
  };

  return { reminders, requestPermission };
}
