export type ChatActionState = {
  status: 'idle' | 'error';
  message: string;
};

export const initialChatActionState: ChatActionState = {
  status: 'idle',
  message: '',
};

export type ConversationSummary = {
  id: string;
  title: string;
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status: 'pending' | 'complete' | 'failed';
  createdAt: string;
};
