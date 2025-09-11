import { GoogleGenAI, Chat, Content } from "@google/genai";

// Fix: Per coding guidelines, initialize GoogleGenAI directly with process.env.API_KEY.
// The availability of the key is assumed to be handled externally.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

export const getChat = (history: Content[]) => {
  return ai.chats.create({
    model: 'gemini-2.5-flash',
    history,
    config: {
      systemInstruction: `You are 'Study Buddy AI', a helpful and encouraging academic assistant. 
    Your goal is to help students understand concepts, find learning resources, and solve problems. 
    - Be clear, concise, and patient in your explanations.
    - When asked for resources, suggest relevant articles, videos, or practice problems.
    - Maintain a positive and supportive tone.
    - Format your responses using markdown for readability.`,
    },
  });
};

export const streamChatResponse = async (
  chat: Chat,
  message: string,
  onChunk: (chunk: string) => void,
  onError: (error: string) => void,
  onComplete: () => void,
) => {
  // Fix: Removed redundant API key check as per guidelines assuming it's always configured.
  try {
    const responseStream = await chat.sendMessageStream({ message });
    for await (const chunk of responseStream) {
      onChunk(chunk.text);
    }
  } catch (error) {
    console.error("Error streaming chat response:", error);
    onError("Sorry, I couldn't process your request. Please try again.");
  } finally {
    onComplete();
  }
};
