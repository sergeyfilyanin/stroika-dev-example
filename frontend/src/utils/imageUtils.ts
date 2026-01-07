/**
 * Утилиты для работы с изображениями
 */

/**
 * Формирует полный URL для изображения
 * @param imageUrl - URL изображения (может быть относительным или абсолютным)
 * @returns Полный URL изображения
 */
export const getFullImageUrl = (imageUrl: string): string => {
  if (!imageUrl) return '';
  
  // Если URL является blob или data URL, возвращаем как есть
  if (imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')) {
    return imageUrl;
  }
  
  // Если URL уже абсолютный (начинается с http/https), возвращаем как есть
  if (imageUrl.startsWith('http')) {
    return imageUrl;
  }
  
  // Получаем базовый URL API
  const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:8000';
  
  // Убираем лишние слеши из базового URL
  const cleanApiUrl = apiBaseUrl.replace(/\/$/, '');
  
  // Если imageUrl уже начинается с /api/, убираем /api/ из базового URL
  let finalBaseUrl = cleanApiUrl;
  let finalImageUrl = imageUrl;
  
  if (imageUrl.startsWith('/api/')) {
    // URL уже содержит /api/, поэтому используем только домен
    finalBaseUrl = cleanApiUrl.replace(/\/api$/, '');
    finalImageUrl = imageUrl;
  } else {
    // URL не содержит /api/, добавляем его
    finalImageUrl = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
  }
  
  const result = `${finalBaseUrl}${finalImageUrl}`;
  
  // Отладочная информация в development режиме
  if (process.env.NODE_ENV === 'development') {
    console.log('Image URL construction:', {
      original: imageUrl,
      apiBaseUrl,
      finalBaseUrl,
      finalImageUrl,
      result
    });
  }
  
  return result;
};

/**
 * Проверяет, является ли URL изображения валидным
 * @param imageUrl - URL изображения
 * @returns true, если URL валидный
 */
export const isValidImageUrl = (imageUrl: string): boolean => {
  if (!imageUrl) return false;
  
  try {
    new URL(getFullImageUrl(imageUrl));
    return true;
  } catch {
    return false;
  }
};

/**
 * Создает обработчик ошибок загрузки изображения
 * @param filename - имя файла для логирования
 * @param hideOnError - скрывать ли элемент при ошибке
 * @returns обработчик события onError
 */
export const createImageErrorHandler = (filename: string, hideOnError: boolean = true) => {
  return (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    console.error('Ошибка загрузки изображения:', filename);
    console.error('Попытка загрузки URL:', e.currentTarget.src);
    if (hideOnError) {
      e.currentTarget.style.display = 'none';
    }
  };
};

/**
 * Тестовая функция для проверки формирования URL
 */
export const testImageUrls = () => {
  const testUrls = [
    '/api/uploads/images/test.jpg',
    'uploads/images/test.jpg',
    'test.jpg',
    'https://example.com/image.jpg',
    'blob:https://stroika.envops.com/c919bfb0-c6d6-4954-8ad2-539a1eee026a',
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD...'
  ];
  
  console.log('=== Тестирование формирования URL изображений ===');
  console.log('REACT_APP_API_URL:', process.env.REACT_APP_API_URL);
  
  testUrls.forEach(url => {
    const result = getFullImageUrl(url);
    console.log(`${url} -> ${result}`);
  });
};
