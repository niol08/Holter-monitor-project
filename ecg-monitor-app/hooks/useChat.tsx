import { useCallback, useState, useRef } from 'react';
import { callGemini } from '@/services/gemini';

type Msg = { id: string; role: 'user' | 'assistant'; text: string };

export function useChat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const idCounter = useRef(0);
  const sendingRef = useRef(false);
  const [renderKey, setRenderKey] = useState(0);

  const sendMessage = useCallback(
    async (text: string) => {
      if (sendingRef.current) return;
      sendingRef.current = true;

      idCounter.current += 1;
      const id = `${Date.now()}-${idCounter.current}-${Math.floor(
        Math.random() * 1000
      )}`;
      const userMsg: Msg = { id: id + '-u', role: 'user', text };

      setMessages((s) => [userMsg, ...s]);

      setIsLoading(true);
      try {
        const history = messages
          .slice()
          .reverse()
          .map((m) => ({ role: m.role, text: m.text }));

        const reply = await callGemini(text, history);

        const assistantMsg: Msg = {
          id: id + '-a',
          role: 'assistant',
          text: reply || 'No reply',
        };

        setMessages((prev) => [assistantMsg, ...prev]);
        setRenderKey((k) => k + 1);
      } catch (err) {
        const errorMsg: Msg = {
          id: id + '-a',
          role: 'assistant',
          text: 'Error: failed to get response',
        };
        setMessages((prev) => [errorMsg, ...prev]);
        console.error('chat send error', err);
      } finally {
        setIsLoading(false);
        sendingRef.current = false;
      }
    },
    [messages]
  );

  return { messages, sendMessage, isLoading, renderKey };
}
