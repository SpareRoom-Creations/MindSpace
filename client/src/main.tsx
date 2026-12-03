import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Browser storage can be blocked (private windows, some app views).
// Fall back to memory so remembered preferences never crash the page.
try {
  window.localStorage.getItem("probe");
} catch {
  const mem = new Map<string, string>();
  const shim = {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    get length() { return mem.size; },
  };
  try { Object.defineProperty(window, "localStorage", { value: shim, configurable: true }); } catch { /* ignore */ }
}

createRoot(document.getElementById("root")!).render(<App />);
