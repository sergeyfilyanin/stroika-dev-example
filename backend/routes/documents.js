import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, transaction } from '../database/connection.js';
import { authenticateToken, checkProjectOwnership } from '../middleware/auth.js';
import { validate, validateUUID, documentSchema } from '../middleware/validation.js';

const router = express.Router();

// Все маршруты требуют аутентификации
router.use(authenticateToken);

// Получить все документы проекта
router.get('/project/:projectId', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { type, search } = req.query;

    let whereClause = 'WHERE project_id = $1';
    let params = [projectId];
    let paramCount = 1;

    if (type) {
      paramCount++;
      whereClause += ` AND type = $${paramCount}`;
      params.push(type);
    }

    if (search) {
      paramCount++;
      whereClause += ` AND (title ILIKE $${paramCount} OR content ILIKE $${paramCount} OR description ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    const documentsResult = await query(`
      SELECT 
        d.*,
        cm.content as generated_from_message
      FROM project_documents d
      LEFT JOIN chat_messages cm ON d.generated_from = cm.id
      ${whereClause}
      ORDER BY d.created_at DESC
    `, params);

    const documents = documentsResult.rows.map(doc => ({
      id: doc.id,
      title: doc.title,
      content: doc.content,
      type: doc.type,
      filename: doc.filename,
      description: doc.description,
      fileSize: doc.file_size,
      createdAt: doc.created_at,
      updatedAt: doc.updated_at,
      generatedFrom: doc.generated_from,
      generatedFromMessage: doc.generated_from_message
    }));

    console.log(`✅ Загружено ${documents.length} документов для проекта ${projectId}`);

    res.json({ documents });

  } catch (error) {
    console.error('Ошибка получения документов:', error);
    res.status(500).json({
      error: 'Ошибка при получении документов',
      code: 'SERVER_ERROR'
    });
  }
});

// Получить конкретный документ
router.get('/:documentId', validateUUID('documentId'), async (req, res) => {
  try {
    const documentId = req.params.documentId;
    const userId = req.user.userId;

    // Проверяем, что документ принадлежит проекту пользователя
    const documentResult = await query(`
      SELECT 
        d.*,
        p.user_id,
        cm.content as generated_from_message,
        cm.role as generated_from_role
      FROM project_documents d
      INNER JOIN projects p ON d.project_id = p.id
      LEFT JOIN chat_messages cm ON d.generated_from = cm.id
      WHERE d.id = $1 AND p.user_id = $2
    `, [documentId, userId]);

    if (documentResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Документ не найден',
        code: 'DOCUMENT_NOT_FOUND'
      });
    }

    const document = documentResult.rows[0];

    res.json({
      id: document.id,
      title: document.title,
      content: document.content,
      type: document.type,
      filename: document.filename,
      description: document.description,
      fileSize: document.file_size,
      createdAt: document.created_at,
      updatedAt: document.updated_at,
      projectId: document.project_id,
      generatedFrom: document.generated_from,
      generatedFromMessage: document.generated_from_message,
      generatedFromRole: document.generated_from_role
    });

  } catch (error) {
    console.error('Ошибка получения документа:', error);
    res.status(500).json({
      error: 'Ошибка при получении документа',
      code: 'SERVER_ERROR'
    });
  }
});

// Создать новый документ
router.post('/project/:projectId', validateUUID('projectId'), checkProjectOwnership, validate(documentSchema.create), async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { title, content, type, description, generatedFrom } = req.body;

    // Генерируем имя файла, сохраняя читаемость
    const safeTitle = title
      .replace(/[<>:"/\\|?*]/g, '_') // Убираем только запрещенные символы файловой системы
      .replace(/\s+/g, '_') // Заменяем пробелы на подчеркивания
      .substring(0, 30); // Ограничиваем длину
    
    const filename = `${safeTitle}_${Date.now()}.txt`;
    const fileSize = Buffer.byteLength(content, 'utf8');

    const result = await transaction(async (client) => {
      // Создаем документ
      const documentResult = await client.query(`
        INSERT INTO project_documents 
        (id, project_id, title, filename, content, type, description, file_size, generated_from)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `, [
        uuidv4(),
        projectId,
        title,
        filename,
        content,
        type || 'other',
        description || '',
        fileSize,
        generatedFrom || null
      ]);

      // Обновляем время изменения проекта
      await client.query(
        'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [projectId]
      );

      return documentResult.rows[0];
    });

    console.log(`✅ Создан документ "${title}" в проекте ${projectId}`);

    res.status(201).json({
      id: result.id,
      title: result.title,
      content: result.content,
      type: result.type,
      filename: result.filename,
      description: result.description,
      fileSize: result.file_size,
      createdAt: result.created_at,
      updatedAt: result.updated_at,
      generatedFrom: result.generated_from
    });

  } catch (error) {
    console.error('Ошибка создания документа:', error);
    res.status(500).json({
      error: 'Ошибка при создании документа',
      code: 'SERVER_ERROR'
    });
  }
});

// Обновить документ
router.put('/:documentId', validateUUID('documentId'), async (req, res) => {
  try {
    const documentId = req.params.documentId;
    const userId = req.user.userId;
    const { title, content, type, description } = req.body;

    // Проверяем доступ к документу через проект
    const accessCheck = await query(`
      SELECT d.project_id 
      FROM project_documents d
      INNER JOIN projects p ON d.project_id = p.id
      WHERE d.id = $1 AND p.user_id = $2
    `, [documentId, userId]);

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({
        error: 'Документ не найден',
        code: 'DOCUMENT_NOT_FOUND'
      });
    }

    const projectId = accessCheck.rows[0].project_id;

    // Пересчитываем размер файла, если контент изменился
    const fileSize = content ? Buffer.byteLength(content, 'utf8') : null;

    const result = await transaction(async (client) => {
      const documentResult = await client.query(`
        UPDATE project_documents 
        SET title = COALESCE($1, title),
            content = COALESCE($2, content),
            type = COALESCE($3, type),
            description = COALESCE($4, description),
            file_size = COALESCE($5, file_size),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $6
        RETURNING *
      `, [title, content, type, description, fileSize, documentId]);

      // Обновляем время изменения проекта
      await client.query(
        'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [projectId]
      );

      return documentResult.rows[0];
    });

    console.log(`✅ Обновлен документ "${result.title}" (ID: ${documentId})`);

    res.json({
      id: result.id,
      title: result.title,
      content: result.content,
      type: result.type,
      filename: result.filename,
      description: result.description,
      fileSize: result.file_size,
      createdAt: result.created_at,
      updatedAt: result.updated_at,
      generatedFrom: result.generated_from
    });

  } catch (error) {
    console.error('Ошибка обновления документа:', error);
    res.status(500).json({
      error: 'Ошибка при обновлении документа',
      code: 'SERVER_ERROR'
    });
  }
});

// Удалить документ
router.delete('/:documentId', validateUUID('documentId'), async (req, res) => {
  try {
    const documentId = req.params.documentId;
    const userId = req.user.userId;

    // Проверяем доступ и получаем project_id
    const accessCheck = await query(`
      SELECT d.project_id, d.title
      FROM project_documents d
      INNER JOIN projects p ON d.project_id = p.id
      WHERE d.id = $1 AND p.user_id = $2
    `, [documentId, userId]);

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({
        error: 'Документ не найден',
        code: 'DOCUMENT_NOT_FOUND'
      });
    }

    const { project_id: projectId, title } = accessCheck.rows[0];

    await transaction(async (client) => {
      // Удаляем документ
      await client.query('DELETE FROM project_documents WHERE id = $1', [documentId]);

      // Обновляем время изменения проекта
      await client.query(
        'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [projectId]
      );
    });

    console.log(`✅ Удален документ "${title}" (ID: ${documentId})`);

    res.json({
      message: 'Документ успешно удален',
      code: 'DOCUMENT_DELETED'
    });

  } catch (error) {
    console.error('Ошибка удаления документа:', error);
    res.status(500).json({
      error: 'Ошибка при удалении документа',
      code: 'SERVER_ERROR'
    });
  }
});

// Экспорт документа в различных форматах
router.get('/:documentId/export', validateUUID('documentId'), async (req, res) => {
  try {
    const documentId = req.params.documentId;
    const userId = req.user.userId;
    const { format = 'txt' } = req.query;

    // Проверяем доступ к документу
    const documentResult = await query(`
      SELECT d.*
      FROM project_documents d
      INNER JOIN projects p ON d.project_id = p.id
      WHERE d.id = $1 AND p.user_id = $2
    `, [documentId, userId]);

    if (documentResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Документ не найден',
        code: 'DOCUMENT_NOT_FOUND'
      });
    }

    const document = documentResult.rows[0];

    // Устанавливаем заголовки для скачивания
    let contentType = 'text/plain; charset=utf-8';
    let fileExtension = 'txt';

    switch (format.toLowerCase()) {
      case 'json':
        contentType = 'application/json; charset=utf-8';
        fileExtension = 'json';
        break;
      case 'html':
        contentType = 'text/html; charset=utf-8';
        fileExtension = 'html';
        break;
      case 'md':
      case 'markdown':
        contentType = 'text/markdown; charset=utf-8';
        fileExtension = 'md';
        break;
      default:
        contentType = 'text/plain; charset=utf-8';
        fileExtension = 'txt';
    }

    // Создаем безопасное имя файла, сохраняя кириллицу в URL-кодировке
    const safeTitle = document.title
      .replace(/[<>:"/\\|?*]/g, '_') // Убираем только запрещенные символы файловой системы
      .replace(/\s+/g, '_') // Заменяем пробелы на подчеркивания
      .substring(0, 50); // Ограничиваем длину
    
    const filename = `${safeTitle}.${fileExtension}`;

    // Кодируем имя файла для поддержки Unicode в заголовке Content-Disposition
    const encodedFilename = encodeURIComponent(filename);
    
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`,
      'Content-Length': Buffer.byteLength(document.content, 'utf8')
    });

    // Форматируем контент в зависимости от запрошенного формата
    let exportContent = document.content;

    switch (format.toLowerCase()) {
      case 'json':
        exportContent = JSON.stringify({
          id: document.id,
          title: document.title,
          content: document.content,
          type: document.type,
          description: document.description,
          createdAt: document.created_at,
          updatedAt: document.updated_at
        }, null, 2);
        break;
      case 'html':
        exportContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${document.title}</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
        h1 { color: #333; }
        .meta { color: #666; font-size: 14px; margin-bottom: 20px; }
        .content { line-height: 1.6; }
    </style>
</head>
<body>
    <h1>${document.title}</h1>
    <div class="meta">
        <p><strong>Тип:</strong> ${document.type}</p>
        <p><strong>Создан:</strong> ${new Date(document.created_at).toLocaleString('ru-RU')}</p>
        ${document.description ? `<p><strong>Описание:</strong> ${document.description}</p>` : ''}
    </div>
    <div class="content">
        <pre>${document.content}</pre>
    </div>
</body>
</html>`;
        break;
      case 'md':
      case 'markdown':
        exportContent = `# ${document.title}

**Тип:** ${document.type}  
**Создан:** ${new Date(document.created_at).toLocaleString('ru-RU')}  
${document.description ? `**Описание:** ${document.description}` : ''}

---

${document.content}`;
        break;
    }

    console.log(`✅ Экспортирован документ "${document.title}" в формате ${format}`);

    res.send(exportContent);

  } catch (error) {
    console.error('Ошибка экспорта документа:', error);
    res.status(500).json({
      error: 'Ошибка при экспорте документа',
      code: 'SERVER_ERROR'
    });
  }
});

// Полнотекстовый поиск по документам пользователя
router.get('/search/:query', async (req, res) => {
  try {
    const searchQuery = req.params.query;
    const userId = req.user.userId;
    const { limit = 20, offset = 0 } = req.query;

    if (!searchQuery || searchQuery.trim().length < 2) {
      return res.status(400).json({
        error: 'Поисковый запрос должен содержать минимум 2 символа',
        code: 'INVALID_SEARCH_QUERY'
      });
    }

    const searchResult = await query(`
      SELECT 
        d.*,
        p.name as project_name,
        ts_rank(to_tsvector('english', d.content), plainto_tsquery('english', $1)) as rank
      FROM project_documents d
      INNER JOIN projects p ON d.project_id = p.id
      WHERE p.user_id = $2
      AND (
        to_tsvector('english', d.content) @@ plainto_tsquery('english', $1)
        OR d.title ILIKE $3
        OR d.description ILIKE $3
      )
      ORDER BY rank DESC, d.created_at DESC
      LIMIT $4 OFFSET $5
    `, [searchQuery, userId, `%${searchQuery}%`, parseInt(limit), parseInt(offset)]);

    const documents = searchResult.rows.map(doc => ({
      id: doc.id,
      title: doc.title,
      content: doc.content.substring(0, 200) + (doc.content.length > 200 ? '...' : ''), // Превью контента
      type: doc.type,
      filename: doc.filename,
      description: doc.description,
      projectId: doc.project_id,
      projectName: doc.project_name,
      createdAt: doc.created_at,
      relevanceScore: parseFloat(doc.rank) || 0
    }));

    console.log(`✅ Найдено ${documents.length} документов по запросу "${searchQuery}"`);

    res.json({
      documents,
      searchQuery,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: documents.length
      }
    });

  } catch (error) {
    console.error('Ошибка поиска документов:', error);
    res.status(500).json({
      error: 'Ошибка при поиске документов',
      code: 'SERVER_ERROR'
    });
  }
});

// Получить статистику документов пользователя
router.get('/stats/overview', async (req, res) => {
  try {
    const userId = req.user.userId;

    const statsResult = await query(`
      SELECT 
        COUNT(*) as total_documents,
        COUNT(CASE WHEN d.type = 'invoice' THEN 1 END) as invoices,
        COUNT(CASE WHEN d.type = 'report' THEN 1 END) as reports,
        COUNT(CASE WHEN d.type = 'plan' THEN 1 END) as plans,
        COUNT(CASE WHEN d.type = 'estimate' THEN 1 END) as estimates,
        COUNT(CASE WHEN d.type = 'contract' THEN 1 END) as contracts,
        COUNT(CASE WHEN d.type = 'other' THEN 1 END) as other_documents,
        SUM(d.file_size) as total_size,
        COUNT(CASE WHEN d.generated_from IS NOT NULL THEN 1 END) as ai_generated,
        COUNT(DISTINCT d.project_id) as projects_with_documents
      FROM project_documents d
      INNER JOIN projects p ON d.project_id = p.id
      WHERE p.user_id = $1
    `, [userId]);

    const stats = statsResult.rows[0];

    res.json({
      stats: {
        totalDocuments: parseInt(stats.total_documents),
        documentsByType: {
          invoices: parseInt(stats.invoices),
          reports: parseInt(stats.reports),
          plans: parseInt(stats.plans),
          estimates: parseInt(stats.estimates),
          contracts: parseInt(stats.contracts),
          other: parseInt(stats.other_documents)
        },
        totalSize: parseInt(stats.total_size) || 0,
        aiGenerated: parseInt(stats.ai_generated),
        projectsWithDocuments: parseInt(stats.projects_with_documents)
      }
    });

  } catch (error) {
    console.error('Ошибка получения статистики документов:', error);
    res.status(500).json({
      error: 'Ошибка при получении статистики документов',
      code: 'SERVER_ERROR'
    });
  }
});

// Тестовый эндпоинт для проверки кодировки
router.get('/test/encoding', async (req, res) => {
  try {
    const testText = 'Тест кириллицы: Привет мир! 🌍 Test Latin: Hello World!';
    
    res.set({
      'Content-Type': 'text/plain; charset=utf-8'
    });
    
    res.send(testText);
  } catch (error) {
    console.error('Ошибка тестирования кодировки:', error);
    res.status(500).json({
      error: 'Ошибка тестирования кодировки',
      code: 'ENCODING_TEST_ERROR'
    });
  }
});

export default router;
