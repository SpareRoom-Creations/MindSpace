import { Bell, BellRing } from "lucide-react";
import { format, isToday, isTomorrow } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useReminders } from "@/hooks/use-reminders";
import type { Card } from "@shared/schema";

function whenLabel(d: Date): string {
  if (isToday(d)) return `Today ${format(d, "h:mm a")}`;
  if (isTomorrow(d)) return `Tomorrow ${format(d, "h:mm a")}`;
  return format(d, "EEE, MMM d · h:mm a");
}

export function ReminderBell({ onOpenCard }: { onOpenCard?: (card: Card) => void }) {
  const { reminders, requestPermission } = useReminders();

  const now = new Date();
  const missed = reminders.filter(r => r.overdue && r.card.reminderNotifiedAt);
  const upcoming = reminders.filter(r => !r.overdue);
  const hasDue = reminders.some(r => r.overdue);
  const needsPermission = typeof Notification !== "undefined" && Notification.permission === "default";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="relative flex-shrink-0" title="Reminders">
          {hasDue ? <BellRing className="h-4 w-4 text-amber-500" /> : <Bell className="h-4 w-4" />}
          {(upcoming.length > 0 || missed.length > 0) && (
            <span className={`absolute -top-1 -right-1 min-w-4 h-4 px-0.5 rounded-full text-[10px] font-bold text-white flex items-center justify-center ${hasDue ? "bg-amber-500" : "bg-gray-400"}`}>
              {upcoming.length + missed.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-4 py-3 border-b">
          <p className="text-sm font-semibold text-gray-800">Reminders</p>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {missed.length === 0 && upcoming.length === 0 && (
            <p className="text-sm text-gray-400 px-4 py-6 text-center">No reminders set. Add one when editing a card.</p>
          )}
          {missed.length > 0 && (
            <div className="px-4 pt-3">
              <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">Missed</p>
              {missed.map(r => (
                <button key={r.card.id} onClick={() => onOpenCard?.(r.card)}
                  className="w-full text-left py-2 border-b last:border-b-0 hover:bg-gray-50 rounded px-1">
                  <p className="text-sm font-medium text-gray-800 line-clamp-1">{r.card.title}</p>
                  <p className="text-xs text-amber-600">{whenLabel(r.at)}</p>
                </button>
              ))}
            </div>
          )}
          {upcoming.length > 0 && (
            <div className="px-4 py-3">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Upcoming</p>
              {upcoming.map(r => (
                <button key={r.card.id} onClick={() => onOpenCard?.(r.card)}
                  className="w-full text-left py-2 border-b last:border-b-0 hover:bg-gray-50 rounded px-1">
                  <p className="text-sm font-medium text-gray-800 line-clamp-1">{r.card.title}</p>
                  <p className="text-xs text-gray-500">{whenLabel(r.at)}</p>
                </button>
              ))}
            </div>
          )}
        </div>
        {needsPermission && (
          <div className="px-4 py-3 border-t bg-violet-50">
            <p className="text-xs text-violet-700 mb-2">Enable browser notifications so reminders reach you even when this tab is in the background.</p>
            <Button size="sm" variant="outline" className="w-full border-violet-300 text-violet-700" onClick={() => requestPermission()}>
              Enable notifications
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
