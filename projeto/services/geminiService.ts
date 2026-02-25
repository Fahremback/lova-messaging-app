import { GoogleGenAI } from "@google/genai";
import { Message } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateReply = async (
  contactName: string,
  persona: string,
  history: Message[]
): Promise<string> => {
  try {
    const model = 'gemini-3-flash-preview';
    
    // Format history for the model
    // We only take the last 10 messages to keep context relevant and fast
    const recentHistory = history.slice(-10);
    
    let promptContext = `System Instruction: ${persona}\n\n`;
    promptContext += `Context: You are replying on US (a messaging app). Keep your answer brief, casual, and in character. Do not sign your messages.\n\n`;
    promptContext += `Chat History:\n`;
    
    recentHistory.forEach(msg => {
      const sender = msg.senderId === 'me' ? 'Me (The User)' : contactName;
      promptContext += `${sender}: ${msg.text}\n`;
    });
    
    promptContext += `${contactName}:`; // Prompt for the next line

    const response = await ai.models.generateContent({
      model,
      contents: promptContext,
      config: {
        maxOutputTokens: 150, // Keep replies short like chat
        temperature: 0.8, // Slightly creative for persona
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Error generating reply:", error);
    return "...";
  }
};