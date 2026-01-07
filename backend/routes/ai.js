import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, transaction } from '../database/connection.js';
import { authenticateToken, checkProjectOwnership } from '../middleware/auth.js';
import { validate, validateUUID, chatSchema } from '../middleware/validation.js';

const router = express.Router();

// Все маршруты требуют аутентификации
router.use(authenticateToken);

// Получить AI сессию для проекта или создать новую
router.get('/session/:projectId', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const userId = req.user.userId;

    // Ищем существующую активную сессию
    let sessionResult = await query(`
      SELECT * FROM ai_sessions 
      WHERE project_id = $1 AND user_id = $2
      ORDER BY last_interaction DESC
      LIMIT 1
    `, [projectId, userId]);

    let session;

    if (sessionResult.rows.length === 0) {
      // Создаем новую сессию
      const createResult = await query(`
        INSERT INTO ai_sessions (id, user_id, project_id, session_type, context_data)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `, [
        uuidv4(),
        userId,
        projectId,
        'chat',
        JSON.stringify({
          conversations: [],
          projectContext: {},
          userPreferences: {},
          totalMessages: 0,
          lastTopics: []
        })
      ]);
      session = createResult.rows[0];
      console.log(`✅ Создана новая AI сессия для проекта ${projectId}`);
    } else {
      session = sessionResult.rows[0];
    }

    // Получаем последние сообщения для контекста
    const messagesResult = await query(`
      SELECT * FROM chat_messages 
      WHERE ai_session_id = $1 
      ORDER BY timestamp DESC 
      LIMIT 20
    `, [session.id]);

    res.json({
      sessionId: session.id,
      sessionType: session.session_type,
      contextData: session.context_data,
      lastInteraction: session.last_interaction,
      recentMessages: messagesResult.rows.reverse() // Обращаем обратно для хронологического порядка
    });

  } catch (error) {
    console.error('Ошибка получения AI сессии:', error);
    res.status(500).json({
      error: 'Ошибка при получении AI сессии',
      code: 'SERVER_ERROR'
    });
  }
});

// Отправить сообщение в AI чат с сохранением контекста
router.post('/chat/:projectId', validateUUID('projectId'), checkProjectOwnership, validate(chatSchema.message), async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const userId = req.user.userId;
    const { content, images, audioUrl } = req.body;

    const result = await transaction(async (client) => {
      // Получаем или создаем AI сессию
      let sessionResult = await client.query(`
        SELECT * FROM ai_sessions 
        WHERE project_id = $1 AND user_id = $2
        ORDER BY last_interaction DESC
        LIMIT 1
      `, [projectId, userId]);

      let session;
      if (sessionResult.rows.length === 0) {
        // Создаем новую сессию
        const createResult = await client.query(`
          INSERT INTO ai_sessions (id, user_id, project_id, session_type, context_data)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING *
        `, [
          uuidv4(),
          userId,
          projectId,
          'chat',
          JSON.stringify({
            conversations: [],
            projectContext: {},
            userPreferences: {},
            totalMessages: 0,
            lastTopics: []
          })
        ]);
        session = createResult.rows[0];
      } else {
        session = sessionResult.rows[0];
      }

      // Сохраняем сообщение пользователя
      const userMessageResult = await client.query(`
        INSERT INTO chat_messages (id, project_id, ai_session_id, role, content, images, audio_url)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `, [
        uuidv4(),
        projectId,
        session.id,
        'user',
        content,
        JSON.stringify(images || []),
        audioUrl
      ]);

      // Обновляем контекст AI сессии
      const currentContext = session.context_data || {};
      const updatedContext = {
        ...currentContext,
        totalMessages: (currentContext.totalMessages || 0) + 1,
        lastUserMessage: content,
        lastInteraction: new Date().toISOString(),
        conversations: [
          ...(currentContext.conversations || []).slice(-10), // Храним последние 10 разговоров
          {
            userMessage: content,
            timestamp: userMessageResult.rows[0].timestamp,
            hasImages: !!(images && images.length > 0),
            hasAudio: !!audioUrl
          }
        ]
      };

      // Обновляем сессию
      await client.query(`
        UPDATE ai_sessions 
        SET context_data = $1, last_interaction = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [JSON.stringify(updatedContext), session.id]);

      // Логируем AI запрос
      await client.query(`
        INSERT INTO ai_request_logs (id, user_id, project_id, ai_session_id, request_type, created_at)
        VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
      `, [uuidv4(), userId, projectId, session.id, 'chat']);

      return {
        userMessage: userMessageResult.rows[0],
        sessionId: session.id,
        contextData: updatedContext
      };
    });

    console.log(`✅ Сохранено сообщение пользователя в AI чат проекта ${projectId}`);

    res.status(201).json({
      message: 'Сообщение сохранено',
      userMessage: {
        id: result.userMessage.id,
        role: result.userMessage.role,
        content: result.userMessage.content,
        timestamp: result.userMessage.timestamp,
        images: result.userMessage.images || [],
        audioUrl: result.userMessage.audio_url
      },
      sessionId: result.sessionId,
      contextSummary: {
        totalMessages: result.contextData.totalMessages,
        hasHistory: result.contextData.conversations.length > 0
      }
    });

  } catch (error) {
    console.error('Ошибка отправки сообщения в AI чат:', error);
    res.status(500).json({
      error: 'Ошибка при отправке сообщения',
      code: 'SERVER_ERROR'
    });
  }
});

// Обновление изображений в сообщении чата
router.put('/chat/message/:messageId/images', validateUUID('messageId'), async (req, res) => {
  try {
    const messageId = req.params.messageId;
    const { images } = req.body;

    console.log(`🔄 Обновление изображений для сообщения ${messageId}:`, images);

    if (!images || !Array.isArray(images)) {
      console.log('❌ Ошибка: массив изображений не предоставлен');
      return res.status(400).json({ 
        error: 'Массив изображений обязателен',
        code: 'MISSING_IMAGES'
      });
    }

    console.log(`🔍 Поиск сообщения ${messageId} в базе данных...`);
    
    // Проверяем, что сообщение существует и принадлежит пользователю через проект
    const messageResult = await query(`
      SELECT cm.*, p.user_id 
      FROM chat_messages cm
      JOIN projects p ON cm.project_id = p.id
      WHERE cm.id = $1
    `, [messageId]);

    console.log(`📊 Результат поиска сообщения:`, {
      found: messageResult.rows.length > 0,
      messageId,
      userId: req.user?.userId
    });

    if (messageResult.rows.length === 0) {
      console.log(`❌ Сообщение ${messageId} не найдено в базе данных`);
      return res.status(404).json({ 
        error: 'Сообщение не найдено',
        code: 'MESSAGE_NOT_FOUND'
      });
    }

    const message = messageResult.rows[0];
    console.log(`🔐 Проверка доступа: сообщение принадлежит пользователю ${message.user_id}, запрос от ${req.user.userId}`);
    
    if (message.user_id !== req.user.userId) {
      console.log(`❌ Нет доступа к сообщению ${messageId}`);
      return res.status(403).json({ 
        error: 'Нет доступа к этому сообщению',
        code: 'ACCESS_DENIED'
      });
    }

    console.log(`💾 Обновляем изображения в базе данных для сообщения ${messageId}...`);
    
    // Обновляем изображения в сообщении
    await query(`
      UPDATE chat_messages 
      SET images = $1
      WHERE id = $2
    `, [JSON.stringify(images), messageId]);

    console.log(`✅ Изображения успешно обновлены в базе данных для сообщения ${messageId}`);

    console.log(`✅ Обновлены изображения для сообщения ${messageId}`);

    res.json({
      success: true,
      message: 'Изображения сообщения обновлены',
      messageId,
      images
    });

  } catch (error) {
    console.error('Ошибка обновления изображений сообщения:', error);
    res.status(500).json({
      error: 'Ошибка при обновлении изображений сообщения',
      code: 'SERVER_ERROR'
    });
  }
});

// Получить историю чата с AI для проекта
router.get('/chat/:projectId/history', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { limit = 50, offset = 0 } = req.query;

    const messagesResult = await query(`
      SELECT cm.*, ai.session_type, ai.context_data
      FROM chat_messages cm
      LEFT JOIN ai_sessions ai ON cm.ai_session_id = ai.id
      WHERE cm.project_id = $1
      ORDER BY cm.timestamp ASC
      LIMIT $2 OFFSET $3
    `, [projectId, parseInt(limit), parseInt(offset)]);

    const messages = messagesResult.rows.map(msg => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
      images: typeof msg.images === 'string' ? JSON.parse(msg.images) : (msg.images || []),
      audioUrl: msg.audio_url,
      sessionType: msg.session_type,
      metadata: typeof msg.metadata === 'string' ? JSON.parse(msg.metadata) : (msg.metadata || {})
    }));

    console.log(`✅ Загружена история чата для проекта ${projectId} (${messages.length} сообщений)`);

    res.json({
      messages,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: messages.length
      }
    });

  } catch (error) {
    console.error('Ошибка получения истории чата:', error);
    res.status(500).json({
      error: 'Ошибка при получении истории чата',
      code: 'SERVER_ERROR'
    });
  }
});

// Сохранить ответ AI
router.post('/chat/:projectId/response', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const userId = req.user.userId;
    const { content, metadata, sessionId } = req.body;

    console.log(`🔄 [DEBUG] Получен запрос на сохранение AI ответа:`, {
      projectId,
      userId,
      sessionId,
      contentLength: content?.length || 0,
      hasMetadata: !!metadata,
      requestBody: { content: content?.substring(0, 100) + '...', metadata, sessionId }
    });

    if (!content || !sessionId) {
      console.log(`❌ [DEBUG] Отсутствуют обязательные поля: content=${!!content}, sessionId=${!!sessionId}`);
      return res.status(400).json({
        error: 'Контент и ID сессии обязательны',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    console.log(`🔄 Сохраняем ответ AI для проекта ${projectId}, sessionId: ${sessionId}, content length: ${content.length}`);
    
    const result = await transaction(async (client) => {
      console.log(`🔄 [DEBUG] Начинаем транзакцию для сохранения AI ответа`);
      
      // Проверяем, что сессия существует
      console.log(`🔄 [DEBUG] Проверяем существование AI сессии: ${sessionId}`);
      const sessionCheck = await client.query(
        'SELECT id, user_id, project_id FROM ai_sessions WHERE id = $1',
        [sessionId]
      );
      
      if (sessionCheck.rows.length === 0) {
        console.log(`❌ [DEBUG] AI сессия не найдена: ${sessionId}`);
        throw new Error(`AI сессия с ID ${sessionId} не найдена`);
      }
      
      const session = sessionCheck.rows[0];
      console.log(`✅ [DEBUG] AI сессия найдена:`, { 
        sessionId: session.id, 
        sessionUserId: session.user_id, 
        sessionProjectId: session.project_id,
        requestUserId: userId,
        requestProjectId: projectId
      });

      // Дополнительная проверка владения сессией (приводим userId к числу для сравнения)
      const userIdInt = parseInt(userId, 10);
      if (session.user_id !== userIdInt || session.project_id !== projectId) {
        console.log(`❌ [DEBUG] Несоответствие владения сессией:`, {
          sessionUserId: session.user_id,
          sessionUserIdType: typeof session.user_id,
          requestUserId: userId,
          requestUserIdType: typeof userId,
          requestUserIdInt: userIdInt,
          sessionProjectId: session.project_id,
          requestProjectId: projectId,
          userIdMatch: session.user_id === userIdInt,
          projectIdMatch: session.project_id === projectId
        });
        throw new Error(`Нет доступа к AI сессии ${sessionId}`);
      }
      
      // Сохраняем ответ AI
      console.log(`🔄 [DEBUG] Сохраняем AI сообщение в chat_messages`);
      const messageId = uuidv4();
      console.log(`🔄 [DEBUG] Генерируем ID сообщения: ${messageId}`);
      
      const aiResponseResult = await client.query(`
        INSERT INTO chat_messages (id, project_id, ai_session_id, role, content, metadata)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `, [
        messageId,
        projectId,
        sessionId,
        'assistant',
        content,
        JSON.stringify(metadata || {})
      ]);

      console.log(`✅ [DEBUG] AI ответ сохранен в БД с ID: ${aiResponseResult.rows[0].id}`);

      // Обновляем контекст AI сессии
      console.log(`🔄 [DEBUG] Обновляем контекст AI сессии`);
      const sessionResult = await client.query(
        'SELECT context_data FROM ai_sessions WHERE id = $1',
        [sessionId]
      );

      if (sessionResult.rows.length > 0) {
        const currentContext = sessionResult.rows[0].context_data || {};
        const updatedContext = {
          ...currentContext,
          totalMessages: (currentContext.totalMessages || 0) + 1,
          lastAiResponse: content.substring(0, 100), // Первые 100 символов для краткого обзора
          lastInteraction: new Date().toISOString(),
          conversations: [
            ...(currentContext.conversations || []).slice(-10),
            {
              aiResponse: content.substring(0, 200),
              timestamp: aiResponseResult.rows[0].timestamp,
              responseLength: content.length,
              hasMetadata: !!(metadata && Object.keys(metadata).length > 0)
            }
          ]
        };

        await client.query(`
          UPDATE ai_sessions 
          SET context_data = $1, last_interaction = CURRENT_TIMESTAMP
          WHERE id = $2
        `, [JSON.stringify(updatedContext), sessionId]);
        
        console.log(`✅ [DEBUG] Контекст AI сессии обновлен`);
      }

      // Попытка обновить логи AI запросов (не критично, если не получится)
      try {
        console.log(`🔄 [DEBUG] Обновляем ai_request_logs`);
        const updateResult = await client.query(`
          UPDATE ai_request_logs 
          SET success = true, response_time = $1
          WHERE id = (
            SELECT id FROM ai_request_logs 
            WHERE ai_session_id = $2 AND created_at > CURRENT_TIMESTAMP - INTERVAL '5 minutes'
            ORDER BY created_at DESC
            LIMIT 1
          )
        `, [metadata?.responseTime || 0, sessionId]);
        console.log(`✅ [DEBUG] ai_request_logs обновлены (${updateResult.rowCount} строк)`);
      } catch (logError) {
        console.log(`⚠️ [DEBUG] Ошибка обновления ai_request_logs (не критично):`, logError.message);
      }

      console.log(`✅ [DEBUG] Транзакция завершена успешно`);
      return aiResponseResult.rows[0];
    });

    console.log(`✅ Сохранен ответ AI для проекта ${projectId} (${content.length} символов)`);

    res.status(201).json({
      message: 'Ответ AI сохранен',
      aiMessage: {
        id: result.id,
        role: result.role,
        content: result.content,
        timestamp: result.timestamp,
        metadata: result.metadata || {}
      }
    });

  } catch (error) {
    console.error('❌ [ERROR] Ошибка сохранения ответа AI:', {
      message: error.message,
      stack: error.stack,
      projectId: req.params.projectId,
      sessionId: req.body?.sessionId
    });
    res.status(500).json({
      error: 'Ошибка при сохранении ответа AI',
      code: 'SERVER_ERROR',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Получить AI аналитику для пользователя
router.get('/analytics', async (req, res) => {
  try {
    const userId = req.user.userId;

    const analyticsResult = await query(`
      SELECT 
        COUNT(DISTINCT ai.id) as total_sessions,
        COUNT(DISTINCT ai.project_id) as projects_with_ai,
        COUNT(DISTINCT cm.id) as total_messages,
        COUNT(DISTINCT CASE WHEN cm.role = 'user' THEN cm.id END) as user_messages,
        COUNT(DISTINCT CASE WHEN cm.role = 'assistant' THEN cm.id END) as ai_responses,
        AVG(logs.response_time) as avg_response_time,
        SUM(logs.tokens_used) as total_tokens_used,
        MAX(ai.last_interaction) as last_ai_interaction
      FROM ai_sessions ai
      LEFT JOIN chat_messages cm ON ai.id = cm.ai_session_id
      LEFT JOIN ai_request_logs logs ON ai.id = logs.ai_session_id
      WHERE ai.user_id = $1
    `, [userId]);

    const stats = analyticsResult.rows[0];

    console.log(`✅ Загружена AI аналитика для пользователя ${req.user.username}`);

    res.json({
      analytics: {
        totalSessions: parseInt(stats.total_sessions) || 0,
        projectsWithAI: parseInt(stats.projects_with_ai) || 0,
        totalMessages: parseInt(stats.total_messages) || 0,
        userMessages: parseInt(stats.user_messages) || 0,
        aiResponses: parseInt(stats.ai_responses) || 0,
        avgResponseTime: parseFloat(stats.avg_response_time) || 0,
        totalTokensUsed: parseInt(stats.total_tokens_used) || 0,
        lastAIInteraction: stats.last_ai_interaction
      }
    });

  } catch (error) {
    console.error('Ошибка получения AI аналитики:', error);
    res.status(500).json({
      error: 'Ошибка при получении AI аналитики',
      code: 'SERVER_ERROR'
    });
  }
});

// Очистить историю AI сессии (но сохранить контекст)
router.delete('/session/:sessionId/messages', validateUUID('sessionId'), async (req, res) => {
  try {
    const sessionId = req.params.sessionId;
    const userId = req.user.userId;

    // Проверяем, что сессия принадлежит пользователю
    const sessionCheck = await query(
      'SELECT id FROM ai_sessions WHERE id = $1 AND user_id = $2',
      [sessionId, userId]
    );

    if (sessionCheck.rows.length === 0) {
      return res.status(404).json({
        error: 'AI сессия не найдена',
        code: 'SESSION_NOT_FOUND'
      });
    }

    // Удаляем сообщения, но оставляем сессию
    await query(
      'DELETE FROM chat_messages WHERE ai_session_id = $1',
      [sessionId]
    );

    // Сбрасываем контекст сессии
    await query(`
      UPDATE ai_sessions 
      SET context_data = $1, last_interaction = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [
      JSON.stringify({
        conversations: [],
        projectContext: {},
        userPreferences: {},
        totalMessages: 0,
        lastTopics: [],
        clearedAt: new Date().toISOString()
      }),
      sessionId
    ]);

    console.log(`✅ Очищена история AI сессии ${sessionId}`);

    res.json({
      message: 'История AI сессии очищена',
      code: 'SESSION_CLEARED'
    });

  } catch (error) {
    console.error('Ошибка очистки AI сессии:', error);
    res.status(500).json({
      error: 'Ошибка при очистке AI сессии',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;
