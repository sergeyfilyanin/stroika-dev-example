export type Language = 'ru' | 'en' | 'de';

export interface Translations {
  // Общие элементы
  backToProjects: string;
  newTask: string;
  save: string;
  cancel: string;
  delete: string;
  edit: string;
  close: string;
  loading: string;
  error: string;
  success: string;

  // Навигация
  chatWithAI: string;
  tasks: string;
  images: string;
  documents: string;

  // Проект
  projectInfo: string;
  created: string;
  updated: string;
  tasksCount: string;

  // Чат
  askAIQuestion: string;
  askAIWithImages: string;
  sendMessage: string;
  sendImages: string;
  analysis: string;
  saveAsDocument: string;
  aiReady: string;
  aiError: string;

  // Изображения
  addPhoto: string;
  selectedImages: string;
  clearAll: string;
  noImages: string;
  imageUploadError: string;
  supportedFormats: string;
  canSendWithoutText: string;

  // Задачи
  noTasks: string;
  createFirstTask: string;
  taskTitle: string;
  taskDescription: string;
  taskStatus: string;
  taskPriority: string;
  taskDeadline: string;
  addTask: string;
  editTask: string;
  deleteTask: string;

  // Документы
  noDocuments: string;
  documentsWillBeSaved: string;
  documentType: string;
  documentTitle: string;
  documentDate: string;
  downloadDocument: string;
  generatePDF: string;
  sortByDate: string;

  // Header
  appName: string;
  viewLogs: string;
  logs: string;
  apiConfigured: string;
  configureAPI: string;
  apiConfiguration: string;
  apiKey: string;
  getKeyAt: string;

  // ProjectList
  myProjects: string;
  newProject: string;
  noProjects: string;
  createFirstProject: string;
  createProject: string;
  enterProjectName: string;
  projectCreated: string;
  deleteProject: string;
  projectDeleted: string;
  projectName: string;
  description: string;
  noDescription: string;
  openProject: string;

  // Статусы задач
  status: {
    todo: string;
    inProgress: string;
    done: string;
    cancelled: string;
  };

  // Приоритеты задач
  priority: {
    low: string;
    medium: string;
    high: string;
    urgent: string;
  };

  // Типы документов
  documentTypes: {
    invoice: string;
    report: string;
    plan: string;
    estimate: string;
    other: string;
  };
}

export const translations: Record<Language, Translations> = {
  ru: {
    // Общие элементы
    backToProjects: 'Назад к проектам',
    newTask: 'Новая задача',
    save: 'Сохранить',
    cancel: 'Отмена',
    delete: 'Удалить',
    edit: 'Редактировать',
    close: 'Закрыть',
    loading: 'Загрузка...',
    error: 'Ошибка',
    success: 'Успешно',

    // Навигация
    chatWithAI: 'Чат с AI',
    tasks: 'Задачи',
    images: 'Изображения',
    documents: 'Документы',

    // Проект
    projectInfo: 'Информация о проекте',
    created: 'Создан',
    updated: 'Обновлен',
    tasksCount: 'Задач',

    // Чат
    askAIQuestion: 'Задайте вопрос AI или добавьте изображения...',
    askAIWithImages: 'Задайте вопрос AI с изображениями (необязательно)...',
    sendMessage: 'Отправить сообщение',
    sendImages: 'Отправить изображения',
    analysis: 'Анализ',
    saveAsDocument: 'Сохранить как документ',
    aiReady: 'AI готов к работе',
    aiError: 'Ошибка AI',

    // Изображения
    addPhoto: 'Добавить фото',
    selectedImages: 'Выбранные изображения',
    clearAll: 'Очистить все',
    noImages: 'Нет изображений в проекте',
    imageUploadError: 'Ошибка загрузки изображения',
    supportedFormats: 'Поддерживаются: JPG, PNG, GIF, WebP',
    canSendWithoutText: 'Можно отправить без текста',

    // Задачи
    noTasks: 'Нет задач в проекте',
    createFirstTask: 'Создать первую задачу',
    taskTitle: 'Название задачи',
    taskDescription: 'Описание задачи',
    taskStatus: 'Статус',
    taskPriority: 'Приоритет',
    taskDeadline: 'Срок выполнения',
    addTask: 'Добавить задачу',
    editTask: 'Редактировать задачу',
    deleteTask: 'Удалить задачу',

    // Документы
    noDocuments: 'Нет документов в проекте',
    documentsWillBeSaved: 'Документы будут автоматически сохранены при генерации AI',
    documentType: 'Тип документа',
    documentTitle: 'Название документа',
    documentDate: 'Дата создания',
    downloadDocument: 'Скачать документ',
    generatePDF: 'Сгенерировать PDF',
    sortByDate: 'Сортировка: по дате создания (новые сверху)',

    // Header
    appName: 'Стройка',
    viewLogs: 'Просмотр логов',
    logs: 'Логи',
    apiConfigured: 'API настроен',
    configureAPI: 'Настроить API',
    apiConfiguration: 'Настройка OpenAI API',
    apiKey: 'API Ключ',
    getKeyAt: 'Получите ключ на',

    // ProjectList
    myProjects: 'Мои проекты',
    newProject: 'Новый проект',
    noProjects: 'Нет проектов',
    createFirstProject: 'Создайте свой первый проект ремонта или строительства',
    createProject: 'Создать проект',
    enterProjectName: 'Введите название проекта',
    projectCreated: 'Проект создан!',
    deleteProject: 'Удалить проект',
    projectDeleted: 'Проект удален',
    projectName: 'Название проекта',
    description: 'Описание',
    noDescription: 'Описание отсутствует',
    openProject: 'Открыть проект',

    // Статусы задач
    status: {
      todo: 'К выполнению',
      inProgress: 'В работе',
      done: 'Выполнено',
      cancelled: 'Отменено',
    },

    // Приоритеты задач
    priority: {
      low: 'Низкий',
      medium: 'Средний',
      high: 'Высокий',
      urgent: 'Срочный',
    },

    // Типы документов
    documentTypes: {
      invoice: 'Инвойс',
      report: 'Отчет',
      plan: 'План',
      estimate: 'Смета',
      other: 'Другой',
    },
  },

  en: {
    // Общие элементы
    backToProjects: 'Back to projects',
    newTask: 'New task',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    close: 'Close',
    loading: 'Loading...',
    error: 'Error',
    success: 'Success',

    // Навигация
    chatWithAI: 'Chat with AI',
    tasks: 'Tasks',
    images: 'Images',
    documents: 'Documents',

    // Проект
    projectInfo: 'Project Information',
    created: 'Created',
    updated: 'Updated',
    tasksCount: 'Tasks',

    // Чат
    askAIQuestion: 'Ask AI a question or add images...',
    askAIWithImages: 'Ask AI a question with images (optional)...',
    sendMessage: 'Send message',
    sendImages: 'Send images',
    analysis: 'Analysis',
    saveAsDocument: 'Save as document',
    aiReady: 'AI is ready to work',
    aiError: 'AI error',

    // Изображения
    addPhoto: 'Add photo',
    selectedImages: 'Selected images',
    clearAll: 'Clear all',
    noImages: 'No images in project',
    imageUploadError: 'Image upload error',
    supportedFormats: 'Supported: JPG, PNG, GIF, WebP',
    canSendWithoutText: 'Can be sent without text',

    // Задачи
    noTasks: 'No tasks in project',
    createFirstTask: 'Create first task',
    taskTitle: 'Task title',
    taskDescription: 'Task description',
    taskStatus: 'Status',
    taskPriority: 'Priority',
    taskDeadline: 'Deadline',
    addTask: 'Add task',
    editTask: 'Edit task',
    deleteTask: 'Delete task',

    // Документы
    noDocuments: 'No documents in project',
    documentsWillBeSaved: 'Documents will be automatically saved when generated by AI',
    documentType: 'Document type',
    documentTitle: 'Document title',
    documentDate: 'Creation date',
    downloadDocument: 'Download document',
    generatePDF: 'Generate PDF',
    sortByDate: 'Sort by: creation date (newest first)',

    // Header
    appName: 'Stroika',
    viewLogs: 'View logs',
    logs: 'Logs',
    apiConfigured: 'API configured',
    configureAPI: 'Configure API',
    apiConfiguration: 'OpenAI API Configuration',
    apiKey: 'API Key',
    getKeyAt: 'Get your key at',

    // ProjectList
    myProjects: 'My Projects',
    newProject: 'New Project',
    noProjects: 'No projects',
    createFirstProject: 'Create your first renovation or construction project',
    createProject: 'Create Project',
    enterProjectName: 'Enter project name',
    projectCreated: 'Project created!',
    deleteProject: 'Delete project',
    projectDeleted: 'Project deleted',
    projectName: 'Project Name',
    description: 'Description',
    noDescription: 'No description',
    openProject: 'Open Project',

    // Статусы задач
    status: {
      todo: 'To do',
      inProgress: 'In progress',
      done: 'Done',
      cancelled: 'Cancelled',
    },

    // Приоритеты задач
    priority: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      urgent: 'Urgent',
    },

    // Типы документов
    documentTypes: {
      invoice: 'Invoice',
      report: 'Report',
      plan: 'Plan',
      estimate: 'Estimate',
      other: 'Other',
    },
  },

  de: {
    // Общие элементы
    backToProjects: 'Zurück zu Projekten',
    newTask: 'Neue Aufgabe',
    save: 'Speichern',
    cancel: 'Abbrechen',
    delete: 'Löschen',
    edit: 'Bearbeiten',
    close: 'Schließen',
    loading: 'Laden...',
    error: 'Fehler',
    success: 'Erfolg',

    // Навигация
    chatWithAI: 'Chat mit KI',
    tasks: 'Aufgaben',
    images: 'Bilder',
    documents: 'Dokumente',

    // Проект
    projectInfo: 'Projektinformationen',
    created: 'Erstellt',
    updated: 'Aktualisiert',
    tasksCount: 'Aufgaben',

    // Чат
    askAIQuestion: 'Stellen Sie der KI eine Frage oder fügen Sie Bilder hinzu...',
    askAIWithImages: 'Stellen Sie der KI eine Frage mit Bildern (optional)...',
    sendMessage: 'Nachricht senden',
    sendImages: 'Bilder senden',
    analysis: 'Analyse',
    saveAsDocument: 'Als Dokument speichern',
    aiReady: 'KI ist bereit zu arbeiten',
    aiError: 'KI-Fehler',

    // Изображения
    addPhoto: 'Foto hinzufügen',
    selectedImages: 'Ausgewählte Bilder',
    clearAll: 'Alle löschen',
    noImages: 'Keine Bilder im Projekt',
    imageUploadError: 'Bild-Upload-Fehler',
    supportedFormats: 'Unterstützt: JPG, PNG, GIF, WebP',
    canSendWithoutText: 'Kann ohne Text gesendet werden',

    // Задачи
    noTasks: 'Keine Aufgaben im Projekt',
    createFirstTask: 'Erste Aufgabe erstellen',
    taskTitle: 'Aufgabentitel',
    taskDescription: 'Aufgabenbeschreibung',
    taskStatus: 'Status',
    taskPriority: 'Priorität',
    taskDeadline: 'Frist',
    addTask: 'Aufgabe hinzufügen',
    editTask: 'Aufgabe bearbeiten',
    deleteTask: 'Aufgabe löschen',

    // Документы
    noDocuments: 'Keine Dokumente im Projekt',
    documentsWillBeSaved: 'Dokumente werden automatisch gespeichert, wenn sie von der KI generiert werden',
    documentType: 'Dokumenttyp',
    documentTitle: 'Dokumenttitel',
    documentDate: 'Erstellungsdatum',
    downloadDocument: 'Dokument herunterladen',
    generatePDF: 'PDF generieren',
    sortByDate: 'Sortierung: nach Erstellungsdatum (neueste zuerst)',

    // Header
    appName: 'Stroika',
    viewLogs: 'Protokolle anzeigen',
    logs: 'Protokolle',
    apiConfigured: 'API konfiguriert',
    configureAPI: 'API konfigurieren',
    apiConfiguration: 'OpenAI API-Konfiguration',
    apiKey: 'API-Schlüssel',
    getKeyAt: 'Holen Sie Ihren Schlüssel bei',

    // ProjectList
    myProjects: 'Meine Projekte',
    newProject: 'Neues Projekt',
    noProjects: 'Keine Projekte',
    createFirstProject: 'Erstellen Sie Ihr erstes Renovierungs- oder Bauprojekt',
    createProject: 'Projekt erstellen',
    enterProjectName: 'Projektname eingeben',
    projectCreated: 'Projekt erstellt!',
    deleteProject: 'Projekt löschen',
    projectDeleted: 'Projekt gelöscht',
    projectName: 'Projektname',
    description: 'Beschreibung',
    noDescription: 'Keine Beschreibung',
    openProject: 'Projekt öffnen',

    // Статусы задач
    status: {
      todo: 'Zu erledigen',
      inProgress: 'In Bearbeitung',
      done: 'Erledigt',
      cancelled: 'Abgebrochen',
    },

    // Приоритеты задач
    priority: {
      low: 'Niedrig',
      medium: 'Mittel',
      high: 'Hoch',
      urgent: 'Dringend',
    },

    // Типы документов
    documentTypes: {
      invoice: 'Rechnung',
      report: 'Bericht',
      plan: 'Plan',
      estimate: 'Kostenvoranschlag',
      other: 'Andere',
    },
  },
}; 