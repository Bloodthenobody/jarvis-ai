import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { speakText } from "@/lib/server-fns";

// Browser speech-to-text (input) + Fish Audio TTS (output) for the JARVIS voice chat.
// SpeechRecognition captures the user's voice; the spoken reply comes from the
// speakText server function which calls Fish Audio with the configured voice model.
export function useVoiceChat({ onTranscript } = {}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceMode, setVoiceMode] = useState(true);

  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const transcriptRef = useRef(onTranscript);

  const speakFn = useServerFn(speakText);

  useEffect(() => {
    transcriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    const SR =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    setSupported(!!SR);
  }, []);

  const startListening = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript || "";
      if (text) transcriptRef.current?.(text);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }, []);

  const speak = useCallback(
    async (text, mode) => {
      if (!text || !voiceMode) return;
      setSpeaking(true);
      try {
        try {
          audioRef.current?.pause();
        } catch {
          /* ignore */
        }
        const { audio } = await speakFn({ data: { text, mode: mode || "jarvis" } });
        if (!audio) {
          setSpeaking(false);
          return;
        }
        const el = new Audio(audio);
        audioRef.current = el;
        el.onended = () => setSpeaking(false);
        el.onerror = () => setSpeaking(false);
        await el.play().catch(() => setSpeaking(false));
      } catch (err) {
        setSpeaking(false);
        throw err;
      }
    },
    [speakFn, voiceMode],
  );

  const stopSpeaking = useCallback(() => {
    try {
      audioRef.current?.pause();
      audioRef.current = null;
    } catch {
      /* ignore */
    }
    setSpeaking(false);
  }, []);

  return {
    supported,
    listening,
    startListening,
    stopListening,
    speaking,
    speak,
    stopSpeaking,
    voiceMode,
    setVoiceMode,
  };
}
