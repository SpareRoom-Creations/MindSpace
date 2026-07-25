import { useState, useEffect } from "react";
import * as chrono from "chrono-node";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { CalendarCheck } from "lucide-react";
import { parseLocalDate } from "@shared/dates";

interface NLDateInputProps {
  value: string; // ISO date "yyyy-MM-dd" or ISO datetime
  onChange: (iso: string) => void;
  withTime?: boolean; // parse & store time too (ISO datetime)
  placeholder?: string;
  id?: string;
}

function toDisplay(value: string, withTime: boolean): string {
  if (!value) return "";
  const d = parseLocalDate(value);
  if (isNaN(d.getTime())) return value;
  return withTime ? format(d, "MMM d, yyyy h:mm a") : format(d, "MMM d, yyyy");
}

/**
 * Date input that accepts natural language: "tomorrow", "next friday",
 * "in 2 weeks", "aug 12", "dec 25 9am"... Shows the parsed date for
 * confirmation and stores an ISO string.
 */
export function NLDateInput({ value, onChange, withTime = false, placeholder, id }: NLDateInputProps) {
  const [text, setText] = useState(() => toDisplay(value, withTime));
  const [parsed, setParsed] = useState<Date | null>(null);

  // Sync when the outer value changes (e.g. modal re-opened)
  useEffect(() => {
    setText(toDisplay(value, withTime));
    setParsed(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value === "" ? "" : value]);

  const handleChange = (t: string) => {
    setText(t);
    if (!t.trim()) {
      setParsed(null);
      onChange("");
      return;
    }
    const result = withTime
      ? chrono.parseDate(t, new Date(), { forwardDate: true })
      : chrono.parseDate(t, new Date(), { forwardDate: true });
    if (result) {
      setParsed(result);
      onChange(withTime ? result.toISOString() : format(result, "yyyy-MM-dd"));
    } else {
      setParsed(null);
    }
  };

  const invalid = text.trim() !== "" && !parsed && toDisplay(value, withTime) !== text;

  return (
    <div>
      <Input
        id={id}
        value={text}
        onChange={e => handleChange(e.target.value)}
        placeholder={placeholder || (withTime ? 'e.g. "tomorrow 9am", "dec 25"' : 'e.g. "tomorrow", "next friday"')}
        className={invalid ? "border-red-300" : ""}
      />
      {parsed && (
        <p className="flex items-center gap-1 text-xs text-green-600 mt-1">
          <CalendarCheck className="h-3 w-3" />
          {withTime ? format(parsed, "EEE, MMM d, yyyy 'at' h:mm a") : format(parsed, "EEEE, MMM d, yyyy")}
        </p>
      )}
      {invalid && <p className="text-xs text-red-500 mt-1">Couldn't understand that date yet…</p>}
    </div>
  );
}
