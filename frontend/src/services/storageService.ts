import { Project, Task, ChatMessage, ProjectImage, ProjectDocument } from '../types';
import { logger } from './loggerService';
import { apiService } from './apiService';

/**
 * StorageService - теперь работает только с backend API
 * Убрана вся логика localStorage для обеспечения централизованного хранения данных
 */
export class StorageService {
  constructor() {
    logger.info('StorageService: Инициализирован для работы только с API');
  }

  // === ПРОЕКТЫ ===

  async getAllProjects(): Promise<Project[]> {
    try {
      return await apiService.getAllProjects();
    } catch (error) {
      logger.error('Ошибка загрузки проектов через API', error);
      throw error;
    }
  }

  async getProject(id: string): Promise<Project | null> {
    try {
      return await apiService.getProject(id);
    } catch (error) {
      logger.error(`Ошибка загрузки проекта ${id} через API`, error);
      throw error;
    }
  }

  async createProject(projectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> {
    try {
      const newProject = await apiService.createProject(projectData);
      logger.success(`Проект "${newProject.name}" создан через API`);
      return newProject;
    } catch (error) {
      logger.error('Ошибка создания проекта через API', error);
      throw error;
    }
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project> {
    try {
      const updatedProject = await apiService.updateProject(id, updates);
      logger.success(`Проект "${updatedProject.name}" обновлен через API`);
      return updatedProject;
    } catch (error) {
      logger.error(`Ошибка обновления проекта ${id} через API`, error);
      throw error;
    }
  }

  async deleteProject(id: string): Promise<void> {
    try {
      await apiService.deleteProject(id);
      logger.success(`Проект ${id} удален через API`);
    } catch (error) {
      logger.error(`Ошибка удаления проекта ${id} через API`, error);
      throw error;
    }
  }

  // === ЗАДАЧИ ===

  async getProjectTasks(projectId: string): Promise<Task[]> {
    try {
      const project = await apiService.getProject(projectId);
      return project.tasks;
    } catch (error) {
      logger.error(`Ошибка загрузки задач проекта ${projectId} через API`, error);
      throw error;
    }
  }

  async createTask(projectId: string, taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> {
    try {
      const newTask = await apiService.addTask(projectId, taskData);
      logger.success(`Задача "${newTask.title}" создана через API`);
      return newTask;
    } catch (error) {
      logger.error(`Ошибка создания задачи в проекте ${projectId} через API`, error);
      throw error;
    }
  }

  async updateTaskInProject(projectId: string, taskId: string, updates: Partial<Task>): Promise<Task> {
    try {
      const updatedTask = await apiService.updateTask(projectId, taskId, updates);
      logger.success(`Задача "${updatedTask.title}" обновлена через API`);
      return updatedTask;
    } catch (error) {
      logger.error(`Ошибка обновления задачи ${taskId} в проекте ${projectId} через API`, error);
      throw error;
    }
  }

  async deleteTask(projectId: string, taskId: string): Promise<void> {
    try {
      await apiService.deleteTask(projectId, taskId);
      logger.success(`Задача ${taskId} удалена через API`);
    } catch (error) {
      logger.error(`Ошибка удаления задачи ${taskId} через API`, error);
      throw error;
    }
  }

  // === СООБЩЕНИЯ ЧАТА ===

  async getChatHistory(projectId: string): Promise<ChatMessage[]> {
    try {
      return await apiService.getChatHistory(projectId);
    } catch (error) {
      logger.error(`Ошибка загрузки истории чата проекта ${projectId} через API`, error);
      throw error;
    }
  }

  async addChatMessage(projectId: string, message: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<{message: ChatMessage, sessionId: string}> {
    try {
      const result = await apiService.addChatMessage(projectId, message);
      logger.success(`Сообщение добавлено в чат проекта ${projectId} через API`);
      return result;
    } catch (error) {
      logger.error(`Ошибка добавления сообщения в чат проекта ${projectId} через API`, error);
      throw error;
    }
  }

  async updateChatMessageImages(messageId: string, images: string[]): Promise<void> {
    try {
      await apiService.updateChatMessageImages(messageId, images);
      logger.success(`Изображения сообщения ${messageId} обновлены через API`);
    } catch (error) {
      logger.error(`Ошибка обновления изображений сообщения ${messageId} через API`, error);
      throw error;
    }
  }

  async addAiResponse(projectId: string, content: string, sessionId: string): Promise<ChatMessage> {
    try {
      const aiMessage = await apiService.addAiResponse(projectId, content, sessionId);
      logger.success(`Ответ AI добавлен в чат проекта ${projectId} через API`);
      return aiMessage;
    } catch (error) {
      logger.error(`Ошибка добавления ответа AI в чат проекта ${projectId} через API`, error);
      throw error;
    }
  }

  async clearChatHistory(projectId: string): Promise<void> {
    try {
      await apiService.clearChatHistory(projectId);
      logger.success(`История чата проекта ${projectId} очищена через API`);
    } catch (error) {
      logger.error(`Ошибка очистки истории чата проекта ${projectId} через API`, error);
      throw error;
    }
  }

  // === ИЗОБРАЖЕНИЯ ===

  async getProjectImages(projectId: string): Promise<ProjectImage[]> {
    try {
      return await apiService.getProjectImages(projectId);
    } catch (error) {
      logger.error(`Ошибка загрузки изображений проекта ${projectId} через API`, error);
      throw error;
    }
  }

  async uploadImages(projectId: string, files: File[]): Promise<ProjectImage[]> {
    try {
      const uploadedImages = await apiService.uploadImages(projectId, files);
      logger.success(`Загружено ${uploadedImages.length} изображений в проект ${projectId} через API`);
      return uploadedImages;
    } catch (error) {
      logger.error(`Ошибка загрузки изображений в проект ${projectId} через API`, error);
      throw error;
    }
  }

  async deleteImage(projectId: string, imageId: string): Promise<void> {
    try {
      await apiService.deleteImage(projectId, imageId);
      logger.success(`Изображение ${imageId} удалено из проекта ${projectId} через API`);
    } catch (error) {
      logger.error(`Ошибка удаления изображения ${imageId} из проекта ${projectId} через API`, error);
      throw error;
    }
  }

  // === ДОКУМЕНТЫ ===

  async getProjectDocuments(projectId: string): Promise<ProjectDocument[]> {
    try {
      return await apiService.getProjectDocuments(projectId);
    } catch (error) {
      logger.error(`Ошибка загрузки документов проекта ${projectId} через API`, error);
      throw error;
    }
  }

  async createDocument(projectId: string, documentData: Omit<ProjectDocument, 'id' | 'createdAt'>): Promise<ProjectDocument> {
    try {
      // Добавляем createdAt для совместимости с API
      const docWithCreatedAt = {
        ...documentData,
        createdAt: new Date()
      };
      const newDocument = await apiService.addDocument(projectId, docWithCreatedAt);
      logger.success(`Документ "${newDocument.title}" создан в проекте ${projectId} через API`);
      return newDocument;
    } catch (error) {
      logger.error(`Ошибка создания документа в проекте ${projectId} через API`, error);
      throw error;
    }
  }

  async updateDocument(documentId: string, updates: Partial<ProjectDocument>): Promise<ProjectDocument> {
    try {
      const updatedDocument = await apiService.updateDocument(documentId, updates);
      logger.success(`Документ "${updatedDocument.title}" обновлен через API`);
      return updatedDocument;
    } catch (error) {
      logger.error(`Ошибка обновления документа ${documentId} через API`, error);
      throw error;
    }
  }

  async deleteDocument(documentId: string): Promise<void> {
    try {
      await apiService.deleteDocument(documentId);
      logger.success(`Документ ${documentId} удален через API`);
    } catch (error) {
      logger.error(`Ошибка удаления документа ${documentId} через API`, error);
      throw error;
    }
  }

  // === УТИЛИТЫ ===

  async exportProject(projectId: string): Promise<Blob> {
    try {
      const exportData = await apiService.exportProject(projectId);
      logger.success(`Проект ${projectId} экспортирован через API`);
      return exportData;
    } catch (error) {
      logger.error(`Ошибка экспорта проекта ${projectId} через API`, error);
      throw error;
    }
  }

  getImageUrl(filename: string): string {
    return apiService.getImageUrl(filename);
  }

  // === СТАТИСТИКА ===

  async getProjectStats(projectId: string): Promise<any> {
    try {
      return await apiService.getProjectStats(projectId);
    } catch (error) {
      logger.error(`Ошибка загрузки статистики проекта ${projectId} через API`, error);
      throw error;
    }
  }

  // === МЕТОДЫ СОВМЕСТИМОСТИ ===
  
  // Alias методы для совместимости с существующим кодом

  async updateTask(projectId: string, taskId: string, updates: Partial<Task>): Promise<Task> {
    return await apiService.updateTask(projectId, taskId, updates);
  }

  async addProjectImage(projectId: string, imageData: { data: string; filename: string; uploadedAt: Date; description?: string }): Promise<ProjectImage> {
    try {
      // Используем метод uploadImage из apiService для загрузки base64 изображений
      const uploadedImage = await apiService.uploadImage(
        projectId, 
        imageData.data, 
        imageData.filename, 
        imageData.description
      );
      
      logger.success(`Изображение "${imageData.filename}" загружено в проект ${projectId} через API`);
      return uploadedImage;
    } catch (error) {
      logger.error(`Ошибка загрузки изображения "${imageData.filename}" в проект ${projectId} через API`, error);
      throw error;
    }
  }

  async deleteProjectImage(projectId: string, imageId: string): Promise<boolean> {
    try {
      await this.deleteImage(projectId, imageId);
      return true;
    } catch (error) {
      return false;
    }
  }

  async updateProjectImage(projectId: string, imageId: string, updates: Partial<ProjectImage>): Promise<boolean> {
    logger.warning('updateProjectImage: Метод не реализован в API');
    // API пока не поддерживает обновление метаданных изображений
    return false;
  }

  async addProjectDocument(projectId: string, documentData: Omit<ProjectDocument, 'id' | 'createdAt'>): Promise<ProjectDocument> {
    // Добавляем createdAt для совместимости с API
    const docWithCreatedAt = {
      ...documentData,
      createdAt: new Date()
    };
    return await apiService.addDocument(projectId, docWithCreatedAt);
  }

  async deleteProjectDocument(projectId: string, documentId: string): Promise<boolean> {
    try {
      await this.deleteDocument(documentId);
      return true;
    } catch (error) {
      return false;
    }
  }

  async updateProjectDocument(projectId: string, documentId: string, updates: Partial<ProjectDocument>): Promise<boolean> {
    try {
      await this.updateDocument(documentId, updates);
      return true;
    } catch (error) {
      return false;
    }
  }

  // Методы совместимости (теперь возвращают информацию о том, что используется только API)
  public isApiMode(): boolean {
    return true; // Всегда API режим
  }

  public setApiMode(enabled: boolean): void {
    if (!enabled) {
      logger.warning('StorageService: Попытка отключить API режим - игнорируется, используется только API');
    }
  }
}

export const storageService = new StorageService(); 