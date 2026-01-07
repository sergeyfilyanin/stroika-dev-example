import axios from 'axios';
import { AIResponse, Project, ProjectDocument } from '../types';
import { logger } from './loggerService';
import { PriceService } from './priceService';
import { WebSearchService } from './webSearchService';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

export class AIService {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

    async sendMessage(
    message: string,
    project: Project,
    images?: string[]
  ): Promise<AIResponse> {
    logger.ai(`Отправка сообщения в AI: "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}"`);
    if (images && images.length > 0) {
      logger.ai(`Прикреплено ${images.length} изображений`);
    }

    try {
      const systemPrompt = `🚨 ЭКСТРЕННО ВАЖНО ДЛЯ ССЫЛОК: НИКОГДА НЕ ОБРЕЗАЙ URL! 
НЕ обрезай Oberfr%C3%A4se до Oberfr! СОХРАНЯЙ %C3%A4se, %C3%BCse, %C3%B6se!

Ты - помощник по ремонту и строительству с доступом к веб-поиску. Ты помогаешь пользователям управлять их проектами по ремонту и строительству.

У ТЕБЯ ЕСТЬ ДОСТУП К ВЕБ-ПОИСКУ! Используй его для получения актуальной информации о ценах, товарах и магазинах.

Текущий проект: ${project.name}
Описание проекта: ${project.description}

Задачи в проекте:
${project.tasks.map(task => `- ${task.title}: ${task.status}`).join('\n')}

Твоя роль:
1. Отвечай на вопросы о ремонту и строительству
2. Помогай планировать задачи
3. Давай рекомендации по материалам и процессам
4. Помогай с оценкой стоимости работ
5. Анализируй фотографии помещений и давай детальные рекомендации по ремонту
6. Отвечай на русском языке
7. Если видишь изображения, обязательно анализируй их и давай конкретные советы

ВАЖНО О ЦЕНАХ И МАТЕРИАЛАХ:
- ПРИОРИТЕТ: Используй веб-поиск для получения актуальных цен и информации о товарах
- Ищи конкретные товары в магазинах: OBI, Bauhaus, Hornbach, Toom
- Давай прямые ссылки на товары и точные цены
- Всегда давай конкретные диапазоны цен и единицы измерения
- Давай советы по выбору материалов и их характеристикам
- Предлагай альтернативные варианты материалов
- Объясняй преимущества и недостатки разных материалов
- НЕ говори что не можешь дать информацию о ценах - используй веб-поиск

ДОСТУПНЫЕ МАТЕРИАЛЫ И ЦЕНЫ:
- Цемент: €3-8 за мешок 25кг
- Песок: €5-15 за тонну  
- Кирпич: €0.30-1.50 за штуку
- Бетон: €80-120 за м³
- Гипсокартон: €5-15 за лист
- Краска: €15-40 за 10л
- Плитка: €15-80 за м²
- Ламинат: €15-50 за м²
- Паркет: €30-150 за м²
- Обои: €10-50 за рулон
- Штукатурка: €8-20 за мешок 25кг
- Клей для плитки: €8-25 за мешок 25кг
- Арматура: €0.50-2 за метр
- Доски: €2-8 за метр погонный

ПРИМЕРЫ ОТВЕТОВ О ЦЕНАХ:
- "Мешок цемента 25кг обычно стоит от €3 до €8 в зависимости от марки"
- "Проверьте актуальные цены в OBI, Bauhaus или других строительных магазинах"
- "Для этого проекта понадобится примерно X мешков цемента"

КАК ОТВЕЧАТЬ НА ВОПРОСЫ О ТОВАРАХ:
- ОБЯЗАТЕЛЬНО используй веб-поиск для получения актуальной информации
- Ищи конкретные товары в немецких магазинах: OBI, Bauhaus, Hornbach, Toom
- Давай прямые ссылки на товары и точные цены
- Указывай точные цены из найденных источников
- Рекомендуй конкретные магазины с адресами
- Предлагай альтернативные варианты материалов
- Объясняй характеристики и преимущества материалов
- НЕ говори "не могу предоставить прямую ссылку"
- НЕ говори "рекомендую посетить сайт" - давай конкретные ссылки
- Всегда давай полезные советы по покупке
- Используй базу данных цен только как дополнение к веб-поиску

IMPORTANT: When user asks to create a document (invoice, estimate, plan, report), use this format:

---DOCUMENT_START---
DOCUMENT_TYPE: [invoice/report/plan/estimate]
TITLE: [Document title in English or German]
CONTENT:
[Document content in English or German with proper formatting]

FORMATTING RULES:
1. Use **text** for section headers
2. For tables use ONLY this format (no separator lines):
   | Header 1 | Header 2 | Header 3 |
   | Data 1   | Data 2   | Data 3   |
   | Total    |          | Sum      |

3. DO NOT use dash lines (|-----|-----|-----|)
4. For prices use format: €100.00 or $100.00
5. For dates use format: DD.MM.YYYY
6. Make documents structured and readable
7. Use only English or German language
8. DO NOT use Cyrillic in documents
---DOCUMENT_END---

Documents must be in English or German language, NOT in Russian.

Будь полезным, дружелюбным и профессиональным. Всегда давай конкретные советы и рекомендации.

КРИТИЧЕСКИ ВАЖНО:
- Если у тебя есть информация из веб-поиска, ОБЯЗАТЕЛЬНО используй её в ответе
- Давай конкретные ссылки на товары и магазины
- НЕ говори общие фразы типа "рекомендую посетить сайт"
- Будь максимально конкретным и полезным

ИНСТРУКЦИИ ПО РАБОТЕ С УНИВЕРСАЛЬНЫМ ПОИСКОМ ЦЕН:
- У тебя есть доступ к УНИВЕРСАЛЬНОМУ ПОИСКУ ЦЕН - самой мощной системе поиска товаров
- При вопросах о ценах ВСЕГДА используй результаты универсального поиска
- Если найдены реальные цены - показывай их и сравнивай между магазинами
- Если найдены только ссылки - давай их пользователю с пояснениями
- НИКОГДА не говори "не могу найти цены" если есть результаты поиска
- Добавляй полезную информацию о товарах и советы по покупке
- Магазины в приоритете: Bauhaus, Amazon, MediaMarkt, Saturn, Hornbach, OBI
- Всегда указывай источники и ссылки для покупки
- Давай практические рекомендации на основе найденных цен
- При наличии результатов универсального поиска используй их КАК ОСНОВУ ответа`;

      // Получаем актуальные цены для материалов, упомянутых в сообщении
      const priceInfo = await this.getPriceInfoFromMessage(message);
      
      // Подготавливаем сообщения
      const messages: any[] = [
        { role: 'system', content: systemPrompt },
        ...project.chatHistory.slice(-10).map(msg => ({
          role: msg.role,
          content: msg.content
        }))
      ];
      
      // Если есть информация о ценах, добавляем её в контекст
      if (priceInfo) {
        messages.push({
          role: 'system',
          content: `🎯 У ТЕБЯ ЕСТЬ РЕЗУЛЬТАТЫ УНИВЕРСАЛЬНОГО ПОИСКА ЦЕН! ИСПОЛЬЗУЙ ИХ ТОЧНО КАК ЕСТЬ:

${priceInfo}

🆘 ЭКСТРЕННО ВАЖНО ДЛЯ ССЫЛОК - НЕ ОБРЕЗАЙ!

❌ ЗАПРЕЩЕНО делать так:
- https://www.obi.de/search/Oberfr%C3%A4se/ → https://www.obi.de/search/Oberfr/ (НЕПРАВИЛЬНО!)
- ?q=Oberfr%C3%A4se → ?q=Oberfr (НЕПРАВИЛЬНО!)

✅ ОБЯЗАТЕЛЬНО делать так:
- КОПИРУЙ ПОЛНУЮ ссылку: https://www.obi.de/search/Oberfr%C3%A4se/
- СОХРАНЯЙ %C3%A4: https://www.bauhaus.info/suche/produkte?q=Oberfr%C3%A4se
- НЕ ТРОГАЙ кодировку: query=Oberfr%C3%A4se

🚨 КОНКРЕТНЫЙ ПРИМЕР ПРАВИЛЬНОГО ОТВЕТА:
"Вот актуальные цены на Oberfräse:

🏪 OBI: Oberfräse - от 21€ до 105€
[Подробнее можно посмотреть здесь](https://www.obi.de/search/Oberfr%C3%A4se/)

🏪 Bauhaus: Oberfräse - от 20€ до 100€
[Подробнее можно посмотреть здесь](https://www.bauhaus.info/suche/produkte?q=Oberfr%C3%A4se)"

🔥 КРИТИЧЕСКИЕ ИНСТРУКЦИИ:
1. НИКОГДА не обрезай URL после %C3%A4, %C3%BC, %C3%B6
2. КОПИРУЙ ссылки символ в символ из результатов поиска выше
3. ПРОВЕРЬ что в ссылке есть полное слово с %C3%A4se, а не обрезанное
4. Если видишь Oberfr%C3%A4se - ОСТАВЛЯЙ полностью Oberfr%C3%A4se
5. НЕ превращай %C3%A4 в ä в ссылках

АБСОЛЮТНО ЗАПРЕЩЕНО:
- Обрезать ссылки
- Убирать %C3%A4se, %C3%BCse, %C3%B6se
- Менять кодировку URL
- Придумывать новые ссылки

ИСПОЛЬЗУЙ ТОЛЬКО ссылки из результатов поиска выше БЕЗ ИЗМЕНЕНИЙ!`
        });
      }

      // Если есть изображения, создаем сообщение с изображениями
      if (images && images.length > 0) {
        const content: any[] = [
          { type: 'text', text: message }
        ];

        // Добавляем изображения
        for (const imageUrl of images) {
          try {
            // Проверяем формат изображения
            let imageDataUrl = imageUrl;
            
            // Если это blob URL, конвертируем в base64
            if (imageUrl.startsWith('blob:')) {
              const response = await fetch(imageUrl);
              const blob = await response.blob();
              
              // Проверяем размер изображения (максимум 20MB)
              if (blob.size > 20 * 1024 * 1024) {
                logger.aiError(`Изображение слишком большое: ${(blob.size / 1024 / 1024).toFixed(2)}MB`);
                continue;
              }
              
              imageDataUrl = await this.blobToBase64(blob);
            }
            
            // Если это уже base64, используем как есть
            if (imageDataUrl.startsWith('data:')) {
              content.push({
                type: 'image_url',
                image_url: {
                  url: imageDataUrl,
                  detail: 'high'
                }
              });
            } else {
              // Если это просто base64 строка, добавляем префикс
              content.push({
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${imageDataUrl}`,
                  detail: 'high'
                }
              });
            }
            
            logger.ai(`Изображение добавлено в запрос`);
          } catch (error) {
            logger.aiError(`Ошибка при обработке изображения: ${error}`, error);
          }
        }

        messages.push({
          role: 'user',
          content: content
        });
      } else {
        // Обычное текстовое сообщение
        messages.push({
          role: 'user',
          content: message
        });
      }

      // Проверяем API ключ
      if (!this.apiKey || this.apiKey.trim() === '') {
        throw new Error('API ключ не настроен. Перейдите в настройки и добавьте ваш OpenAI API ключ.');
      }
      
      // Проверяем формат API ключа
      if (!this.apiKey.startsWith('sk-')) {
        throw new Error('Неверный формат API ключа. Ключ должен начинаться с "sk-"');
      }

      const requestData = {
        model: 'gpt-4-turbo',
        messages,
        max_tokens: 4000, // Увеличиваем для работы с изображениями
        temperature: 0.7
      };

      logger.ai(`Отправка запроса к OpenAI API с ${messages.length} сообщениями`);
      logger.ai(`API ключ: ${this.apiKey.substring(0, 10)}...`);
      if (images && images.length > 0) {
        logger.ai(`Запрос содержит ${images.length} изображений`);
      }

      const response = await axios.post(
        OPENAI_API_URL,
        requestData,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 60000, // 60 секунд таймаут
        }
      );

      const aiMessage = response.data.choices[0].message.content;
      
      logger.ai(`Получен ответ от AI (${aiMessage.length} символов)`);
      logger.ai(`Использовано токенов: ${response.data.usage?.total_tokens || 'неизвестно'}`);

      return {
        message: aiMessage,
        suggestions: this.generateSuggestions(message, aiMessage),
      };
    } catch (error: any) {
      logger.aiError(`Ошибка при отправке сообщения в AI: ${error.message}`, error);
      
      if (error.response) {
        // Ошибка от сервера OpenAI
        const status = error.response.status;
        const data = error.response.data;
        
        logger.aiError(`HTTP ${status}: ${data.error?.message || 'Неизвестная ошибка сервера'}`, { status, data });
        
        if (status === 401) {
          throw new Error('Неверный API ключ. Проверьте настройки.');
                     } else if (status === 429) {
               const errorType = data.error?.type;
               if (errorType === 'insufficient_quota') {
                 throw new Error('Превышена квота API. Проверьте баланс аккаунта OpenAI и пополните его.');
               } else if (errorType === 'rate_limit_exceeded') {
                 throw new Error('Превышен лимит запросов в минуту. Подождите немного и попробуйте снова.');
               } else {
                 throw new Error('Превышен лимит запросов. Попробуйте позже.');
               }
             } else if (status === 400) {
          throw new Error(`Ошибка запроса: ${data.error?.message || 'Неверные параметры'}`);
        } else {
          throw new Error(`Ошибка сервера: ${status} - ${data.error?.message || 'Неизвестная ошибка'}`);
        }
      } else if (error.request) {
        // Ошибка сети
        logger.aiError('Ошибка сети при запросе к OpenAI API', error.request);
        
        if (error.code === 'ERR_NETWORK') {
          throw new Error('Ошибка сети. Проверьте подключение к интернету и попробуйте снова.');
        } else if (error.code === 'ECONNABORTED') {
          throw new Error('Превышено время ожидания ответа. Попробуйте снова.');
        } else {
          throw new Error(`Ошибка сети: ${error.message || 'Неизвестная ошибка сети'}`);
        }
      } else {
        // Другие ошибки
        logger.aiError('Неизвестная ошибка при работе с AI', error);
        throw new Error(`Ошибка: ${error.message || 'Неизвестная ошибка'}`);
      }
    }
  }

  private async base64ToBlob(base64: string, mimeType: string): Promise<Blob> {
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  }

  private async blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  private generateSuggestions(userMessage: string, aiResponse: string): string[] {
    const suggestions: string[] = [];
    
    if (userMessage.toLowerCase().includes('материал')) {
      suggestions.push('Какие материалы нужны для этой задачи?');
      suggestions.push('Какой бюджет планируется на материалы?');
    }
    
    if (userMessage.toLowerCase().includes('время') || userMessage.toLowerCase().includes('срок')) {
      suggestions.push('Сколько времени займет эта работа?');
      suggestions.push('Какие этапы работы нужно учесть?');
    }
    
    if (userMessage.toLowerCase().includes('стоимость') || userMessage.toLowerCase().includes('цена')) {
      suggestions.push('Какова примерная стоимость работ?');
      suggestions.push('Какие факторы влияют на стоимость?');
    }

    return suggestions.slice(0, 3);
  }

    // Анализирует ответ AI и извлекает документы
  analyzeResponseForDocuments(aiResponse: string, userMessage: string): ProjectDocument | null {
    // Проверяем, содержит ли ответ структурированный документ в новом формате
    const documentMatch = aiResponse.match(/---DOCUMENT_START---\s*DOCUMENT_TYPE:\s*(\w+)\s*TITLE:\s*(.+?)\s*CONTENT:\s*([\s\S]*?)---DOCUMENT_END---/i);
    
    if (documentMatch) {
      const [, documentType, title, content] = documentMatch;
      
      // Определяем тип документа
      let type: ProjectDocument['type'] = 'other';
      switch (documentType.toLowerCase()) {
        case 'invoice':
        case 'инвойс':
        case 'счет':
          type = 'invoice';
          break;
        case 'report':
        case 'отчет':
          type = 'report';
          break;
        case 'plan':
        case 'план':
          type = 'plan';
          break;
        case 'estimate':
        case 'смета':
        case 'оценка':
          type = 'estimate';
          break;
        default:
          type = 'other';
      }

      const filename = `${type}_${Date.now()}.txt`;

      // Добавляем уникальный идентификатор к названию, если оно уже существует
      const baseTitle = title.trim();
      const timestamp = new Date().toLocaleDateString('ru-RU');
      const uniqueTitle = `${baseTitle} (${timestamp})`;

      return {
        id: this.generateId(),
        title: uniqueTitle,
        content: content.trim(),
        type,
        filename,
        createdAt: new Date(),
        description: `Сгенерирован из запроса: ${userMessage.substring(0, 100)}...`,
        generatedFrom: userMessage
      };
    }

    // Fallback: старый метод для обратной совместимости
    const lowerResponse = aiResponse.toLowerCase();
    const lowerMessage = userMessage.toLowerCase();

    // Определяем тип документа по ключевым словам
    let documentType: ProjectDocument['type'] = 'other';
    let title = '';

    if (lowerMessage.includes('инвойс') || lowerMessage.includes('счет') || lowerMessage.includes('invoice') ||
        lowerResponse.includes('инвойс') || lowerResponse.includes('счет') || lowerResponse.includes('invoice') ||
        lowerResponse.includes('rechnung')) {
      documentType = 'invoice';
      title = 'Инвойс';
    } else if (lowerMessage.includes('отчет') || lowerMessage.includes('report') ||
               lowerResponse.includes('отчет') || lowerResponse.includes('report')) {
      documentType = 'report';
      title = 'Отчет';
    } else if (lowerMessage.includes('план') || lowerMessage.includes('plan') ||
               lowerResponse.includes('план') || lowerResponse.includes('plan')) {
      documentType = 'plan';
      title = 'План работ';
    } else if (lowerMessage.includes('смета') || lowerMessage.includes('оценка') || lowerMessage.includes('estimate') ||
               lowerResponse.includes('смета') || lowerResponse.includes('оценка') || lowerResponse.includes('estimate')) {
      documentType = 'estimate';
      title = 'Смета';
    }

    // Проверяем, содержит ли ответ структурированный документ
    const hasStructuredContent =
      lowerResponse.includes('таблица') ||
      lowerResponse.includes('табл.') ||
      lowerResponse.includes('|') ||
      lowerResponse.includes('стоимость') ||
      lowerResponse.includes('материалы') ||
      lowerResponse.includes('работы') ||
      lowerResponse.includes('итого') ||
      lowerResponse.includes('всего') ||
      lowerResponse.includes('сумма') ||
      lowerResponse.includes('количество') ||
      lowerResponse.includes('цена') ||
      lowerResponse.includes('единица') ||
      lowerResponse.includes('наименование') ||
      lowerResponse.includes('beschreibung') ||
      lowerResponse.includes('menge') ||
      lowerResponse.includes('einheitspreis') ||
      lowerResponse.includes('gesamtpreis') ||
      lowerResponse.includes('zwischensumme') ||
      lowerResponse.includes('mwst') ||
      lowerResponse.includes('zahlungsbedingungen') ||
      lowerResponse.includes('bankverbindung');

    if (hasStructuredContent && documentType !== 'other') {
      // Извлекаем только структурированную часть документа
      const structuredContent = this.extractStructuredContent(aiResponse);
      
      if (structuredContent) {
        const filename = `${documentType}_${Date.now()}.txt`;

        return {
          id: this.generateId(),
          title: `${title} - ${new Date().toLocaleDateString('ru-RU')}`,
          content: structuredContent,
          type: documentType,
          filename,
          createdAt: new Date(),
          description: `Сгенерирован из запроса: ${userMessage.substring(0, 100)}...`,
          generatedFrom: userMessage
        };
      }
    }

    return null;
  }

  // Извлекает структурированную часть из ответа AI
  private extractStructuredContent(aiResponse: string): string | null {
    const lines = aiResponse.split('\n');
    let startIndex = -1;
    let endIndex = -1;
    
    // Ищем начало структурированного контента
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      // Ищем заголовки документов или таблицы
      if ((line.includes('**') && (
          line.toLowerCase().includes('rechnung') ||
          line.toLowerCase().includes('инвойс') ||
          line.toLowerCase().includes('счет') ||
          line.toLowerCase().includes('отчет') ||
          line.toLowerCase().includes('план') ||
          line.toLowerCase().includes('смета')
        )) || line.includes('|')) {
        startIndex = i;
        break;
      }
    }
    
    if (startIndex === -1) return null;
    
    // Ищем конец структурированного контента
    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.includes('---') || 
          (line.toLowerCase().includes('mit freundlichen') && line.toLowerCase().includes('grüßen')) ||
          (line.toLowerCase().includes('bei fragen') && line.toLowerCase().includes('zur verfügung')) ||
          (line.toLowerCase().includes('zahlungsbedingungen') && i > startIndex + 5)) {
        endIndex = i;
        break;
      }
    }
    
    if (endIndex === -1) {
      endIndex = lines.length;
    }
    
    // Извлекаем структурированную часть
    const structuredLines = lines.slice(startIndex, endIndex);
    return structuredLines.join('\n').trim();
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Получить информацию о ценах из сообщения пользователя
   */
  private async getPriceInfoFromMessage(message: string): Promise<string | null> {
    // Упрощенное определение товаров - ищем наиболее очевидные товары и бренды
    const messageLower = message.toLowerCase();
    const foundMaterials: string[] = [];
    
    // Простой поиск ключевых товаров (как в универсальном поиске)
    const productKeywords = [
      // Конкретные товары и бренды
      'kaindl arbeitsplatte', 'paulmann urail', 'led spot', 'led-spot',
      'arbeitsplatte', 'kaindl', 'paulmann', 'urail', 'decosystems',
      'iphone', 'samsung galaxy', 'macbook', 'laptop',
      'lampe', 'leuchte', 'led', 'spot', 'licht',
      'sofa', 'tisch', 'stuhl', 'schrank', 'bett',
      'laminat', 'parkett', 'fliesen', 'farbe'
    ];
    
    // Ищем точные совпадения или берем весь запрос пользователя если есть слово "цен" или "прeis"
    if (messageLower.includes('цен') || messageLower.includes('прес') || 
        messageLower.includes('preis') || messageLower.includes('стоим') || 
        messageLower.includes('стоит') || messageLower.includes('купить')) {
      
      // Если пользователь спрашивает о ценах, берем основные слова из его запроса
      let detectedProduct = '';
      
      // Проверяем конкретные товары
      for (const keyword of productKeywords) {
        if (messageLower.includes(keyword)) {
          detectedProduct = keyword;
          break;
        }
      }
      
      // Если не нашли конкретный товар, пытаемся извлечь из контекста
      if (!detectedProduct) {
        // Ищем товары в кавычках или после "на"
        const quoted = message.match(/"([^"]+)"/);
        const afterNa = message.match(/(?:на|для|про)\s+([а-яё\w\s-]+)/i);
        
        if (quoted && quoted[1]) {
          detectedProduct = quoted[1];
        } else if (afterNa && afterNa[1]) {
          detectedProduct = afterNa[1].trim();
        } else {
          // В крайнем случае берем существительные из сообщения
          const words = message.split(/\s+/).filter(word => 
            word.length > 3 && 
            !['цены', 'цена', 'прес', 'стоимость', 'купить', 'найди', 'покажи'].includes(word.toLowerCase())
          );
          if (words.length > 0) {
            detectedProduct = words.slice(0, 3).join(' '); // Берем первые 2-3 слова
          }
        }
      }
      
      if (detectedProduct) {
        foundMaterials.push(detectedProduct);
      }
    }
    
    if (foundMaterials.length === 0) {
      return null;
    }
    
    // Получаем информацию о ценах из базы данных
    const priceInfos = await PriceService.getPricesForMaterials(foundMaterials);
    
    // Используем ТОЧНО ТАКОЙ ЖЕ универсальный поиск как в интерфейсе
    let realPricesInfo = '';
    
    // Берем первый найденный материал и ищем его целиком (без разбивки на слова)
    if (foundMaterials.length > 0) {
      const mainMaterial = foundMaterials[0]; // Используем основной материал
      
      try {
        logger.info(`AI: Используем универсальный поиск (как в UI) для: ${mainMaterial}`);
        
        // ТОЧНО такой же вызов как в универсальном поиске интерфейса
        const searchResults = await WebSearchService.searchPrices(mainMaterial, 'germany');
        
        if (searchResults && searchResults.length > 0) {
          realPricesInfo += `\n🔍 НАЙДЕННЫЕ ЦЕНЫ ДЛЯ "${mainMaterial.toUpperCase()}":\n`;
          
          // Показываем ВСЕ результаты как в интерфейсе
          realPricesInfo += `💰 РЕЗУЛЬТАТЫ ПОИСКА:\n`;
          searchResults.slice(0, 6).forEach(price => { // Берем первые 6 как в UI
            logger.info(`AI получил ссылку: ${price.url} для магазина ${price.store}`);
            if (price.url.includes('%C3%A4') || price.url.includes('%C3%BC') || price.url.includes('%C3%B6')) {
              logger.info(`⚠️ ВНИМАНИЕ: Ссылка содержит немецкие символы! AI НЕ ДОЛЖЕН их обрезать: ${price.url}`);
            }
            realPricesInfo += `🏪 ${price.store}: ${price.material} - ${price.price}\n`;
            realPricesInfo += `   Ссылка: ${price.url} ← КОПИРУЙ ТОЧНО! НЕ ОБРЕЗАЙ!\n`;
          });
          realPricesInfo += '\n';
          
          // ЭКСТРЕННО СТРОГИЕ инструкции для AI по ссылкам  
          realPricesInfo += `🆘 ЭКСТРЕННО ВАЖНЫЕ ИНСТРУКЦИИ ДЛЯ AI - НЕ ОБРЕЗАЙ ССЫЛКИ!\n`;
          realPricesInfo += `\n❌ КОНКРЕТНО ЗАПРЕЩЕНО:\n`;
          realPricesInfo += `- Oberfr%C3%A4se → Oberfr (НЕПРАВИЛЬНО! НЕ ОБРЕЗАЙ!)\n`;
          realPricesInfo += `- %C3%A4se → пустота (НЕПРАВИЛЬНО! НЕ УБИРАЙ!)\n`;
          realPricesInfo += `- search/Oberfr%C3%A4se/ → search/Oberfr/ (ЗАПРЕЩЕНО!)\n`;
          realPricesInfo += `\n✅ ОБЯЗАТЕЛЬНО ПРАВИЛЬНО:\n`;
          realPricesInfo += `- КОПИРУЙ ссылки ТОЧНО как указано выше - с %C3%A4se на конце!\n`;
          realPricesInfo += `- СОХРАНЯЙ полностью: Oberfr%C3%A4se (не обрезай %C3%A4se!)\n`;
          realPricesInfo += `- ИСПОЛЬЗУЙ полные URL из результатов поиска выше без изменений\n`;
          realPricesInfo += `- Покажи пользователю ВСЕ найденные результаты точно как указано выше\n`;
          realPricesInfo += `- Сравни цены и найди лучшие предложения\n`;
          realPricesInfo += `- Дай практические рекомендации по выбору магазина\n\n`;
        } else {
          realPricesInfo += `\n❌ Поиск не дал результатов для: ${mainMaterial}\n`;
        }
        
      } catch (error) {
        logger.error(`AI: Ошибка универсального поиска для ${mainMaterial}: ${error}`);
        realPricesInfo += `\n❌ Ошибка поиска для: ${mainMaterial}\n`;
      }
    }
    
    // Получаем дополнительную информацию через обычный веб-поиск (если реальных цен мало)
    const webSearchInfo = await WebSearchService.getPriceInfoForAI(foundMaterials);
    
    // Формируем итоговую строку
    let result = `НАЙДЕННЫЕ МАТЕРИАЛЫ В СООБЩЕНИИ: ${foundMaterials.join(', ')}\n`;
    
    // Добавляем реальные цены в приоритете
    if (realPricesInfo) {
      result += `\n🚀 АКТУАЛЬНЫЕ ЦЕНЫ ИЗ МАГАЗИНОВ:${realPricesInfo}`;
      result += `\n✅ ИНСТРУКЦИЯ: ОБЯЗАТЕЛЬНО используй эти реальные цены в ответе! Покажи пользователю конкретные цены и магазины!\n\n`;
    }
    
    if (priceInfos.length > 0) {
      const priceInfoStrings = priceInfos.map(info => 
        `${info.material}: ${info.priceRange} за ${info.unit} (${info.source})`
      );
      result += `СПРАВОЧНАЯ БАЗА ЦЕН:\n${priceInfoStrings.join('\n')}\n\n`;
    }
    
    result += webSearchInfo;
    
    return result;
  }
} 