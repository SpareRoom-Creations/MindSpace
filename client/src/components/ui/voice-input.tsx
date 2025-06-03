import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { cn } from "@/lib/utils";

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  placeholder?: string;
  className?: string;
  size?: "sm" | "default" | "lg";
  variant?: "default" | "outline" | "ghost";
  disabled?: boolean;
}

export function VoiceInput({
  onTranscript,
  placeholder = "Click to start voice input",
  className,
  size = "default",
  variant = "outline",
  disabled = false
}: VoiceInputProps) {
  const {
    text,
    isListening,
    hasRecognitionSupport,
    startListening,
    stopListening,
    resetTranscript
  } = useSpeechRecognition();

  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    if (text && hasStarted) {
      onTranscript(text);
      resetTranscript();
      setHasStarted(false);
    }
  }, [text, onTranscript, resetTranscript, hasStarted]);

  const handleToggleListening = () => {
    if (isListening) {
      stopListening();
      setHasStarted(false);
    } else {
      resetTranscript();
      setHasStarted(true);
      startListening({
        continuous: false,
        interimResults: true,
        language: 'en-US'
      });
    }
  };

  if (!hasRecognitionSupport) {
    return (
      <Button
        variant="outline"
        size={size}
        disabled
        className={cn("opacity-50 cursor-not-allowed", className)}
        title="Voice input not supported in this browser"
      >
        <MicOff className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleToggleListening}
      disabled={disabled}
      className={cn(
        "transition-all duration-200",
        isListening && "bg-red-500 hover:bg-red-600 text-white animate-pulse",
        className
      )}
      title={isListening ? "Click to stop recording" : placeholder}
    >
      {isListening ? (
        <>
          <Volume2 className="h-4 w-4 mr-2" />
          <span className="text-sm">Listening...</span>
        </>
      ) : (
        <>
          <Mic className="h-4 w-4" />
          {size !== "sm" && <span className="ml-2 text-sm">Voice</span>}
        </>
      )}
    </Button>
  );
}

interface VoiceTextAreaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  disabled?: boolean;
}

export function VoiceTextArea({
  value,
  onChange,
  placeholder = "Type or click the microphone to dictate...",
  rows = 3,
  className,
  disabled = false
}: VoiceTextAreaProps) {
  const handleVoiceInput = (transcript: string) => {
    const newValue = value ? `${value} ${transcript}` : transcript;
    onChange(newValue);
  };

  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        className={cn(
          "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          "pr-12", // Add padding for the voice button
          className
        )}
      />
      <div className="absolute right-2 top-2">
        <VoiceInput
          onTranscript={handleVoiceInput}
          size="sm"
          variant="ghost"
          disabled={disabled}
          placeholder="Click to dictate text"
        />
      </div>
    </div>
  );
}

interface VoiceInputFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  type?: string;
}

export function VoiceInputField({
  value,
  onChange,
  placeholder = "Type or use voice input...",
  className,
  disabled = false,
  type = "text"
}: VoiceInputFieldProps) {
  const handleVoiceInput = (transcript: string) => {
    onChange(transcript.trim());
  };

  return (
    <div className="relative">
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          "pr-12", // Add padding for the voice button
          className
        )}
      />
      <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
        <VoiceInput
          onTranscript={handleVoiceInput}
          size="sm"
          variant="ghost"
          disabled={disabled}
          placeholder="Click to dictate"
        />
      </div>
    </div>
  );
}