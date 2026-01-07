import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, transaction } from '../database/connection.js';
import { authenticateToken, checkProjectOwnership } from '../middleware/auth.js';
import { validate, validateUUID, taskSchema } from '../middleware/validation.js';

const router = express.Router();

// Все маршруты требуют аутентификации
router.use(authenticateToken);

// Получить все задачи проекта
router.get('/project/:projectId', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { status, priority } = req.query;

    let whereClause = 'WHERE project_id = $1';
    let params = [projectId];
    let paramCount = 1;

    if (status) {
      paramCount++;
      whereClause += ` AND status = $${paramCount}`;
      params.push(status);
    }

    if (priority) {
      paramCount++;
      whereClause += ` AND priority = $${paramCount}`;
      params.push(priority);
    }

    const tasksResult = await query(`
      SELECT * FROM tasks 
      ${whereClause}
      ORDER BY 
        CASE priority 
          WHEN 'high' THEN 1 
          WHEN 'medium' THEN 2 
          WHEN 'low' THEN 3 
        END,
        created_at DESC
    `, params);

    const tasks = tasksResult.rows.map(task => ({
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
    }));

    console.log(`✅ Загружено ${tasks.length} задач для проекта ${projectId}`);

    res.json({ tasks });

  } catch (error) {
    console.error('Ошибка получения задач:', error);
    res.status(500).json({
      error: 'Ошибка при получении задач',
      code: 'SERVER_ERROR'
    });
  }
});

// Получить конкретную задачу
router.get('/:taskId', validateUUID('taskId'), async (req, res) => {
  try {
    const taskId = req.params.taskId;
    const userId = req.user.userId;

    // Проверяем, что задача принадлежит проекту пользователя
    const taskResult = await query(`
      SELECT t.*, p.user_id 
      FROM tasks t
      INNER JOIN projects p ON t.project_id = p.id
      WHERE t.id = $1 AND p.user_id = $2
    `, [taskId, userId]);

    if (taskResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Задача не найдена',
        code: 'TASK_NOT_FOUND'
      });
    }

    const task = taskResult.rows[0];

    res.json({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      images: task.images || [],
      audioUrl: task.audio_url,
      completedAt: task.completed_at,
      createdAt: task.created_at,
      updatedAt: task.updated_at,
      projectId: task.project_id
    });

  } catch (error) {
    console.error('Ошибка получения задачи:', error);
    res.status(500).json({
      error: 'Ошибка при получении задачи',
      code: 'SERVER_ERROR'
    });
  }
});

// Создать новую задачу
router.post('/project/:projectId', validateUUID('projectId'), checkProjectOwnership, validate(taskSchema.create), async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { title, description, priority, images, audioUrl } = req.body;

    const result = await query(`
      INSERT INTO tasks (id, project_id, title, description, priority, images, audio_url)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [
      uuidv4(),
      projectId,
      title,
      description || '',
      priority || 'medium',
      JSON.stringify(images || []),
      audioUrl
    ]);

    const newTask = result.rows[0];

    // Обновляем время изменения проекта
    await query(
      'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [projectId]
    );

    console.log(`✅ Создана задача "${title}" в проекте ${projectId}`);

    res.status(201).json({
      id: newTask.id,
      title: newTask.title,
      description: newTask.description,
      status: newTask.status,
      priority: newTask.priority,
      images: newTask.images || [],
      audioUrl: newTask.audio_url,
      completedAt: newTask.completed_at,
      createdAt: newTask.created_at,
      updatedAt: newTask.updated_at
    });

  } catch (error) {
    console.error('Ошибка создания задачи:', error);
    res.status(500).json({
      error: 'Ошибка при создании задачи',
      code: 'SERVER_ERROR'
    });
  }
});

// Обновить задачу
router.put('/:taskId', validateUUID('taskId'), validate(taskSchema.update), async (req, res) => {
  try {
    const taskId = req.params.taskId;
    const userId = req.user.userId;
    const { title, description, status, priority, images, audioUrl } = req.body;

    // Проверяем доступ к задаче через проект
    const accessCheck = await query(`
      SELECT t.project_id 
      FROM tasks t
      INNER JOIN projects p ON t.project_id = p.id
      WHERE t.id = $1 AND p.user_id = $2
    `, [taskId, userId]);

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({
        error: 'Задача не найдена',
        code: 'TASK_NOT_FOUND'
      });
    }

    const projectId = accessCheck.rows[0].project_id;

    // Обновляем задачу в транзакции
    const result = await transaction(async (client) => {
      // Если статус меняется на completed, устанавливаем completed_at
      const completedAt = status === 'completed' ? 'CURRENT_TIMESTAMP' : 
                         status && status !== 'completed' ? 'NULL' : 
                         'completed_at';

      const taskResult = await client.query(`
        UPDATE tasks 
        SET title = COALESCE($1, title),
            description = COALESCE($2, description),
            status = COALESCE($3, status),
            priority = COALESCE($4, priority),
            images = COALESCE($5, images),
            audio_url = COALESCE($6, audio_url),
            completed_at = ${completedAt},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $7
        RETURNING *
      `, [
        title,
        description,
        status,
        priority,
        images ? JSON.stringify(images) : null,
        audioUrl,
        taskId
      ]);

      // Обновляем время изменения проекта
      await client.query(
        'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [projectId]
      );

      return taskResult.rows[0];
    });

    console.log(`✅ Обновлена задача "${result.title}" (ID: ${taskId})`);

    res.json({
      id: result.id,
      title: result.title,
      description: result.description,
      status: result.status,
      priority: result.priority,
      images: result.images || [],
      audioUrl: result.audio_url,
      completedAt: result.completed_at,
      createdAt: result.created_at,
      updatedAt: result.updated_at
    });

  } catch (error) {
    console.error('Ошибка обновления задачи:', error);
    res.status(500).json({
      error: 'Ошибка при обновлении задачи',
      code: 'SERVER_ERROR'
    });
  }
});

// Удалить задачу
router.delete('/:taskId', validateUUID('taskId'), async (req, res) => {
  try {
    const taskId = req.params.taskId;
    const userId = req.user.userId;

    // Проверяем доступ и получаем project_id
    const accessCheck = await query(`
      SELECT t.project_id, t.title
      FROM tasks t
      INNER JOIN projects p ON t.project_id = p.id
      WHERE t.id = $1 AND p.user_id = $2
    `, [taskId, userId]);

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({
        error: 'Задача не найдена',
        code: 'TASK_NOT_FOUND'
      });
    }

    const { project_id: projectId, title } = accessCheck.rows[0];

    await transaction(async (client) => {
      // Удаляем задачу
      await client.query('DELETE FROM tasks WHERE id = $1', [taskId]);

      // Обновляем время изменения проекта
      await client.query(
        'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [projectId]
      );
    });

    console.log(`✅ Удалена задача "${title}" (ID: ${taskId})`);

    res.json({
      message: 'Задача успешно удалена',
      code: 'TASK_DELETED'
    });

  } catch (error) {
    console.error('Ошибка удаления задачи:', error);
    res.status(500).json({
      error: 'Ошибка при удалении задачи',
      code: 'SERVER_ERROR'
    });
  }
});

// Получить статистику задач по проекту
router.get('/project/:projectId/stats', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;

    const statsResult = await query(`
      SELECT 
        COUNT(*) as total_tasks,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_tasks,
        COUNT(CASE WHEN status = 'in-progress' THEN 1 END) as in_progress_tasks,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_tasks,
        COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority_tasks,
        COUNT(CASE WHEN priority = 'medium' THEN 1 END) as medium_priority_tasks,
        COUNT(CASE WHEN priority = 'low' THEN 1 END) as low_priority_tasks,
        AVG(CASE 
          WHEN status = 'completed' AND completed_at IS NOT NULL AND created_at IS NOT NULL 
          THEN EXTRACT(EPOCH FROM (completed_at - created_at))/86400.0 
        END) as avg_completion_days
      FROM tasks 
      WHERE project_id = $1
    `, [projectId]);

    const stats = statsResult.rows[0];

    res.json({
      stats: {
        totalTasks: parseInt(stats.total_tasks),
        pendingTasks: parseInt(stats.pending_tasks),
        inProgressTasks: parseInt(stats.in_progress_tasks),
        completedTasks: parseInt(stats.completed_tasks),
        highPriorityTasks: parseInt(stats.high_priority_tasks),
        mediumPriorityTasks: parseInt(stats.medium_priority_tasks),
        lowPriorityTasks: parseInt(stats.low_priority_tasks),
        avgCompletionDays: parseFloat(stats.avg_completion_days) || 0,
        completionRate: stats.total_tasks > 0 
          ? Math.round((stats.completed_tasks / stats.total_tasks) * 100) 
          : 0
      }
    });

  } catch (error) {
    console.error('Ошибка получения статистики задач:', error);
    res.status(500).json({
      error: 'Ошибка при получении статистики задач',
      code: 'SERVER_ERROR'
    });
  }
});

// Массовое обновление статуса задач
router.patch('/project/:projectId/bulk-update', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { taskIds, status, priority } = req.body;

    if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      return res.status(400).json({
        error: 'Список ID задач обязателен',
        code: 'MISSING_TASK_IDS'
      });
    }

    if (!status && !priority) {
      return res.status(400).json({
        error: 'Необходимо указать статус или приоритет для обновления',
        code: 'MISSING_UPDATE_FIELDS'
      });
    }

    const result = await transaction(async (client) => {
      let updateFields = [];
      let params = [];
      let paramCount = 0;

      if (status) {
        paramCount++;
        updateFields.push(`status = $${paramCount}`);
        params.push(status);

        if (status === 'completed') {
          paramCount++;
          updateFields.push(`completed_at = $${paramCount}`);
          params.push(new Date());
        } else if (status !== 'completed') {
          updateFields.push('completed_at = NULL');
        }
      }

      if (priority) {
        paramCount++;
        updateFields.push(`priority = $${paramCount}`);
        params.push(priority);
      }

      updateFields.push('updated_at = CURRENT_TIMESTAMP');

      // Создаем плейсхолдеры для taskIds
      const taskIdPlaceholders = taskIds.map((_, index) => `$${paramCount + index + 1}`).join(',');
      params.push(...taskIds);

      paramCount += taskIds.length;
      params.push(projectId);

      const updateResult = await client.query(`
        UPDATE tasks 
        SET ${updateFields.join(', ')}
        WHERE id IN (${taskIdPlaceholders}) 
        AND project_id = $${paramCount + 1}
        RETURNING id, title, status, priority
      `, params);

      // Обновляем время изменения проекта
      await client.query(
        'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [projectId]
      );

      return updateResult.rows;
    });

    console.log(`✅ Массово обновлено ${result.length} задач в проекте ${projectId}`);

    res.json({
      message: `Успешно обновлено ${result.length} задач`,
      updatedTasks: result.map(task => ({
        id: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority
      }))
    });

  } catch (error) {
    console.error('Ошибка массового обновления задач:', error);
    res.status(500).json({
      error: 'Ошибка при массовом обновлении задач',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;
