import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { query, transaction } from '../database/connection.js';
import { authenticateToken, checkProjectOwnership } from '../middleware/auth.js';
import { validateUUID } from '../middleware/validation.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Создаем директории для загрузок
const uploadsDir = path.join(__dirname, '../uploads');
const imagesDir = path.join(uploadsDir, 'images');
const documentsDir = path.join(uploadsDir, 'documents');
const thumbnailsDir = path.join(uploadsDir, 'thumbnails');

[uploadsDir, imagesDir, documentsDir, thumbnailsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Конфигурация multer для загрузки изображений
const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, imagesDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = uuidv4() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const imageFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Разрешены только изображения'), false);
  }
};

const uploadImages = multer({
  storage: imageStorage,
  fileFilter: imageFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10
  }
});

// Конфигурация multer для документов
const documentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, documentsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = uuidv4() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const documentFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Неподдерживаемый тип файла'), false);
  }
};

const uploadDocuments = multer({
  storage: documentStorage,
  fileFilter: documentFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
    files: 5
  }
});

// Публичные маршруты для получения изображений (не требуют аутентификации)
// Получение изображения
router.get('/images/:filename', (req, res) => {
  try {
    const filename = req.params.filename;
    const imagePath = path.join(imagesDir, filename);

    if (!fs.existsSync(imagePath)) {
      return res.status(404).json({ 
        error: 'Изображение не найдено',
        code: 'FILE_NOT_FOUND'
      });
    }

    // Определяем MIME тип
    const ext = path.extname(filename).toLowerCase();
    const mimeTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp'
    };

    const mimeType = mimeTypes[ext] || 'application/octet-stream';

    // Устанавливаем заголовки для кэширования и CORS
    res.set({
      'Content-Type': mimeType,
      'Cache-Control': 'public, max-age=31536000', // 1 год
      'ETag': `"${filename}"`,
      'Last-Modified': fs.statSync(imagePath).mtime.toUTCString(),
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Cross-Origin-Embedder-Policy': 'unsafe-none'
    });

    res.sendFile(imagePath);

  } catch (error) {
    console.error('Ошибка отправки изображения:', error);
    res.status(500).json({
      error: 'Ошибка при отправке изображения',
      code: 'SERVER_ERROR'
    });
  }
});

// Получение превью изображения
router.get('/thumbnails/:filename', (req, res) => {
  try {
    const filename = req.params.filename;
    const thumbnailPath = path.join(thumbnailsDir, filename);

    if (!fs.existsSync(thumbnailPath)) {
      return res.status(404).json({ 
        error: 'Превью не найдено',
        code: 'THUMBNAIL_NOT_FOUND'
      });
    }

    res.set({
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000',
      'ETag': `"${filename}"`,
      'Last-Modified': fs.statSync(thumbnailPath).mtime.toUTCString(),
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Cross-Origin-Embedder-Policy': 'unsafe-none'
    });

    res.sendFile(thumbnailPath);

  } catch (error) {
    console.error('Ошибка отправки превью:', error);
    res.status(500).json({
      error: 'Ошибка при отправке превью',
      code: 'SERVER_ERROR'
    });
  }
});

// Все остальные маршруты требуют аутентификации
router.use(authenticateToken);

// Функция создания превью изображения
async function createThumbnail(imagePath, filename) {
  try {
    const thumbnailPath = path.join(thumbnailsDir, `thumb_${filename}`);
    await sharp(imagePath)
      .resize(300, 300, { 
        fit: 'inside',
        withoutEnlargement: true 
      })
      .jpeg({ quality: 80 })
      .toFile(thumbnailPath);
    
    return thumbnailPath;
  } catch (error) {
    console.error('Ошибка создания превью:', error);
    return null;
  }
}

// Загрузка изображений для проекта
router.post('/images/:projectId', validateUUID('projectId'), checkProjectOwnership, uploadImages.array('images', 10), async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { description, altText } = req.body;

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ 
        error: 'Изображения не выбраны',
        code: 'NO_FILES'
      });
    }

    const uploadedImages = [];
    const errors = [];

    // Обрабатываем каждое изображение
    for (const file of req.files) {
      try {
        // Получаем метаданные изображения
        const metadata = await sharp(file.path).metadata();
        
        // Создаем превью
        const thumbnailPath = await createThumbnail(file.path, file.filename);
        
        // Генерируем URL для доступа к файлу
        const imageUrl = `/api/uploads/images/${file.filename}`;
        const thumbnailUrl = thumbnailPath ? `/api/uploads/thumbnails/thumb_${file.filename}` : null;

        const result = await transaction(async (client) => {
          // Сохраняем информацию об изображении в БД
          const imageResult = await client.query(`
            INSERT INTO project_images 
            (id, project_id, filename, original_name, file_path, url, mime_type, file_size, width, height, description, alt_text)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING *
          `, [
            uuidv4(),
            projectId,
            file.filename,
            file.originalname,
            file.path,
            imageUrl,
            file.mimetype,
            file.size,
            metadata.width,
            metadata.height,
            description || `Изображение: ${file.originalname}`,
            altText || file.originalname
          ]);

          // Обновляем время изменения проекта
          await client.query(
            'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
            [projectId]
          );

          return imageResult.rows[0];
        });

        uploadedImages.push({
          id: result.id,
          url: imageUrl,
          thumbnailUrl,
          filename: result.filename,
          originalName: result.original_name,
          mimeType: result.mime_type,
          fileSize: result.file_size,
          width: result.width,
          height: result.height,
          description: result.description,
          altText: result.alt_text,
          uploadedAt: result.uploaded_at
        });

      } catch (error) {
        console.error(`Ошибка обработки файла ${file.originalname}:`, error);
        errors.push({
          filename: file.originalname,
          error: error.message
        });
        
        // Удаляем файл в случае ошибки
        try {
          fs.unlinkSync(file.path);
        } catch (unlinkError) {
          console.error('Ошибка удаления файла:', unlinkError);
        }
      }
    }

    console.log(`✅ Загружено ${uploadedImages.length} изображений для проекта ${projectId}`);

    res.status(201).json({
      message: `Успешно загружено ${uploadedImages.length} изображений`,
      images: uploadedImages,
      errors: errors.length > 0 ? errors : undefined
    });

  } catch (error) {
    console.error('Ошибка загрузки изображений:', error);
    
    // Очищаем загруженные файлы в случае ошибки
    if (req.files) {
      req.files.forEach(file => {
        try {
          fs.unlinkSync(file.path);
        } catch (unlinkError) {
          console.error('Ошибка удаления файла:', unlinkError);
        }
      });
    }
    
    res.status(500).json({
      error: 'Ошибка при загрузке изображений',
      code: 'SERVER_ERROR'
    });
  }
});

// Загрузка изображения из base64 (для совместимости с фронтендом)
router.post('/images/:projectId/base64', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const { imageData, filename, description, altText } = req.body;

    if (!imageData || !filename) {
      return res.status(400).json({ 
        error: 'Данные изображения и имя файла обязательны',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    // Парсим base64 данные
    const matches = imageData.match(/^data:image\/([a-zA-Z+]+);base64,(.+)$/);
    if (!matches) {
      return res.status(400).json({ 
        error: 'Неверный формат base64 изображения',
        code: 'INVALID_BASE64'
      });
    }

    const imageType = matches[1];
    const base64Data = matches[2];
    
    // Генерируем уникальное имя файла
    const uniqueFilename = uuidv4() + '.' + (imageType === 'jpeg' ? 'jpg' : imageType);
    const imagePath = path.join(imagesDir, uniqueFilename);

    // Сохраняем файл на диск
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(imagePath, buffer);

    try {
      // Получаем метаданные и создаем превью
      const metadata = await sharp(imagePath).metadata();
      const thumbnailPath = await createThumbnail(imagePath, uniqueFilename);
      
      const imageUrl = `/api/uploads/images/${uniqueFilename}`;
      const thumbnailUrl = thumbnailPath ? `/api/uploads/thumbnails/thumb_${uniqueFilename}` : null;
      const mimeType = `image/${imageType}`;

      const result = await transaction(async (client) => {
        const imageResult = await client.query(`
          INSERT INTO project_images 
          (id, project_id, filename, original_name, file_path, url, mime_type, file_size, width, height, description, alt_text)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING *
        `, [
          uuidv4(),
          projectId,
          uniqueFilename,
          filename,
          imagePath,
          imageUrl,
          mimeType,
          buffer.length,
          metadata.width,
          metadata.height,
          description || `Изображение: ${filename}`,
          altText || filename
        ]);

        await client.query(
          'UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
          [projectId]
        );

        return imageResult.rows[0];
      });

      console.log(`✅ Загружено base64 изображение для проекта ${projectId}`);

      res.status(201).json({
        message: 'Изображение успешно загружено',
        image: {
          id: result.id,
          url: imageUrl,
          thumbnailUrl,
          filename: result.filename,
          originalName: result.original_name,
          mimeType: result.mime_type,
          fileSize: result.file_size,
          width: result.width,
          height: result.height,
          description: result.description,
          altText: result.alt_text,
          uploadedAt: result.uploaded_at
        }
      });

    } catch (error) {
      // Удаляем файл в случае ошибки обработки
      try {
        fs.unlinkSync(imagePath);
      } catch (unlinkError) {
        console.error('Ошибка удаления файла:', unlinkError);
      }
      throw error;
    }

  } catch (error) {
    console.error('Ошибка загрузки base64 изображения:', error);
    res.status(500).json({
      error: 'Ошибка при загрузке изображения',
      code: 'SERVER_ERROR'
    });
  }
});

// Удаление изображения
router.delete('/images/:projectId/:imageId', validateUUID('projectId'), validateUUID('imageId'), checkProjectOwnership, async (req, res) => {
  try {
    const { projectId, imageId } = req.params;

    // Получаем информацию об изображении
    const imageResult = await query(
      'SELECT * FROM project_images WHERE id = $1 AND project_id = $2',
      [imageId, projectId]
    );

    if (imageResult.rows.length === 0) {
      return res.status(404).json({ 
        error: 'Изображение не найдено',
        code: 'IMAGE_NOT_FOUND'
      });
    }

    const image = imageResult.rows[0];

    // Удаляем файлы с диска
    try {
      if (fs.existsSync(image.file_path)) {
        fs.unlinkSync(image.file_path);
      }
      
      // Удаляем превью, если существует
      const thumbnailPath = path.join(thumbnailsDir, `thumb_${image.filename}`);
      if (fs.existsSync(thumbnailPath)) {
        fs.unlinkSync(thumbnailPath);
      }
    } catch (fileError) {
      console.error('Ошибка удаления файлов:', fileError);
    }

    // Удаляем запись из базы данных
    await query(
      'DELETE FROM project_images WHERE id = $1',
      [imageId]
    );

    console.log(`✅ Удалено изображение ${image.filename} из проекта ${projectId}`);

    res.json({ 
      message: 'Изображение успешно удалено',
      code: 'IMAGE_DELETED'
    });

  } catch (error) {
    console.error('Ошибка удаления изображения:', error);
    res.status(500).json({
      error: 'Ошибка при удалении изображения',
      code: 'SERVER_ERROR'
    });
  }
});

// Получить все изображения проекта
router.get('/images/:projectId/list', validateUUID('projectId'), checkProjectOwnership, async (req, res) => {
  try {
    const projectId = req.params.projectId;

    const imagesResult = await query(
      'SELECT * FROM project_images WHERE project_id = $1 ORDER BY uploaded_at DESC',
      [projectId]
    );

    const images = imagesResult.rows.map(img => ({
      id: img.id,
      url: img.url,
      thumbnailUrl: `/api/uploads/thumbnails/thumb_${img.filename}`,
      filename: img.filename,
      originalName: img.original_name,
      mimeType: img.mime_type,
      fileSize: img.file_size,
      width: img.width,
      height: img.height,
      description: img.description,
      altText: img.alt_text,
      uploadedAt: img.uploaded_at
    }));

    console.log(`✅ Загружен список изображений для проекта ${projectId} (${images.length} изображений)`);

    res.json({ images });

  } catch (error) {
    console.error('Ошибка получения списка изображений:', error);
    res.status(500).json({
      error: 'Ошибка при получении списка изображений',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;
