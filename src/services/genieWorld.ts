import { GoogleGenAI } from '@google/genai';

export interface GenieSessionController {
  steerWorld: (text: string) => Promise<void>;
  sendKey: (
    action: 'key_down' | 'key_up',
    input:
      | 'key_w'
      | 'key_a'
      | 'key_s'
      | 'key_d'
      | 'arrow_up'
      | 'arrow_down'
      | 'arrow_left'
      | 'arrow_right',
  ) => Promise<void>;
  stop: () => Promise<void>;
}

export async function startGenieArenaWorld(
  videoEl: HTMLVideoElement,
  worldPrompt: string,
  onError: (message: string) => void,
  onEnded: () => void,
): Promise<GenieSessionController> {
  const tokenRes = await fetch('/api/genie/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  const data = (await tokenRes.json().catch(() => ({}))) as {
    interactionId?: string;
    authToken?: string;
    error?: string;
  };

  if (!tokenRes.ok || !data.interactionId || !data.authToken) {
    throw new Error(data.error || 'Genie 4 session could not be initialized.');
  }

  const clientAi = new GoogleGenAI({
    apiKey: data.authToken,
    apiVersion: 'v1beta',
  });

  const session = await clientAi.interactions.connect(data.interactionId, {
    transport: 'webrtc',
  });
  session.transport.setVideoElement(videoEl);

  const ended = (async () => {
    try {
      for await (const event of session.receive()) {
        if (event.event_type === 'error') {
          onError(event.error?.message ?? 'Genie 4 session error.');
        } else if (event.event_type === 'interaction.completed') {
          onEnded();
        }
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    }
  })();

  await session.send({
    event_type: 'world_setup',
    world_prompt: { text: worldPrompt },
  });

  const sendKey: GenieSessionController['sendKey'] = (action, input) =>
    session.send({ event_type: 'user_action', action, input });

  let cooldownUntil = 0;
  const steerWorld = async (text: string) => {
    if (Date.now() < cooldownUntil) return;
    cooldownUntil = Date.now() + 2000;
    for (let i = 0; i < 10; i++) {
      await session.send(text);
      await new Promise((r) => setTimeout(r, 150));
    }
  };

  const stop = async () => {
    try {
      await session.complete();
      await ended;
    } catch {
      session.detach();
    }
  };

  return { steerWorld, sendKey, stop };
}
