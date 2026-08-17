import { useState, useRef, useEffect } from "react";
import { Sparkles, Send, X, Mic, MicOff, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useBoardId } from "@/lib/board-context";

interface ActionResult {
  action: string;
  detail: string;
  success: boolean;
}

interface AIResponse {
  message: string;
  actions: ActionResult[];
}

export function AICommandBar() {
  const [isOpen, setIsOpen] = useState(false);
  const [command, setCommand] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<AIResponse | null>(null);
  const [isListening, setIsListening] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const { toast } = useToast();
  const boardId = useBoardId();

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen(prev => !prev);
        setResult(null);
      }
      if (e.key === "Escape" && isOpen) {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleClose = () => {
    setIsOpen(false);
    setCommand("");
    setResult(null);
    stopListening();
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({ title: "Not supported", description: "Speech recognition is not available in this browser", variant: "destructive" });
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setCommand(transcript);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!command.trim() || isProcessing) return;

    stopListening();
    setIsProcessing(true);
    setResult(null);

    try {
      const res = await apiRequest("POST", "/api/ai-command", { command: command.trim(), boardId });
      const data: AIResponse = await res.json();
      setResult(data);

      queryClient.invalidateQueries({ queryKey: ["/api/kanban"] });

      const successCount = data.actions.filter(a => a.success).length;
      const failCount = data.actions.filter(a => !a.success).length;

      if (failCount === 0 && successCount > 0) {
        toast({ title: "Done", description: data.message });
      } else if (failCount > 0) {
        toast({ title: "Partially completed", description: `${successCount} succeeded, ${failCount} failed`, variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: "Failed to process command", variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) {
    return (
      <Button
        onClick={() => { setIsOpen(true); setResult(null); }}
        size="sm"
        className="flex items-center space-x-1.5 flex-shrink-0 h-8 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white border-0"
      >
        <Sparkles className="h-4 w-4" />
        <span className="hidden md:inline">AI</span>
      </Button>
    );
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-50" onClick={handleClose} />
      <div className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-xl z-50 px-4">
        <div className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden">
          <div className="flex items-center px-4 py-3 border-b border-gray-100">
            <Sparkles className="h-5 w-5 text-violet-600 mr-3 flex-shrink-0" />
            <form onSubmit={handleSubmit} className="flex-1 flex items-center space-x-2">
              <Input
                ref={inputRef}
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder='Try: "Create a column called Backlog and move all high priority cards there"'
                className="border-0 shadow-none focus-visible:ring-0 text-base"
                disabled={isProcessing}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={isListening ? stopListening : startListening}
                disabled={isProcessing}
                className={isListening ? "text-red-500" : "text-gray-400"}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isProcessing || !command.trim()}
                className="bg-violet-600 hover:bg-violet-700"
              >
                {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClose}
              >
                <X className="h-4 w-4" />
              </Button>
            </form>
          </div>

          {isProcessing && (
            <div className="px-4 py-4 flex items-center space-x-3 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
              <span>Thinking and executing your command...</span>
            </div>
          )}

          {result && (
            <div className="px-4 py-3 space-y-2 max-h-64 overflow-y-auto">
              <p className="text-sm font-medium text-gray-800">{result.message}</p>
              {result.actions.length > 0 && (
                <div className="space-y-1">
                  {result.actions.map((action, i) => (
                    <div key={i} className="flex items-start space-x-2 text-sm">
                      {action.success ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                      )}
                      <span className={action.success ? "text-gray-600" : "text-red-600"}>
                        {action.detail}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!isProcessing && !result && (
            <div className="px-4 py-3 text-xs text-gray-400 space-y-1">
              <p>Examples:</p>
              <p className="cursor-pointer hover:text-gray-600" onClick={() => setCommand("Create a column called Backlog")}>
                "Create a column called Backlog"
              </p>
              <p className="cursor-pointer hover:text-gray-600" onClick={() => setCommand("Move all cards from the Marketing Campaign project to Done")}>
                "Move all Marketing Campaign cards to Done"
              </p>
              <p className="cursor-pointer hover:text-gray-600" onClick={() => setCommand("Archive all cards in the Done column")}>
                "Archive all cards in the Done column"
              </p>
              <p className="mt-1 text-gray-300">Press Ctrl+K to toggle · Esc to close</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
