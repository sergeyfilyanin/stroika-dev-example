import Joi from 'joi';

// Валидация для регистрации/входа
export const authSchema = {
  login: Joi.object({
    username: Joi.string().alphanum().min(3).max(50).required(),
    password: Joi.string().min(6).required()
  }),
  
  register: Joi.object({
    username: Joi.string().alphanum().min(3).max(50).required(),
    password: Joi.string().min(6).required(),
    email: Joi.string().email().optional(),
    firstName: Joi.string().max(100).optional(),
    lastName: Joi.string().max(100).optional()
  })
};

// Валидация для проектов
export const projectSchema = {
  create: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    description: Joi.string().allow('').optional(),
    location: Joi.string().max(255).allow(null).optional(),
    budget: Joi.number().positive().optional(),
    status: Joi.string().valid('planning', 'in-progress', 'completed', 'on-hold').optional()
  }),
  
  update: Joi.object({
    name: Joi.string().min(1).max(255).optional(),
    description: Joi.string().allow('').optional(),
    location: Joi.string().max(255).allow(null).optional(),
    budget: Joi.number().positive().allow(null).optional(),
    status: Joi.string().valid('planning', 'in-progress', 'completed', 'on-hold').optional()
  })
};

// Валидация для задач
export const taskSchema = {
  create: Joi.object({
    title: Joi.string().min(1).max(255).required(),
    description: Joi.string().allow('').optional(),
    priority: Joi.string().valid('low', 'medium', 'high').optional(),
    images: Joi.array().items(Joi.string()).optional(),
    audioUrl: Joi.string().uri().optional()
  }),
  
  update: Joi.object({
    title: Joi.string().min(1).max(255).optional(),
    description: Joi.string().allow('').optional(),
    status: Joi.string().valid('pending', 'in-progress', 'completed').optional(),
    priority: Joi.string().valid('low', 'medium', 'high').optional(),
    images: Joi.array().items(Joi.string()).optional(),
    audioUrl: Joi.string().uri().allow(null).optional()
  })
};

// Валидация для сообщений чата
export const chatSchema = {
  message: Joi.object({
    content: Joi.string().min(1).required(),
    images: Joi.array().items(Joi.string()).optional(),
    audioUrl: Joi.string().uri().optional()
  })
};

// Валидация для документов
export const documentSchema = {
  create: Joi.object({
    title: Joi.string().min(1).max(255).required(),
    content: Joi.string().min(1).required(),
    type: Joi.string().valid('invoice', 'report', 'plan', 'estimate', 'contract', 'other').optional(),
    description: Joi.string().optional(),
    generatedFrom: Joi.string().uuid().optional()
  })
};

// Middleware для валидации
export function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false, // Показать все ошибки
      stripUnknown: true // Убрать неизвестные поля
    });

    if (error) {
      const errorDetails = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));

      return res.status(400).json({
        error: 'Ошибка валидации данных',
        code: 'VALIDATION_ERROR',
        details: errorDetails
      });
    }

    // Заменяем req.body на валидированные данные
    req.body = value;
    next();
  };
}

// Валидация UUID параметров
export function validateUUID(paramName) {
  return (req, res, next) => {
    const value = req.params[paramName];
    
    if (!value) {
      return res.status(400).json({
        error: `Параметр ${paramName} отсутствует`,
        code: 'MISSING_PARAMETER'
      });
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    
    if (!uuidRegex.test(value)) {
      return res.status(400).json({
        error: `Параметр ${paramName} должен быть действительным UUID`,
        code: 'INVALID_UUID'
      });
    }

    next();
  };
}

// Валидация query параметров для пагинации
export function validatePagination(req, res, next) {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  
  if (page < 1) {
    return res.status(400).json({
      error: 'Параметр page должен быть больше 0',
      code: 'INVALID_PAGE'
    });
  }
  
  if (limit < 1 || limit > 100) {
    return res.status(400).json({
      error: 'Параметр limit должен быть от 1 до 100',
      code: 'INVALID_LIMIT'
    });
  }
  
  req.pagination = {
    page,
    limit,
    offset: (page - 1) * limit
  };
  
  next();
}
