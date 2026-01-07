import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { Project, Task, ChatMessage, ProjectImage, ProjectDocument } from '../types';
import { logger } from './loggerService';

// Базовый URL API из переменных окружения или localhost
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';

interface LoginResponse {
  message: string;
  token: string;
  user: {
    id: number;
    username: string;
  };
}

// interface ApiError {
//   error: string;
//   message?: string;
// }

class ApiService {
  private client: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Загружаем токен из localStorage при инициализации
    this.loadTokenFromStorage();

    // Интерцептор для добавления токена к запросам
    this.client.interceptors.request.use(
      (config) => {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        logger.info(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        logger.error('API Request Error:', error);
        return Promise.reject(error);
      }
    );

    // Интерцептор для обработки ответов
    this.client.interceptors.response.use(
      (response) => {
        logger.success(`API Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        if (error.response?.status === 401) {
          logger.warning('Unauthorized - clearing token');
          this.clearToken();
          // Можно добавить редирект на страницу входа
        }
        logger.error(`API Error: ${error.response?.status} ${error.config?.url}`, error.response?.data);
        return Promise.reject(error);
      }
    );
  }

  // === АУТЕНТИФИКАЦИЯ ===

  private loadTokenFromStorage(): void {
    this.token = localStorage.getItem('auth_token');
  }

  private saveTokenToStorage(token: string): void {
    this.token = token;
    localStorage.setItem('auth_token', token);
  }

  // Публичный метод для очистки токена
  public clearToken(): void {
    this.token = null;
    localStorage.removeItem('auth_token');
  }

  async login(username: string, password: string): Promise<LoginResponse> {
    try {
      logger.info(`Attempting login with baseURL: ${API_BASE_URL}`);
      logger.info(`Full login URL will be: ${API_BASE_URL}/auth/login`);
      
      const response: AxiosResponse<LoginResponse> = await this.client.post('/auth/login', {
        username,
        password,
      });

      const { token } = response.data;
      this.saveTokenToStorage(token);
      logger.success('Успешная авторизация через API');

      return response.data;
    } catch (error: any) {
      let errorMsg = 'Ошибка входа';
      
      if (error.response) {
        // Ошибка от сервера
        const status = error.response.status;
        const serverError = error.response.data?.error;
        
        switch (status) {
          case 400:
            errorMsg = 'Неверные данные. Проверьте логин и пароль';
            break;
          case 401:
            errorMsg = serverError || 'Неверные учетные данные';
            break;
          case 403:
            errorMsg = 'Доступ запрещен';
            break;
          case 404:
            errorMsg = 'Сервер недоступен';
            break;
          case 429:
            errorMsg = 'Слишком много попыток входа. Попробуйте позже';
            break;
          case 500:
            errorMsg = 'Ошибка сервера. Попробуйте позже';
            break;
          default:
            errorMsg = serverError || `Ошибка сервера (${status})`;
        }
      } else if (error.request) {
        // Ошибка сети
        errorMsg = 'Нет связи с сервером. Проверьте подключение к интернету';
      } else {
        // Другие ошибки
        errorMsg = error.message || 'Неизвестная ошибка';
      }
      
      logger.error('Ошибка авторизации:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async register(username: string, password: string): Promise<LoginResponse> {
    try {
      const response: AxiosResponse<LoginResponse> = await this.client.post('/auth/register', {
        username,
        password,
      });

      const { token } = response.data;
      this.saveTokenToStorage(token);
      logger.success('Успешная регистрация через API');

      return response.data;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка регистрации';
      logger.error('Ошибка регистрации:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async logout(): Promise<void> {
    try {
      await this.client.post('/auth/logout');
      this.clearToken();
      logger.success('Успешный выход');
    } catch (error) {
      // Очищаем токен даже если запрос завершился ошибкой
      this.clearToken();
      logger.warning('Выход с ошибкой API, токен очищен');
    }
  }

  async getCurrentUser(): Promise<{ id: number; username: string }> {
    try {
      const response = await this.client.get('/auth/me');
      return response.data.user;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка получения данных пользователя';
      throw new Error(errorMsg);
    }
  }

  isAuthenticated(): boolean {
    return !!this.token;
  }

  // === ПРОЕКТЫ ===

  async getAllProjects(): Promise<Project[]> {
    try {
      const response: AxiosResponse<any> = await this.client.get('/projects');
      const projects = response.data.projects || [];
      logger.success(`Загружено ${projects.length} проектов через API`);
      
      // Преобразуем даты из строк в Date объекты
      return projects.map((project: any) => ({
        ...project,
        createdAt: new Date(project.createdAt),
        updatedAt: new Date(project.updatedAt),
        tasks: (project.tasks || []).map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          updatedAt: new Date(task.updatedAt),
          completedAt: task.completedAt ? new Date(task.completedAt) : null,
        })),
        chatHistory: (project.chatHistory || []).map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
        })),
        images: project.images || [],
        documents: project.documents || [],
      }));
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки проектов';
      logger.error('Ошибка загрузки проектов:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async getProject(id: string): Promise<Project> {
    try {
      const response: AxiosResponse<any> = await this.client.get(`/projects/${id}`);
      
      // Загружаем историю чата отдельно
      let chatHistory: ChatMessage[] = [];
      try {
        chatHistory = await this.getChatHistory(id);
      } catch (chatError) {
        logger.warning('Не удалось загрузить историю чата для проекта:', chatError);
        // Не бросаем ошибку, просто оставляем пустую историю
      }
      
      return {
        ...response.data,
        createdAt: new Date(response.data.createdAt),
        updatedAt: new Date(response.data.updatedAt),
        tasks: (response.data.tasks || []).map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          updatedAt: new Date(task.updatedAt),
          completedAt: task.completedAt ? new Date(task.completedAt) : null,
        })),
        chatHistory,
        images: response.data.images || [],
        documents: response.data.documents || [],
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки проекта';
      logger.error(`Ошибка загрузки проекта ${id}:`, errorMsg);
      throw new Error(errorMsg);
    }
  }

  async createProject(project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> {
    try {
      // Подготавливаем данные, исключая undefined поля
      const projectData: any = {
        name: project.name,
        description: project.description,
      };
      
      // Добавляем необязательные поля только если они определены
      if (project.location !== undefined) {
        projectData.location = project.location;
      }
      if (project.budget !== undefined) {
        projectData.budget = project.budget;
      }
      if (project.status !== undefined) {
        projectData.status = project.status;
      }
      
      const response: AxiosResponse<Project> = await this.client.post('/projects', projectData);

      logger.success(`Проект создан: ${response.data.name}`);
      
      return {
        ...response.data,
        createdAt: new Date(response.data.createdAt),
        updatedAt: new Date(response.data.updatedAt),
        tasks: response.data.tasks || [],
        chatHistory: response.data.chatHistory || [],
        images: response.data.images || [],
        documents: response.data.documents || [],
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка создания проекта';
      logger.error('Ошибка создания проекта:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project> {
    try {
      // Подготавливаем данные для обновления, исключая undefined поля
      const updateData: any = {};
      
      // Добавляем только те поля, которые действительно нужно обновить
      if (updates.name !== undefined) {
        updateData.name = updates.name;
      }
      if (updates.description !== undefined) {
        updateData.description = updates.description;
      }
      if (updates.location !== undefined) {
        updateData.location = updates.location;
      }
      if (updates.budget !== undefined) {
        updateData.budget = updates.budget;
      }
      if (updates.status !== undefined) {
        updateData.status = updates.status;
      }
      
      const response: AxiosResponse<Project> = await this.client.put(`/projects/${id}`, updateData);

      logger.success(`Проект обновлен: ${id}`);
      
      return {
        ...response.data,
        createdAt: new Date(response.data.createdAt),
        updatedAt: new Date(response.data.updatedAt),
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка обновления проекта';
      logger.error(`Ошибка обновления проекта ${id}:`, errorMsg);
      throw new Error(errorMsg);
    }
  }

  async deleteProject(id: string): Promise<boolean> {
    try {
      await this.client.delete(`/projects/${id}`);
      logger.success(`Проект удален: ${id}`);
      return true;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка удаления проекта';
      logger.error(`Ошибка удаления проекта ${id}:`, errorMsg);
      throw new Error(errorMsg);
    }
  }

  // === СООБЩЕНИЯ ЧАТА ===

  async addChatMessage(projectId: string, message: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<{message: ChatMessage, sessionId: string}> {
    try {
      const response: AxiosResponse<any> = await this.client.post(`/ai/chat/${projectId}`, {
        content: message.content,
        images: message.images || [],
      });

      logger.info('Chat API Response:', response.data);
      
      if (!response.data || !response.data.userMessage) {
        logger.error('Invalid response structure:', response.data);
        throw new Error('Неверная структура ответа от API');
      }

      const userMessage = response.data.userMessage;
      return {
        message: {
          id: userMessage.id,
          role: userMessage.role,
          content: userMessage.content,
          images: typeof userMessage.images === 'string' ? JSON.parse(userMessage.images) : (userMessage.images || []),
          timestamp: new Date(userMessage.timestamp),
        },
        sessionId: response.data.sessionId
      };
    } catch (error: any) {
      logger.error('Chat API Error Details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        stack: error.stack
      });
      
      const errorMsg = error.response?.data?.error || error.message || 'Ошибка добавления сообщения';
      logger.error('Ошибка добавления сообщения:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async getChatHistory(projectId: string): Promise<ChatMessage[]> {
    try {
      const response: AxiosResponse<any> = await this.client.get(`/ai/chat/${projectId}/history`);
      const messages = response.data.messages || [];
      return messages.map((msg: any) => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        images: typeof msg.images === 'string' ? JSON.parse(msg.images) : (msg.images || []),
        timestamp: new Date(msg.timestamp),
      }));
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки истории чата';
      logger.error('Ошибка загрузки истории чата:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async updateChatMessageImages(messageId: string, images: string[]): Promise<void> {
    try {
      await this.client.put(`/ai/chat/message/${messageId}/images`, {
        images
      });
      logger.info(`Обновлены изображения для сообщения ${messageId}:`, images);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка обновления изображений сообщения';
      logger.error('Ошибка обновления изображений сообщения:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async addAiResponse(projectId: string, content: string, sessionId: string): Promise<ChatMessage> {
    try {
      logger.info('Отправляем AI ответ на сохранение:', {
        projectId,
        sessionId,
        contentLength: content.length
      });
      
      const response: AxiosResponse<any> = await this.client.post(`/ai/chat/${projectId}/response`, {
        content,
        sessionId
      });

      logger.success('AI Response API Response:', response.data);
      
      if (!response.data || !response.data.aiMessage) {
        logger.error('Invalid AI response structure:', response.data);
        throw new Error('Неверная структура ответа от API');
      }

      const aiMessage = response.data.aiMessage;
      return {
        id: aiMessage.id,
        role: aiMessage.role,
        content: aiMessage.content,
        timestamp: new Date(aiMessage.timestamp),
      };
    } catch (error: any) {
      logger.error('AI Response API Error Details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        stack: error.stack
      });
      
      const errorMsg = error.response?.data?.error || error.message || 'Ошибка сохранения ответа AI';
      logger.error('Ошибка сохранения ответа AI:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async clearChatHistory(projectId: string): Promise<void> {
    try {
      // Сначала получаем сессию для проекта, затем очищаем её
      await this.client.delete(`/ai/chat/${projectId}/history`);
      logger.success('История чата очищена');
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка очистки истории чата';
      logger.error('Ошибка очистки истории чата:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  // === ЗАДАЧИ ===

  async addTask(projectId: string, task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> {
    try {
      const response: AxiosResponse<Task> = await this.client.post(`/tasks/project/${projectId}`, {
        title: task.title,
        description: task.description,
        priority: task.priority,
      });

      return {
        ...response.data,
        createdAt: new Date(response.data.createdAt),
        updatedAt: new Date(response.data.updatedAt),
        completedAt: response.data.completedAt ? new Date(response.data.completedAt) : null,
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка добавления задачи';
      logger.error('Ошибка добавления задачи:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async updateTask(projectId: string, taskId: string, updates: Partial<Task>): Promise<Task> {
    try {
      const response: AxiosResponse<Task> = await this.client.put(`/tasks/${taskId}`, {
        title: updates.title,
        description: updates.description,
        status: updates.status,
        priority: updates.priority,
      });

      return {
        ...response.data,
        createdAt: new Date(response.data.createdAt),
        updatedAt: new Date(response.data.updatedAt),
        completedAt: response.data.completedAt ? new Date(response.data.completedAt) : null,
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка обновления задачи';
      logger.error('Ошибка обновления задачи:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async deleteTask(projectId: string, taskId: string): Promise<void> {
    try {
      await this.client.delete(`/tasks/${taskId}`);
      logger.success(`Задача ${taskId} удалена через API`);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка удаления задачи';
      logger.error('Ошибка удаления задачи:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  // === ИЗОБРАЖЕНИЯ ===

  async uploadImage(projectId: string, imageData: string, filename: string, description?: string): Promise<ProjectImage> {
    try {
      const response = await this.client.post(`/uploads/images/${projectId}/base64`, {
        imageData,
        filename,
        description,
      });

      return {
        ...response.data.image,
        uploadedAt: new Date(response.data.image.uploaded_at),
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки изображения';
      logger.error('Ошибка загрузки изображения:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async deleteImage(projectId: string, imageId: string): Promise<boolean> {
    try {
      await this.client.delete(`/uploads/images/${projectId}/${imageId}`);
      logger.success(`Изображение удалено: ${imageId}`);
      return true;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка удаления изображения';
      logger.error('Ошибка удаления изображения:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async getProjectImages(projectId: string): Promise<ProjectImage[]> {
    try {
      const response: AxiosResponse<ProjectImage[]> = await this.client.get(`/uploads/images/${projectId}/list`);
      return response.data;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки изображений';
      logger.error('Ошибка загрузки изображений:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async uploadImages(projectId: string, files: File[]): Promise<ProjectImage[]> {
    try {
      const formData = new FormData();
      files.forEach((file, index) => {
        formData.append('images', file);
      });

      const response: AxiosResponse<ProjectImage[]> = await this.client.post(`/uploads/images/${projectId}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      return response.data;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки изображений';
      logger.error('Ошибка загрузки изображений:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  // === ДОКУМЕНТЫ ===

  async addDocument(projectId: string, document: Omit<ProjectDocument, 'id'>): Promise<ProjectDocument> {
    try {
      const response: AxiosResponse<ProjectDocument> = await this.client.post(`/documents/project/${projectId}`, {
        title: document.title,
        content: document.content,
        type: document.type || 'other',
        description: document.description,
        generatedFrom: document.generatedFrom,
      });

      return {
        ...response.data,
        createdAt: new Date(response.data.createdAt),
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка добавления документа';
      logger.error('Ошибка добавления документа:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  // === ПРОВЕРКА ПОДКЛЮЧЕНИЯ ===

  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/health');
      logger.success('API Health Check: OK');
      return response.status === 200;
    } catch (error) {
      logger.error('API Health Check: Failed');
      return false;
    }
  }

  async getProjectDocuments(projectId: string): Promise<ProjectDocument[]> {
    try {
      const response: AxiosResponse<{ documents: ProjectDocument[] }> = await this.client.get(`/documents/project/${projectId}`);
      return response.data.documents.map(doc => ({
        ...doc,
        createdAt: new Date(doc.createdAt),
      }));
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки документов';
      logger.error('Ошибка загрузки документов:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async updateDocument(documentId: string, updates: Partial<ProjectDocument>): Promise<ProjectDocument> {
    try {
      const response: AxiosResponse<ProjectDocument> = await this.client.put(`/documents/${documentId}`, {
        title: updates.title,
        content: updates.content,
        type: updates.type,
      });

      return {
        ...response.data,
        createdAt: new Date(response.data.createdAt),
      };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка обновления документа';
      logger.error('Ошибка обновления документа:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async deleteDocument(documentId: string): Promise<void> {
    try {
      await this.client.delete(`/documents/${documentId}`);
      logger.success(`Документ ${documentId} удален`);
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка удаления документа';
      logger.error('Ошибка удаления документа:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async exportProject(projectId: string): Promise<Blob> {
    try {
      const response = await this.client.get(`/projects/${projectId}/export`, {
        responseType: 'blob',
      });
      return response.data;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка экспорта проекта';
      logger.error('Ошибка экспорта проекта:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  async getProjectStats(projectId: string): Promise<any> {
    try {
      const response = await this.client.get(`/projects/${projectId}/stats`);
      return response.data;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error || 'Ошибка загрузки статистики';
      logger.error('Ошибка загрузки статистики:', errorMsg);
      throw new Error(errorMsg);
    }
  }

  // === УТИЛИТЫ ===

  getApiUrl(): string {
    return API_BASE_URL;
  }

  getImageUrl(filename: string): string {
    return `${API_BASE_URL}/uploads/images/${filename}`;
  }
}

// Создаем единственный экземпляр сервиса
export const apiService = new ApiService();
export default apiService;