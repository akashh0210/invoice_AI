"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Browser-native speech-to-text via the Web Speech API. Feature-detected:
   `supported` is false where SpeechRecognition is absent (most non-Chrome),
   so callers can hide the mic and never block the text path. No keys, no
   billing — transcription happens in the browser. Final transcript is handed
   back via the start() callback; interim text is exposed for a live preview. */

// SpeechRecognition isn't reliably in lib.dom; keep the surface minimal + untyped.
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

function getCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSpeechInput({ lang = "en-IN" }: { lang?: string } = {}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const recogRef = useRef<Recognition | null>(null);

  useEffect(() => {
    setSupported(getCtor() !== null);
    return () => {
      try {
        recogRef.current?.stop();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const start = useCallback(
    (onFinal: (text: string) => void) => {
      const Ctor = getCtor();
      if (!Ctor) return;
      const r = new Ctor();
      r.lang = lang;
      r.interimResults = true;
      r.continuous = true;
      r.onresult = (e) => {
        let intr = "";
        let fin = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) fin += res[0].transcript;
          else intr += res[0].transcript;
        }
        if (fin) onFinal(fin);
        setInterim(intr);
      };
      r.onend = () => {
        setListening(false);
        setInterim("");
      };
      r.onerror = () => {
        setListening(false);
        setInterim("");
      };
      recogRef.current = r;
      try {
        r.start();
        setListening(true);
      } catch {
        /* already started */
      }
    },
    [lang],
  );

  const stop = useCallback(() => {
    try {
      recogRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
    setInterim("");
  }, []);

  return { supported, listening, interim, start, stop };
}
