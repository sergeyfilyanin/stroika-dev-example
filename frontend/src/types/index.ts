export interface Project {
  id: string;
  name: string;
  description: string;
  location?: string;
  budget?: number;
  status?: 'planning' | 'in-progress' | 'completed' | 'on-hold';
  createdAt: Date;
  updatedAt: Date;
  tasks: Task[];
  chatHistory: ChatMessage[];
  images: ProjectImage[];
  documents: ProjectDocument[];
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'completed';
  priority?: 'low' | 'medium' | 'high';
  images: string[];
  audioUrl?: string;
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  images?: string[];
  audioUrl?: string;
}

export interface ProjectImage {
  id: string;
  url: string;
  filename: string;
  uploadedAt: Date;
  description?: string;
}

export interface ProjectDocument {
  id: string;
  title: string;
  content: string;
  type: 'invoice' | 'report' | 'plan' | 'estimate' | 'contract' | 'other';
  filename: string;
  createdAt: Date;
  description?: string;
  generatedFrom?: string; // ID сообщения в чате, откуда был сгенерирован документ
}

export interface AIResponse {
  message: string;
  suggestions?: string[];
  projectUpdates?: Partial<Project>;
} 