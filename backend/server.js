import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import database connection
import { initializeDatabase, closeDatabase } from './database/connection.js';

// Import routes
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import taskRoutes from './routes/tasks.js';
import documentRoutes from './routes/documents.js';
import aiRoutes from './routes/ai.js';
import uploadRoutes from './routes/uploads.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8000;
const HOST = process.env.HOST || '0.0.0.0'; // Слушать на всех интерфейсах по умолчанию
const NODE_ENV = process.env.NODE_ENV || 'development';

console.log(`🌍 Запуск Stroika Backend v2.0 в режиме: ${NODE_ENV}`);

// Security middleware
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:", "*"],
      connectSrc: ["'self'", "https://api.openai.com"],
    },
  },
}));

// Rate limiting - более строгие лимиты для production
const createRateLimit = (windowMs, max, message) => rateLimit({
  windowMs,
  max,
  message: { error: message, code: 'RATE_LIMIT_EXCEEDED' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Общий лимит
app.use('/api/', createRateLimit(
  15 * 60 * 1000, // 15 минут
  NODE_ENV === 'production' ? 500 : 2000, // 500 для prod, 2000 для dev
  'Слишком много запросов с этого IP'
));

// Лимит для аутентификации
app.use('/api/auth/', createRateLimit(
  15 * 60 * 1000, // 15 минут
  NODE_ENV === 'production' ? 100 : 200, // 100 для prod, 200 для dev
  'Слишком много попыток входа'
));

// Лимит для AI запросов
app.use('/api/ai/', createRateLimit(
  60 * 1000, // 1 минута
  NODE_ENV === 'production' ? 20 : 100, // 20 для prod, 100 для dev
  'Слишком много AI запросов'
));

// CORS configuration for production domains
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      process.env.FRONTEND_URL || 'http://localhost:3000',
      'https://stroika.envops.com',
      'http://localhost:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3000'
    ];
    
    // В development режиме разрешаем все домены для отладки
    if (NODE_ENV === 'development') {
      callback(null, true);
      return;
    }
    
    // Разрешаем запросы без origin (например, мобильные приложения)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`❌ CORS заблокировал запрос с origin: ${origin}`);
      callback(new Error('Не разрешено CORS политикой'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Total-Count']
};

app.use(cors(corsOptions));



// Body parsing middleware
app.use(compression());
app.use(express.json({ 
  limit: NODE_ENV === 'production' ? '10mb' : '50mb',
  type: 'application/json'
}));
app.use(express.urlencoded({ 
  extended: true, 
  limit: NODE_ENV === 'production' ? '10mb' : '50mb'
}));

// Устанавливаем кодировку по умолчанию
app.use((req, res, next) => {
  res.charset = 'utf-8';
  next();
});

// Logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const { method, url, ip } = req;
    const { statusCode } = res;
    
    console.log(`${method} ${url} - ${statusCode} - ${duration}ms - ${ip}`);
  });
  
  next();
});

// Static files for uploaded content
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '1y', // Кэширование на 1 год
  etag: true,
  lastModified: true
}));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/uploads', uploadRoutes);

// Health check endpoint с расширенной информацией
app.get('/api/health', async (req, res) => {
  try {
    // Простая проверка базы данных
    const { query } = await import('./database/connection.js');
    await query('SELECT 1');
    
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: NODE_ENV,
      version: '2.0.0',
      database: 'Connected',
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100,
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024 * 100) / 100
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'ERROR',
      timestamp: new Date().toISOString(),
      error: 'Database connection failed',
      environment: NODE_ENV
    });
  }
});

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    name: 'Stroika Backend API',
    version: '2.0.0',
    description: 'Полностью переписанный backend для управления строительными проектами с AI интеграцией',
    endpoints: {
      auth: {
        'POST /api/auth/login': 'Вход в систему',
        'POST /api/auth/register': 'Регистрация пользователя',
        'GET /api/auth/me': 'Получить текущего пользователя',
        'POST /api/auth/logout': 'Выход из системы',
        'PATCH /api/auth/profile': 'Обновить профиль'
      },
      projects: {
        'GET /api/projects': 'Получить список проектов',
        'GET /api/projects/:id': 'Получить проект со всеми данными',
        'POST /api/projects': 'Создать новый проект',
        'PUT /api/projects/:id': 'Обновить проект',
        'DELETE /api/projects/:id': 'Удалить проект'
      },
      tasks: {
        'GET /api/tasks/project/:projectId': 'Получить задачи проекта',
        'GET /api/tasks/:taskId': 'Получить конкретную задачу',
        'POST /api/tasks/project/:projectId': 'Создать задачу',
        'PUT /api/tasks/:taskId': 'Обновить задачу',
        'DELETE /api/tasks/:taskId': 'Удалить задачу',
        'GET /api/tasks/project/:projectId/stats': 'Статистика задач',
        'PATCH /api/tasks/project/:projectId/bulk-update': 'Массовое обновление'
      },
      documents: {
        'GET /api/documents/project/:projectId': 'Получить документы проекта',
        'GET /api/documents/:documentId': 'Получить документ',
        'POST /api/documents/project/:projectId': 'Создать документ',
        'PUT /api/documents/:documentId': 'Обновить документ',
        'DELETE /api/documents/:documentId': 'Удалить документ',
        'GET /api/documents/:documentId/export': 'Экспорт документа',
        'GET /api/documents/search/:query': 'Поиск документов',
        'GET /api/documents/stats/overview': 'Статистика документов'
      },
      ai: {
        'GET /api/ai/session/:projectId': 'Получить AI сессию',
        'POST /api/ai/chat/:projectId': 'Отправить сообщение в AI чат',
        'GET /api/ai/chat/:projectId/history': 'История чата',
        'POST /api/ai/chat/:projectId/response': 'Сохранить ответ AI',
        'GET /api/ai/analytics': 'AI аналитика',
        'DELETE /api/ai/session/:sessionId/messages': 'Очистить историю'
      },
      uploads: {
        'POST /api/uploads/images/:projectId': 'Загрузить изображения',
        'POST /api/uploads/images/:projectId/base64': 'Загрузить base64 изображение',
        'GET /api/uploads/images/:filename': 'Получить изображение',
        'GET /api/uploads/thumbnails/:filename': 'Получить превью',
        'DELETE /api/uploads/images/:projectId/:imageId': 'Удалить изображение',
        'GET /api/uploads/images/:projectId/list': 'Список изображений'
      }
    },
    features: [
      'JWT аутентификация',
      'PostgreSQL с полнотекстовым поиском',
      'AI контекст с сохранением истории',
      'Загрузка и обработка изображений',
      'Управление документами',
      'Система задач',
      'Rate limiting',
      'Безопасность (Helmet, CORS)',
      'Валидация данных',
      'Транзакции базы данных',
      'Кэширование статических файлов',
      'Комплексная аналитика'
    ]
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('🚨 Ошибка приложения:', err);
  
  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      error: 'Файл слишком большой',
      message: `Максимальный размер файла: ${err.field === 'images' ? '10MB' : '50MB'}`,
      code: 'FILE_TOO_LARGE'
    });
  }
  
  if (err.code === 'LIMIT_FILE_COUNT') {
    return res.status(413).json({
      error: 'Слишком много файлов',
      message: 'Превышено максимальное количество файлов',
      code: 'TOO_MANY_FILES'
    });
  }



  // Database errors
  if (err.code === '23505') { // PostgreSQL unique violation
    return res.status(409).json({
      error: 'Конфликт данных',
      message: 'Запись с такими данными уже существует',
      code: 'DUPLICATE_ENTRY'
    });
  }

  if (err.code === '23503') { // PostgreSQL foreign key violation
    return res.status(400).json({
      error: 'Ошибка связи данных',
      message: 'Связанная запись не найдена',
      code: 'FOREIGN_KEY_ERROR'
    });
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Ошибка валидации',
      message: err.message,
      code: 'VALIDATION_ERROR'
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: 'Неверный токен',
      message: 'Токен авторизации недействителен',
      code: 'INVALID_TOKEN'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Токен истек',
      message: 'Требуется повторная авторизация',
      code: 'TOKEN_EXPIRED'
    });
  }

  // CORS errors
  if (err.message === 'Не разрешено CORS политикой') {
    return res.status(403).json({
      error: 'CORS ошибка',
      message: 'Доступ с этого домена не разрешен',
      code: 'CORS_ERROR'
    });
  }

  // Default error
  res.status(err.status || 500).json({
    error: 'Внутренняя ошибка сервера',
    message: NODE_ENV === 'development' ? err.message : 'Что-то пошло не так',
    code: 'INTERNAL_ERROR',
    ...(NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Маршрут не найден',
    message: `${req.method} ${req.originalUrl} не существует`,
    code: 'ROUTE_NOT_FOUND',
    suggestion: 'Проверьте URL или обратитесь к документации API: /api/docs'
  });
});

// Initialize database and start server
async function startServer() {
  try {
    // Инициализируем базу данных
    await initializeDatabase();
    console.log('✅ База данных PostgreSQL инициализирована');
    
    // Запускаем сервер на всех интерфейсах
    const server = app.listen(PORT, HOST, () => {
      console.log(`🚀 Stroika Backend v2.0 запущен на ${HOST}:${PORT}`);
      console.log(`📊 API доступно по адресу: http://${HOST}:${PORT}/api`);
      console.log(`🔍 Health check: http://${HOST}:${PORT}/api/health`);
      console.log(`📚 API документация: http://${HOST}:${PORT}/api/docs`);
      console.log(`🌍 Окружение: ${NODE_ENV}`);
      console.log(`💾 База данных: PostgreSQL`);
      console.log(`🤖 AI интеграция: Включена`);
      console.log(`📁 Загрузка файлов: Включена`);
    });

    // Graceful shutdown handlers
    const gracefulShutdown = (signal) => {
      console.log(`📴 Получен сигнал ${signal}, начинается graceful shutdown...`);
      
      server.close(async () => {
        console.log('🛑 HTTP сервер закрыт');
        
        try {
          await closeDatabase();
          console.log('✅ Graceful shutdown завершен');
          process.exit(0);
        } catch (error) {
          console.error('❌ Ошибка при закрытии базы данных:', error);
          process.exit(1);
        }
      });
      
      // Форсированное завершение через 30 секунд
      setTimeout(() => {
        console.error('❌ Принудительное завершение работы');
        process.exit(1);
      }, 30000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('❌ Uncaught Exception:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
      process.exit(1);
    });

  } catch (error) {
    console.error('❌ Критическая ошибка запуска сервера:', error);
    process.exit(1);
  }
}

// Start the server
startServer();
