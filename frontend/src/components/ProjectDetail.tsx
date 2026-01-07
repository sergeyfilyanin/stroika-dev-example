import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Send, Plus, ShoppingCart } from 'lucide-react';
import { Project, Task, ChatMessage, ProjectImage } from '../types';
import { AIService } from '../services/aiService';
import { storageService } from '../services/storageService';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { logger } from '../services/loggerService';
import { useLanguage } from '../contexts/LanguageContext';
import toast from 'react-hot-toast';
import ChatMessageComponent from './ChatMessage';
import TaskComponent from './TaskComponent';
import ImageUpload from './ImageUpload';
import AIStatus from './AIStatus';
import QuotaInfo from './QuotaInfo';
import ChatImageUpload from './ChatImageUpload';
import ProjectImages from './ProjectImages';
import ProjectDocuments from './ProjectDocuments';

interface ProjectDetailProps {
  projects: Project[];
  apiKey: string;
  onUpdateProject: (id: string, updates: Partial<Project>) => void;
}

const ProjectDetail: React.FC<ProjectDetailProps> = ({ projects, apiKey, onUpdateProject }) => {
  const { t, language } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [projectLoading, setProjectLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'tasks' | 'images' | 'documents'>(() => {
    // Восстанавливаем активную вкладку из localStorage или используем 'chat' по умолчанию
    const savedTab = localStorage.getItem(`activeTab_${id}`);
    return (savedTab as 'chat' | 'tasks' | 'images' | 'documents') || 'chat';
  });
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editingName, setEditingName] = useState('');
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    images: [] as string[],
  });
  const [aiError, setAiError] = useState<string>('');
  const [quotaError, setQuotaError] = useState<'insufficient_quota' | 'rate_limit_exceeded' | null>(null);
  const [chatImages, setChatImages] = useState<string[]>([]);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const aiService = apiKey ? new AIService(apiKey) : null;

  useEffect(() => {
    const loadProjectDetails = async () => {
      if (!id) {
        setProjectLoading(false);
        return;
      }
      
      setProjectLoading(true);
      try {
        // Сначала берем базовый проект из пропсов
        const foundProject = projects.find(p => p.id === id);
        if (foundProject) {
          // Нормализуем проект, чтобы гарантировать наличие всех массивов
          const normalizedProject = {
            ...foundProject,
            chatHistory: foundProject.chatHistory || [],
            tasks: foundProject.tasks || [],
            images: foundProject.images || [],
            documents: foundProject.documents || []
          };
          setProject(normalizedProject);
        }
        
        // Затем загружаем полные данные проекта включая историю чата
        const fullProject = await storageService.getProject(id);
        if (fullProject) {
          // Нормализуем полный проект
          const normalizedFullProject = {
            ...fullProject,
            chatHistory: fullProject.chatHistory || [],
            tasks: fullProject.tasks || [],
            images: fullProject.images || [],
            documents: fullProject.documents || []
          };
          setProject(normalizedFullProject);
        }
      } catch (error) {
        logger.error('Ошибка загрузки деталей проекта:', error);
        // Fallback на проект из пропсов
        const foundProject = projects.find(p => p.id === id);
        if (foundProject) {
          // Нормализуем fallback проект
          const normalizedProject = {
            ...foundProject,
            chatHistory: foundProject.chatHistory || [],
            tasks: foundProject.tasks || [],
            images: foundProject.images || [],
            documents: foundProject.documents || []
          };
          setProject(normalizedProject);
        }
      } finally {
        setProjectLoading(false);
      }
    };

    loadProjectDetails();
  }, [id]); // Убираем зависимость от projects, чтобы избежать перезагрузок

  // Отключаем автоматическое обновление из props для предотвращения конфликтов состояния
  // useEffect для обновления проекта при изменении props временно отключен
  // чтобы избежать перезаписи локального состояния после операций с задачами

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [project?.chatHistory]);

  const handleSendMessage = async () => {
    // Защита от двойного вызова
    if (isLoading) {
      return;
    }
    
    // Проверяем, что есть либо сообщение, либо изображения
    if (!message.trim() && chatImages.length === 0) {
      toast.error('Введите сообщение или добавьте изображения');
      return;
    }
    
    if (!project) {
      toast.error('Проект не найден');
      return;
    }
    
    if (!apiKey) {
      toast.error('Настройте API ключ в заголовке');
      return;
    }
    
    if (!aiService) {
      toast.error('AI сервис недоступен');
      return;
    }

    // Если есть изображения, ждем их загрузки
    if (chatImages.length > 0) {
      // Проверяем, что все изображения загружены
      const imagePromises = chatImages.map((imageUrl) => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(imageUrl);
          img.onerror = () => reject(new Error(`Ошибка загрузки изображения: ${imageUrl}`));
          img.src = imageUrl;
        });
      });

      try {
        await Promise.all(imagePromises);
      } catch (error) {
        toast.error('Ошибка загрузки изображений. Попробуйте еще раз.');
        return;
      }
    }

    const userMessage: Omit<ChatMessage, 'id' | 'timestamp'> = {
      role: 'user',
      content: message.trim() || (chatImages.length > 0 ? `[Отправлено ${chatImages.length} изображений]` : ''),
    };

    // Сохраняем текущие значения
    const currentMessage = message.trim();
    const currentImages = [...chatImages];
    
    // Очищаем поле ввода сразу
    setMessage('');
    setChatImages([]);
    setIsLoading(true);

    // Добавляем сообщение пользователя локально для мгновенного отображения
    const tempUserMessage: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: currentMessage || (currentImages.length > 0 ? `[Отправлено ${currentImages.length} изображений]` : ''),
      timestamp: new Date(),
      images: currentImages
    };
    
    setProject(prev => prev ? {
      ...prev,
      chatHistory: [...prev.chatHistory, tempUserMessage]
    } : prev);

    let sessionId: string;
    let savedUserMessageId: string;
    try {
      // Сохраняем сообщение пользователя в базе
      const result = await storageService.addChatMessage(project.id, userMessage);
      sessionId = result.sessionId;
      savedUserMessageId = result.message.id;
    } catch (error) {
      logger.error('Ошибка сохранения сообщения пользователя:', error);
      toast.error('Ошибка сохранения сообщения');
      // Откатываем локальное изменение
      setProject(prev => prev ? {
        ...prev,
        chatHistory: prev.chatHistory.filter(msg => msg.id !== tempUserMessage.id)
      } : prev);
      setIsLoading(false);
      return;
    }

    try {
      // Дополнительная проверка загрузки изображений перед отправкой в AI
      if (currentImages.length > 0) {
        const imageLoadPromises = currentImages.map((imageUrl) => {
          return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(imageUrl);
            img.onerror = () => reject(new Error(`Ошибка загрузки изображения: ${imageUrl}`));
            img.src = imageUrl;
          });
        });

        try {
          await Promise.all(imageLoadPromises);
        } catch (error) {
          toast.error('Ошибка загрузки изображений перед отправкой. Попробуйте еще раз.');
          setIsLoading(false);
          return;
        }
      }

      // Получаем ответ от AI
      const aiResponse = await aiService.sendMessage(currentMessage || 'Проанализируй эти изображения', project, currentImages);
      
      // Убираем автоматическое сохранение документов - только по кнопке
      
      // Сохраняем изображения в проект, если они есть
      let savedImageUrls: string[] = [];
      if (currentImages.length > 0) {
        const imagePromises = currentImages.map(async (imageUrl, index) => {
          const filename = `chat_image_${Date.now()}_${index}.jpg`;
          
          // Конвертируем blob URL в base64
          let base64Url = imageUrl;
          if (imageUrl.startsWith('blob:')) {
            try {
              const response = await fetch(imageUrl);
              const blob = await response.blob();
              const reader = new FileReader();
              base64Url = await new Promise((resolve, reject) => {
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
            } catch (error) {
              console.error('Ошибка конвертации изображения в base64:', error);
              base64Url = imageUrl; // Оставляем как есть в случае ошибки
            }
          }
          
          // Создаем объект с данными для загрузки изображения
          const imageUploadData = {
            data: base64Url,
            filename,
            uploadedAt: new Date(),
            description: `Изображение из чата: ${currentMessage || 'Анализ изображений'}`
          };
          return storageService.addProjectImage(project.id, imageUploadData);
        });
        
        const savedImages = await Promise.all(imagePromises);
        savedImageUrls = savedImages.map(img => img.url);
        setChatImages([]); // Очищаем изображения чата
        toast.success(`Изображения (${currentImages.length}) сохранены в проект`);
      }
      
      // Добавляем ответ AI
      const aiMessage: Omit<ChatMessage, 'id' | 'timestamp'> = {
        role: 'assistant',
        content: aiResponse.message,
      };

      // Добавляем ответ AI локально для мгновенного отображения
      const tempAiMessage: ChatMessage = {
        id: `temp-ai-${Date.now()}`,
        role: 'assistant',
        content: aiResponse.message,
        timestamp: new Date()
      };
      
      logger.info('Добавляем временное AI сообщение в чат:', {
        tempId: tempAiMessage.id,
        contentLength: aiResponse.message.length,
        currentChatLength: project.chatHistory?.length || 0
      });
      
      // Сбрасываем isLoading СРАЗУ после получения ответа от AI
      setIsLoading(false);
      
      // Обновляем изображения в базе данных отдельно, если они были сохранены
      if (savedImageUrls.length > 0) {
        try {
          await storageService.updateChatMessageImages(savedUserMessageId, savedImageUrls);
          logger.success('Изображения обновлены в базе данных для сообщения:', savedUserMessageId);
        } catch (error) {
          logger.error('Ошибка обновления изображений в базе данных:', error);
          // Не прерываем выполнение, так как изображения уже сохранены в проект
        }
      }

      setProject(prev => {
        if (!prev) return prev;
        
        // Обновляем сообщение пользователя с правильными URL изображений, если они были сохранены
        let updatedChatHistory = [...(prev.chatHistory || [])];
        if (savedImageUrls.length > 0) {
          const userMessageIndex = updatedChatHistory.findIndex(msg => msg.id === tempUserMessage.id);
          if (userMessageIndex !== -1) {
            updatedChatHistory[userMessageIndex] = {
              ...updatedChatHistory[userMessageIndex],
              images: savedImageUrls
            };
            logger.info('Обновили URL изображений в сообщении пользователя:', {
              messageId: tempUserMessage.id,
              oldImages: currentImages,
              newImages: savedImageUrls
            });
          }
        }
        
        const newChatHistory = [...updatedChatHistory, tempAiMessage];
        logger.info('Обновляем состояние проекта с новым AI сообщением:', {
          oldLength: prev.chatHistory?.length || 0,
          newLength: newChatHistory.length,
          lastMessage: newChatHistory[newChatHistory.length - 1],
          isLoadingState: false // isLoading уже false
        });
        
        return {
          ...prev,
          chatHistory: newChatHistory
        };
      });

      try {
        // Сохраняем ответ AI в базе используя правильный endpoint
        logger.info('Сохраняем ответ AI с sessionId:', sessionId);
        const savedAiMessage = await storageService.addAiResponse(project.id, aiResponse.message, sessionId);
        logger.success('Ответ AI сохранен успешно:', savedAiMessage.id);
        
        // Заменяем временное сообщение на реальное с ID из базы
        setProject(prev => {
          if (!prev) return prev;
          
          logger.info('Заменяем временное AI сообщение на реальное:', {
            tempId: tempAiMessage.id,
            realId: savedAiMessage.id,
            currentChatLength: prev.chatHistory?.length || 0,
            hasMatchingMessage: prev.chatHistory?.some(msg => msg.id === tempAiMessage.id) || false
          });
          
          const updatedChatHistory = (prev.chatHistory || []).map(msg => 
            msg.id === tempAiMessage.id 
              ? { ...msg, id: savedAiMessage.id, timestamp: savedAiMessage.timestamp }
              : msg
          );
          
          logger.info('Результат замены сообщения:', {
            updatedLength: updatedChatHistory.length,
            lastMessage: updatedChatHistory[updatedChatHistory.length - 1],
            foundTempMessage: prev.chatHistory?.find(msg => msg.id === tempAiMessage.id),
            replacedMessage: updatedChatHistory.find(msg => msg.id === savedAiMessage.id)
          });
          
          return {
            ...prev,
            chatHistory: updatedChatHistory
          };
        });

        // Не вызываем onUpdateProject для избежания перезагрузки чата
        // onUpdateProject(project.id, updatedProject);
        
      } catch (aiSaveError) {
        logger.error('Ошибка сохранения AI сообщения:', aiSaveError);
        // Оставляем временное сообщение, так как AI ответ уже получен
        toast.error('Ответ AI получен, но не сохранен в базе данных');
      }
    } catch (error: any) {
      logger.error('Общая ошибка отправки сообщения:', error);
      
      // Удаляем временное сообщение пользователя при ошибке
      setProject(prev => prev ? {
        ...prev,
        chatHistory: prev.chatHistory.filter(msg => msg.id !== tempUserMessage.id)
      } : prev);
      
      const errorMessage = error.message || 'Ошибка при получении ответа от AI';
      toast.error(errorMessage);
      setAiError(errorMessage);
      
      // Определяем тип ошибки для отображения информации о квоте
      if (errorMessage.includes('квота') || errorMessage.includes('insufficient_quota')) {
        setQuotaError('insufficient_quota');
      } else if (errorMessage.includes('лимит запросов') || errorMessage.includes('rate_limit')) {
        setQuotaError('rate_limit_exceeded');
      } else {
        setQuotaError(null);
      }
      
      console.error('AI Error:', error);
    } finally {
      // setIsLoading(false) уже вызван выше после получения ответа от AI
      // или здесь только если произошла ошибка до получения ответа
      setIsLoading(false);
    }
  };

  const handleCreateTask = async () => {
    if (!newTask.title.trim() || !project) return;

    const taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'> = {
      title: newTask.title.trim(),
      description: newTask.description.trim(),
      status: 'pending',
      images: newTask.images,
    };

    try {
      const createdTask = await storageService.createTask(project.id, taskData);
      if (createdTask) {
        // Обновляем локальное состояние проекта, добавляя новую задачу
        const updatedProject = {
          ...project,
          tasks: [...project.tasks, createdTask],
          updatedAt: new Date()
        };
        setProject(updatedProject);
        
        // Обновляем глобальное состояние асинхронно, чтобы избежать конфликтов
        setTimeout(() => {
          onUpdateProject(project.id, updatedProject);
        }, 0);
        
        setNewTask({ title: '', description: '', images: [] });
        setShowTaskModal(false);
        toast.success('Задача создана!');
      }
    } catch (error) {
      logger.error('Ошибка создания задачи:', error);
      toast.error('Ошибка создания задачи');
    }
  };

  const handleUpdateTask = async (taskId: string, updates: Partial<Task>) => {
    if (!project) return;

    try {
      const updatedTask = await storageService.updateTask(project.id, taskId, updates);
      if (updatedTask) {
        // Обновляем локальное состояние проекта, заменяя обновленную задачу
        const updatedProject = {
          ...project,
          tasks: project.tasks.map(task => task.id === taskId ? updatedTask : task),
          updatedAt: new Date()
        };
        setProject(updatedProject);
        
        // Обновляем глобальное состояние асинхронно, чтобы избежать конфликтов
        setTimeout(() => {
          onUpdateProject(project.id, updatedProject);
        }, 0);
      }
    } catch (error) {
      logger.error('Ошибка обновления задачи:', error);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!project) return;

    try {
      await storageService.deleteTask(project.id, taskId);
      
      // Обновляем локальное состояние проекта, удаляя задачу
      const updatedProject = {
        ...project,
        tasks: project.tasks.filter(task => task.id !== taskId),
        updatedAt: new Date()
      };
      setProject(updatedProject);
      
      // Обновляем глобальное состояние асинхронно, чтобы избежать конфликтов
      setTimeout(() => {
        onUpdateProject(project.id, updatedProject);
      }, 0);
      
      toast.success('Задача удалена!');
    } catch (error) {
      logger.error('Ошибка удаления задачи:', error);
      toast.error('Ошибка удаления задачи');
    }
  };

  const handleStartEditName = () => {
    setIsEditingName(true);
    setEditingName(project?.name || '');
  };

  const handleSaveName = () => {
    if (!project || !editingName.trim()) return;
    
    const updatedProject = { ...project, name: editingName.trim() };
    setProject(updatedProject);
    onUpdateProject(project.id, updatedProject);
    setIsEditingName(false);
    toast.success('Название проекта обновлено');
  };

  const handleCancelEditName = () => {
    setIsEditingName(false);
    setEditingName('');
  };

  const handleTabChange = (tab: 'chat' | 'tasks' | 'images' | 'documents') => {
    setActiveTab(tab);
    // Сохраняем активную вкладку в localStorage для конкретного проекта
    if (id) {
      localStorage.setItem(`activeTab_${id}`, tab);
    }
  };

  // Вспомогательная функция для нормализации и обновления проекта
  const updateProjectState = async (projectId: string, preserveCurrentState: boolean = true) => {
    try {
      const updatedProject = await storageService.getProject(projectId);
      if (updatedProject) {
        // Нормализуем проект перед установкой состояния
        const normalizedProject = {
          ...updatedProject,
          chatHistory: updatedProject.chatHistory || [],
          tasks: updatedProject.tasks || [],
          images: updatedProject.images || [],
          documents: updatedProject.documents || []
        };
        
        // Если нужно сохранить текущее состояние, объединяем с текущим проектом
        if (preserveCurrentState && project) {
          // Сохраняем текущую историю чата, если она длиннее загруженной
          if (project.chatHistory && project.chatHistory.length > normalizedProject.chatHistory.length) {
            logger.info('Сохраняем текущую историю чата, так как она длиннее загруженной');
            normalizedProject.chatHistory = project.chatHistory;
          }
        }
        
        setProject(normalizedProject);
        onUpdateProject(projectId, normalizedProject);
        return normalizedProject;
      }
    } catch (error) {
      logger.error('Ошибка обновления состояния проекта:', error);
    }
    return null;
  };

  const handleSaveAsDocument = async (messageId: string, content: string) => {
    if (!project || !aiService) return;
    
    console.log('Начинаем сохранение документа...');
    console.log('Текущий проект:', project);
    console.log('Документы в проекте:', project.documents);
    
    // Анализируем контент и создаем документ
    const document = aiService.analyzeResponseForDocuments(content, 'Ручное сохранение из чата');
    
    if (document) {
      console.log('Автоматически определен документ:', document);
      try {
        const savedDocument = await storageService.addProjectDocument(project.id, document);
        if (savedDocument) {
          toast.success(`Документ "${document.title}" сохранен в проект`);
          console.log(`Документ автоматически сохранен: ${document.title}`);
          
          // Обновляем только список документов локально, чтобы не нарушить состояние чата
          setProject(prev => {
            if (!prev) return prev;
            return {
              ...prev,
              documents: [...(prev.documents || []), savedDocument]
            };
          });
          
          // Также обновляем проект в родительском компоненте
          onUpdateProject(project.id, {
            ...project,
            documents: [...(project.documents || []), savedDocument]
          });
        } else {
          console.error('Не удалось сохранить документ');
        }
      } catch (error) {
        logger.error('Ошибка сохранения документа:', error);
        toast.error('Ошибка сохранения документа');
      }
    } else {
      console.log('Автоматический анализ не сработал, создаем документ вручную');
      // Если автоматический анализ не сработал, создаем документ вручную
      const manualDocument = {
        title: `Документ из чата - ${new Date().toLocaleDateString('ru-RU')}`,
        content: content,
        type: 'other' as const,
        filename: `chat_document_${Date.now()}.txt`,
        createdAt: new Date(),
        description: `Сохранено из сообщения чата`,
        generatedFrom: messageId
      };
      
      console.log('Создаем ручной документ:', manualDocument);
      try {
        const savedDocument = await storageService.addProjectDocument(project.id, manualDocument);
        if (savedDocument) {
          toast.success(`Документ сохранен в проект`);
          console.log(`Документ сохранен: ${savedDocument.title}`);
          
          // Обновляем только список документов локально, чтобы не нарушить состояние чата
          setProject(prev => {
            if (!prev) return prev;
            return {
              ...prev,
              documents: [...(prev.documents || []), savedDocument]
            };
          });
          
          // Также обновляем проект в родительском компоненте
          onUpdateProject(project.id, {
            ...project,
            documents: [...(project.documents || []), savedDocument]
          });
        } else {
          console.error('Не удалось сохранить ручной документ');
        }
      } catch (error) {
        logger.error('Ошибка сохранения ручного документа:', error);
        toast.error('Ошибка сохранения документа');
      }
    }
  };

  if (projectLoading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-500">Загружаем проект...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Проект не найден</p>
        <Link to="/" className="btn-primary mt-4">Вернуться к проектам</Link>
      </div>
    );
  }



  return (
    <div className="max-w-6xl mx-auto">
      {/* Заголовок проекта */}
      <div className="mb-6">
        <Link to="/" className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          {t.backToProjects}
        </Link>
        
        <div className="flex items-center justify-between">
          <div>
            {isEditingName ? (
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  className="text-3xl font-bold text-gray-900 bg-transparent border-b-2 border-primary-600 focus:outline-none"
                  autoFocus
                  onKeyPress={(e) => e.key === 'Enter' && handleSaveName()}
                  onKeyDown={(e) => e.key === 'Escape' && handleCancelEditName()}
                />
                <button
                  onClick={handleSaveName}
                  className="text-green-600 hover:text-green-800 transition-colors"
                  title="Сохранить"
                >
                  ✓
                </button>
                <button
                  onClick={handleCancelEditName}
                  className="text-red-600 hover:text-red-800 transition-colors"
                  title="Отмена"
                >
                  ✕
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <h1 className="text-3xl font-bold text-gray-900">{project.name}</h1>
                <button
                  onClick={handleStartEditName}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                  title="Редактировать название"
                >
                  ✎
                </button>
              </div>
            )}
            <p className="text-gray-600 mt-2">{project.description}</p>
          </div>
          
          <div className="flex space-x-3">
            <Link
              to="/prices"
              className="btn-secondary flex items-center space-x-2"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Поиск цен</span>
            </Link>
            <button
              onClick={() => setShowTaskModal(true)}
              className="btn-primary flex items-center space-x-2"
            >
              <Plus className="w-5 h-5" />
              <span>{t.newTask}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Табы */}
      <div className="flex border-b border-gray-200 mb-6">
        <button
          onClick={() => handleTabChange('chat')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'chat'
              ? 'text-primary-600 border-b-2 border-primary-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t.chatWithAI} ({project.chatHistory?.length || 0})
        </button>
        <button
          onClick={() => handleTabChange('tasks')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'tasks'
              ? 'text-primary-600 border-b-2 border-primary-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t.tasks} ({project.tasks?.length || 0})
        </button>
        <button
          onClick={() => handleTabChange('images')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'images'
              ? 'text-primary-600 border-b-2 border-primary-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t.images} ({project.images?.length || 0})
        </button>
        <button
          onClick={() => handleTabChange('documents')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'documents'
              ? 'text-primary-600 border-b-2 border-primary-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t.documents} ({project.documents?.length || 0})
        </button>
      </div>

      {/* Контент табов */}
      {activeTab === 'chat' ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Чат */}
          <div className="lg:col-span-4">
            <div className="card h-[700px] flex flex-col">
              <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
                {projectLoading ? (
                  <div className="text-center text-gray-500 py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p>Загружаем историю чата...</p>
                  </div>
                ) : !project?.chatHistory || project.chatHistory?.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    <p>Начните разговор с AI о вашем проекте</p>
                  </div>
                ) : (
                  (project.chatHistory || []).filter(msg => msg && msg.id).map((msg) => (
                    <ChatMessageComponent 
                      key={msg.id} 
                      message={msg} 
                      onSaveAsDocument={handleSaveAsDocument}
                    />
                  ))
                )}
                {isLoading && (
                  <div className="flex items-center space-x-2 text-gray-500">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600"></div>
                    <span>AI думает...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
              
                            <div className="border-t border-gray-200 p-4">

                
                {/* Загрузчик изображений */}
                <ChatImageUpload
                  images={chatImages}
                  onImagesChange={setChatImages}
                  maxImages={5}
                  disabled={isLoading || !apiKey}
                />
                
                <div className="flex space-x-2 mt-3">
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder={chatImages.length > 0 ? t.askAIWithImages : t.askAIQuestion}
                    className="input-field flex-1 text-base py-3"
                    disabled={isLoading || !apiKey}
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={isLoading || (!message.trim() && chatImages.length === 0) || !apiKey}
                    className={`flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-colors ${
                      chatImages.length > 0
                        ? 'bg-green-600 hover:bg-green-700 text-white'
                        : 'bg-primary-600 hover:bg-primary-700 text-white'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                    title={chatImages.length > 0 ? `${t.sendImages} ${chatImages.length}${message.trim() ? ' с сообщением' : ''}` : t.sendMessage}
                  >
                    <Send className="w-5 h-5" />
                    {chatImages.length > 0 && (
                      <span className="text-sm bg-white bg-opacity-20 px-2 py-1 rounded">
                        {chatImages.length} фото
                      </span>
                    )}
                    {!message.trim() && chatImages.length > 0 && (
                      <span className="text-sm">{t.analysis}</span>
                    )}
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                   <AIStatus 
                     apiKey={apiKey} 
                     lastError={aiError}
                   />
                   {quotaError && (
                     <QuotaInfo 
                       errorType={quotaError}
                       onClose={() => setQuotaError(null)}
                     />
                   )}
                 </div>
              </div>
            </div>
          </div>

          {/* Информация о проекте */}
          <div className="space-y-6">
            <div className="card">
              <h3 className="text-lg font-semibold mb-4">{t.projectInfo}</h3>
              <div className="space-y-3">
                <div>
                  <span className="text-sm text-gray-500">{t.created}:</span>
                  <p className="text-sm">{new Date(project.createdAt).toLocaleDateString(language === 'ru' ? 'ru-RU' : language === 'de' ? 'de-DE' : 'en-US')}</p>
                </div>
                <div>
                  <span className="text-sm text-gray-500">{t.updated}:</span>
                  <p className="text-sm">{new Date(project.updatedAt).toLocaleDateString(language === 'ru' ? 'ru-RU' : language === 'de' ? 'de-DE' : 'en-US')}</p>
                </div>
                <div>
                  <span className="text-sm text-gray-500">{t.tasksCount}:</span>
                  <p className="text-sm">{project.tasks?.length || 0}</p>
                </div>
              </div>
            </div>


          </div>
        </div>
      ) : activeTab === 'images' ? (
        <ProjectImages
          images={project.images || []}
          onDeleteImage={async (imageId) => {
            try {
              const success = await storageService.deleteProjectImage(project.id, imageId);
              if (success) {
                const updatedProject = {
                  ...project,
                  images: (project.images || []).filter(img => img.id !== imageId),
                  updatedAt: new Date()
                };
                setProject(updatedProject);
                onUpdateProject(project.id, updatedProject);
                toast.success('Изображение удалено');
              }
            } catch (error) {
              logger.error('Ошибка удаления изображения:', error);
              toast.error('Ошибка удаления изображения');
            }
          }}
          onUpdateImage={async (imageId, updates) => {
            try {
              const success = await storageService.updateProjectImage(project.id, imageId, updates);
              if (success) {
                // Обновляем изображение локально, так как API пока не поддерживает обновление
                const updatedProject = {
                  ...project,
                  images: (project.images || []).map(img => 
                    img.id === imageId ? { ...img, ...updates } : img
                  ),
                  updatedAt: new Date()
                };
                setProject(updatedProject);
                onUpdateProject(project.id, updatedProject);
                toast.success('Изображение обновлено');
              }
            } catch (error) {
              logger.error('Ошибка обновления изображения:', error);
              toast.error('Ошибка обновления изображения');
            }
          }}
        />
      ) : activeTab === 'documents' ? (
        <ProjectDocuments
          documents={project.documents || []}
          onDeleteDocument={async (documentId) => {
            try {
              const success = await storageService.deleteProjectDocument(project.id, documentId);
              if (success) {
                const updatedProject = {
                  ...project,
                  documents: (project.documents || []).filter(doc => doc.id !== documentId),
                  updatedAt: new Date()
                };
                setProject(updatedProject);
                onUpdateProject(project.id, updatedProject);
                toast.success('Документ удален');
              }
            } catch (error) {
              logger.error('Ошибка удаления документа:', error);
              toast.error('Ошибка удаления документа');
            }
          }}
          onUpdateDocument={async (documentId, updates) => {
            try {
              const success = await storageService.updateProjectDocument(project.id, documentId, updates);
              if (success) {
                // Обновляем документ локально
                const updatedProject = {
                  ...project,
                  documents: (project.documents || []).map(doc => 
                    doc.id === documentId ? { ...doc, ...updates } : doc
                  ),
                  updatedAt: new Date()
                };
                setProject(updatedProject);
                onUpdateProject(project.id, updatedProject);
                toast.success('Документ обновлен');
              }
            } catch (error) {
              logger.error('Ошибка обновления документа:', error);
              toast.error('Ошибка обновления документа');
            }
          }}
        />
      ) : (
        <div className="space-y-4">
          {project.tasks?.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-4">{t.noTasks}</p>
              <button
                onClick={() => setShowTaskModal(true)}
                className="btn-primary"
              >
                {t.createFirstTask}
              </button>
            </div>
          ) : (
            project.tasks.map((task) => (
              <TaskComponent
                key={task.id}
                task={task}
                onUpdate={handleUpdateTask}
                onDelete={handleDeleteTask}
              />
            ))
          )}
        </div>
      )}

      {/* Модальное окно создания задачи */}
      {showTaskModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">Новая задача</h3>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Название задачи *
              </label>
              <input
                type="text"
                value={newTask.title}
                onChange={(e) => setNewTask(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Например: Покраска стен"
                className="input-field"
                required
              />
            </div>
            
                         <div className="mb-6">
               <label className="block text-sm font-medium text-gray-700 mb-2">
                 Описание
               </label>
               <textarea
                 value={newTask.description}
                 onChange={(e) => setNewTask(prev => ({ ...prev, description: e.target.value }))}
                 placeholder="Подробное описание задачи..."
                 className="input-field resize-none h-24"
               />
             </div>
             
             <div className="mb-6">
               <ImageUpload
                 images={newTask.images}
                 onImagesChange={(images) => setNewTask(prev => ({ ...prev, images }))}
                 maxImages={5}
               />
             </div>

            <div className="flex space-x-3">
              <button
                onClick={handleCreateTask}
                disabled={!newTask.title.trim()}
                className="btn-primary flex-1 disabled:opacity-50"
              >
                Создать
              </button>
              <button
                onClick={() => setShowTaskModal(false)}
                className="btn-secondary flex-1"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectDetail; 