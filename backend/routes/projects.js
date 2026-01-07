import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, transaction } from '../database/connection.js';
import { authenticateToken, checkProjectOwnership } from '../middleware/auth.js';
import { validate, validateUUID, validatePagination, projectSchema } from '../middleware/validation.js';

const router = express.Router();

// Все маршруты требуют аутентификации
router.use(authenticateToken);

// Получить все проекты пользователя с пагинацией
router.get('/', validatePagination, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { limit, offset } = req.pagination;
    const { status, search } = req.query;

    // Строим запрос с фильтрами
    let whereClause = 'WHERE p.user_id = $1';
    let params = [userId];
    let paramCount = 1;

    if (status) {
      paramCount++;
      whereClause += ` AND p.status = $${paramCount}`;
      params.push(status);
    }

    if (search) {
      paramCount++;
      whereClause += ` AND (p.name ILIKE $${paramCount} OR p.description ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    // Получаем проекты с подсчетом связанных данных
    const projectsResult = await query(`
      SELECT 
        p.*,
        COUNT(DISTINCT t.id) as tasks_count,
        COUNT(DISTINCT CASE WHEN t.status = 'completed' THEN t.id END) as completed_tasks_count,
        COUNT(DISTINCT i.id) as images_count,
        COUNT(DISTINCT d.id) as documents_count,
        COUNT(DISTINCT cm.id) as messages_count,
        MAX(cm.timestamp) as last_activity
      FROM projects p
      LEFT JOIN tasks t ON p.id = t.project_id
      LEFT JOIN project_images i ON p.id = i.project_id
      LEFT JOIN project_documents d ON p.id = d.project_id
      LEFT JOIN chat_messages cm ON p.id = cm.project_id
      ${whereClause}
      GROUP BY p.id, p.name, p.description, p.location, p.budget, p.status, p.created_at, p.updated_at, p.user_id
      ORDER BY p.updated_at DESC
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]);

    // Получаем общее количество для пагинации
    const countResult = await query(`
      SELECT COUNT(DISTINCT p.id) as total
      FROM projects p
      ${whereClause}
    `, params);

    const projects = projectsResult.rows.map(project => ({
      id: project.id,
      name: project.name,
      description: project.description,
      location: project.location,
      budget: project.budget,
      status: project.status,
      createdAt: project.created_at,
      updatedAt: project.updated_at,
      stats: {
        tasksCount: parseInt(project.tasks_count),
        completedTasksCount: parseInt(project.completed_tasks_count),
        imagesCount: parseInt(project.images_count),
        documentsCount: parseInt(project.documents_count),
        messagesCount: parseInt(project.messages_count),
        lastActivity: project.last_activity
      }
    }));

    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / limit);

    console.log(`✅ Загружено ${projects.length} проектов для пользователя ${req.user.username}`);

    res.json({
      projects,
      pagination: {
        page: req.pagination.page,
        limit,
        total,
        totalPages,
        hasNext: req.pagination.page < totalPages,
        hasPrev: req.pagination.page > 1
      }
    });

  } catch (error) {
    console.error('Ошибка получения проектов:', error);
    res.status(500).json({
      error: 'Ошибка при получении проектов',
      code: 'SERVER_ERROR'
    });
  }
});

// Получить конкретный проект со всеми связанными данными
router.get('/:id', validateUUID('id'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.id;

    // Получаем основную информацию о проекте
    const projectResult = await query(
      'SELECT * FROM projects WHERE id = $1',
      [projectId]
    );

    const project = projectResult.rows[0];

    // Получаем все связанные данные параллельно
    const [tasksResult, messagesResult, imagesResult, documentsResult, aiSessionResult] = await Promise.all([
      query(`
        SELECT * FROM tasks 
        WHERE project_id = $1 
        ORDER BY created_at DESC
      `, [projectId]),
      
      query(`
        SELECT cm.*, ai.session_type
        FROM chat_messages cm
        LEFT JOIN ai_sessions ai ON cm.ai_session_id = ai.id
        WHERE cm.project_id = $1 
        ORDER BY cm.timestamp ASC
      `, [projectId]),
      
      query(`
        SELECT * FROM project_images 
        WHERE project_id = $1 
        ORDER BY uploaded_at DESC
      `, [projectId]),
      
      query(`
        SELECT * FROM project_documents 
        WHERE project_id = $1 
        ORDER BY created_at DESC
      `, [projectId]),
      
      query(`
        SELECT * FROM ai_sessions 
        WHERE project_id = $1 
        ORDER BY last_interaction DESC
        LIMIT 1
      `, [projectId])
    ]);

    // Форматируем данные согласно типам frontend
    const fullProject = {
      id: project.id,
      name: project.name,
      description: project.description,
      location: project.location,
      budget: project.budget,
      status: project.status,
      createdAt: project.created_at,
      updatedAt: project.updated_at,
      
      tasks: tasksResult.rows.map(task => ({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        images: task.images || [],
        audioUrl: task.audio_url,
        completedAt: task.completed_at,
        createdAt: task.created_at,
        updatedAt: task.updated_at
      })),
      
      chatHistory: messagesResult.rows.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        images: typeof msg.images === 'string' ? JSON.parse(msg.images) : (msg.images || []),
        audioUrl: msg.audio_url,
        metadata: {
          sessionType: msg.session_type,
          ...(typeof msg.metadata === 'string' ? JSON.parse(msg.metadata) : (msg.metadata || {}))
        }
      })),
      
      images: imagesResult.rows.map(img => ({
        id: img.id,
        url: img.url,
        filename: img.filename,
        uploadedAt: img.uploaded_at,
        description: img.description
      })),
      
      documents: documentsResult.rows.map(doc => ({
        id: doc.id,
        title: doc.title,
        content: doc.content,
        type: doc.type,
        filename: doc.filename,
        createdAt: doc.created_at,
        description: doc.description,
        generatedFrom: doc.generated_from
      })),
      
      // Добавляем AI контекст для frontend
      aiContext: aiSessionResult.rows[0] ? {
        sessionId: aiSessionResult.rows[0].id,
        sessionType: aiSessionResult.rows[0].session_type,
        lastInteraction: aiSessionResult.rows[0].last_interaction,
        contextData: aiSessionResult.rows[0].context_data
      } : null
    };

    console.log(`✅ Загружен проект ${project.name} со всеми данными`);

    res.json(fullProject);

  } catch (error) {
    console.error('Ошибка получения проекта:', error);
    res.status(500).json({
      error: 'Ошибка при получении проекта',
      code: 'SERVER_ERROR'
    });
  }
});

// Создать новый проект
router.post('/', validate(projectSchema.create), async (req, res) => {
  try {
    const userId = req.user.userId;
    const { name, description, location, budget } = req.body;

    const result = await transaction(async (client) => {
      // Создаем проект
      const projectResult = await client.query(`
        INSERT INTO projects (id, user_id, name, description, location, budget)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `, [uuidv4(), userId, name, description || '', location, budget]);

      const project = projectResult.rows[0];

      // Создаем базовую AI сессию для проекта
      const aiSessionResult = await client.query(`
        INSERT INTO ai_sessions (id, user_id, project_id, session_type, context_data)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
      `, [
        uuidv4(),
        userId,
        project.id,
        'chat',
        JSON.stringify({
          projectName: name,
          projectDescription: description,
          conversations: [],
          preferences: {}
        })
      ]);

      return {
        project,
        aiSessionId: aiSessionResult.rows[0].id
      };
    });

    const newProject = {
      id: result.project.id,
      name: result.project.name,
      description: result.project.description,
      location: result.project.location,
      budget: result.project.budget,
      status: result.project.status,
      createdAt: result.project.created_at,
      updatedAt: result.project.updated_at,
      tasks: [],
      chatHistory: [],
      images: [],
      documents: [],
      aiContext: {
        sessionId: result.aiSessionId,
        sessionType: 'chat',
        lastInteraction: result.project.created_at,
        contextData: {}
      }
    };

    console.log(`✅ Создан проект "${name}" (ID: ${result.project.id}) с AI сессией`);

    res.status(201).json(newProject);

  } catch (error) {
    console.error('Ошибка создания проекта:', error);
    res.status(500).json({
      error: 'Ошибка при создании проекта',
      code: 'SERVER_ERROR'
    });
  }
});

// Обновить проект
router.put('/:id', validateUUID('id'), checkProjectOwnership, validate(projectSchema.update), async (req, res) => {
  try {
    const projectId = req.params.id;
    const { name, description, location, budget, status } = req.body;

    const result = await query(`
      UPDATE projects 
      SET name = COALESCE($1, name),
          description = COALESCE($2, description),
          location = COALESCE($3, location),
          budget = COALESCE($4, budget),
          status = COALESCE($5, status),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $6
      RETURNING *
    `, [name, description, location, budget, status, projectId]);

    const updatedProject = result.rows[0];

    console.log(`✅ Обновлен проект "${updatedProject.name}" (ID: ${projectId})`);

    res.json({
      id: updatedProject.id,
      name: updatedProject.name,
      description: updatedProject.description,
      location: updatedProject.location,
      budget: updatedProject.budget,
      status: updatedProject.status,
      createdAt: updatedProject.created_at,
      updatedAt: updatedProject.updated_at
    });

  } catch (error) {
    console.error('Ошибка обновления проекта:', error);
    res.status(500).json({
      error: 'Ошибка при обновлении проекта',
      code: 'SERVER_ERROR'
    });
  }
});

// Удалить проект
router.delete('/:id', validateUUID('id'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.id;

    await query('DELETE FROM projects WHERE id = $1', [projectId]);

    console.log(`✅ Удален проект (ID: ${projectId})`);

    res.json({
      message: 'Проект успешно удален',
      code: 'PROJECT_DELETED'
    });

  } catch (error) {
    console.error('Ошибка удаления проекта:', error);
    res.status(500).json({
      error: 'Ошибка при удалении проекта',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;
