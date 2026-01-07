import { logger } from './loggerService';

export interface PriceInfo {
  material: string;
  priceRange: string;
  unit: string;
  source: string;
  lastUpdated: string;
}

export class PriceService {
  private static readonly PRICE_API_URL = 'https://api.example.com/prices'; // Замените на реальный API
  
  // Кэш цен для быстрого доступа
  private static priceCache: Map<string, PriceInfo> = new Map();
  
  // Примерные цены (обновляются периодически)
  private static readonly PRICE_DATABASE: Record<string, PriceInfo> = {
    'цемент': {
      material: 'Цемент',
      priceRange: '€3-8',
      unit: 'мешок 25кг',
      source: 'OBI, Bauhaus',
      lastUpdated: new Date().toISOString()
    },
    'песок': {
      material: 'Песок',
      priceRange: '€5-15',
      unit: 'тонна',
      source: 'Строительные магазины',
      lastUpdated: new Date().toISOString()
    },
    'кирпич': {
      material: 'Кирпич',
      priceRange: '€0.30-1.50',
      unit: 'штука',
      source: 'Bauhaus, Hornbach',
      lastUpdated: new Date().toISOString()
    },
    'бетон': {
      material: 'Бетон',
      priceRange: '€80-120',
      unit: 'м³',
      source: 'Бетонные заводы',
      lastUpdated: new Date().toISOString()
    },
    'гипсокартон': {
      material: 'Гипсокартон',
      priceRange: '€5-15',
      unit: 'лист',
      source: 'OBI, Toom',
      lastUpdated: new Date().toISOString()
    },
    'краска': {
      material: 'Краска',
      priceRange: '€15-40',
      unit: '10л',
      source: 'OBI, Bauhaus',
      lastUpdated: new Date().toISOString()
    },
    'плитка': {
      material: 'Плитка',
      priceRange: '€15-80',
      unit: 'м²',
      source: 'OBI, Bauhaus',
      lastUpdated: new Date().toISOString()
    },
    'ламинат': {
      material: 'Ламинат',
      priceRange: '€15-50',
      unit: 'м²',
      source: 'OBI, Bauhaus',
      lastUpdated: new Date().toISOString()
    },
    'паркет': {
      material: 'Паркет',
      priceRange: '€30-150',
      unit: 'м²',
      source: 'Специализированные магазины',
      lastUpdated: new Date().toISOString()
    },
    'обои': {
      material: 'Обои',
      priceRange: '€10-50',
      unit: 'рулон',
      source: 'OBI, Bauhaus',
      lastUpdated: new Date().toISOString()
    },
    'штукатурка': {
      material: 'Штукатурка',
      priceRange: '€8-20',
      unit: 'мешок 25кг',
      source: 'OBI, Bauhaus',
      lastUpdated: new Date().toISOString()
    },
    'клей': {
      material: 'Клей для плитки',
      priceRange: '€8-25',
      unit: 'мешок 25кг',
      source: 'OBI, Bauhaus',
      lastUpdated: new Date().toISOString()
    },
    'арматура': {
      material: 'Арматура',
      priceRange: '€0.50-2',
      unit: 'метр',
      source: 'Металлобазы',
      lastUpdated: new Date().toISOString()
    },
    'доски': {
      material: 'Доски',
      priceRange: '€2-8',
      unit: 'метр погонный',
      source: 'Пиломатериалы',
      lastUpdated: new Date().toISOString()
    }
  };

  /**
   * Получить информацию о цене материала
   */
  static async getPriceInfo(material: string): Promise<PriceInfo | null> {
    const normalizedMaterial = material.toLowerCase().trim();
    
    // Проверяем кэш
    if (this.priceCache.has(normalizedMaterial)) {
      return this.priceCache.get(normalizedMaterial)!;
    }
    
    // Ищем в базе данных
    for (const [key, priceInfo] of Object.entries(this.PRICE_DATABASE)) {
      if (normalizedMaterial.includes(key) || key.includes(normalizedMaterial)) {
        this.priceCache.set(normalizedMaterial, priceInfo);
        return priceInfo;
      }
    }
    
    // Если не найдено, пытаемся получить из внешнего API
    try {
      const response = await this.fetchFromExternalAPI(material);
      if (response) {
        this.priceCache.set(normalizedMaterial, response);
        return response;
      }
    } catch (error) {
      logger.error(`Ошибка при получении цены для ${material}: ${error}`);
    }
    
    return null;
  }

  /**
   * Получить все доступные материалы
   */
  static getAllMaterials(): string[] {
    return Object.keys(this.PRICE_DATABASE);
  }

  /**
   * Получить примерные цены для списка материалов
   */
  static async getPricesForMaterials(materials: string[]): Promise<PriceInfo[]> {
    const prices: PriceInfo[] = [];
    
    for (const material of materials) {
      const priceInfo = await this.getPriceInfo(material);
      if (priceInfo) {
        prices.push(priceInfo);
      }
    }
    
    return prices;
  }

  /**
   * Получить рекомендации по покупке
   */
  static getPurchaseRecommendations(material: string): string[] {
    const recommendations: string[] = [];
    
    switch (material.toLowerCase()) {
      case 'цемент':
        recommendations.push(
          'Проверьте марку цемента (CEM I, CEM II, CEM III)',
          'Убедитесь в сроке годности',
          'Храните в сухом месте',
          'Рекомендуемые магазины: OBI, Bauhaus, Hornbach'
        );
        break;
      case 'песок':
        recommendations.push(
          'Выберите подходящий тип песка (строительный, речной, карьерный)',
          'Проверьте чистоту и фракцию',
          'Учитывайте доставку при больших объемах',
          'Рекомендуемые поставщики: местные карьеры, строительные базы'
        );
        break;
      case 'кирпич':
        recommendations.push(
          'Выберите тип кирпича (красный, силикатный, облицовочный)',
          'Проверьте прочность (M100, M150, M200)',
          'Учитывайте морозостойкость',
          'Рекомендуемые магазины: Bauhaus, Hornbach, специализированные'
        );
        break;
      default:
        recommendations.push(
          'Сравните цены в нескольких магазинах',
          'Проверьте качество и сертификаты',
          'Учитывайте доставку и подъем',
          'Рекомендуемые магазины: OBI, Bauhaus, Hornbach, Toom'
        );
    }
    
    return recommendations;
  }

  /**
   * Получить данные из внешнего API (заглушка)
   */
  private static async fetchFromExternalAPI(material: string): Promise<PriceInfo | null> {
    try {
      // Здесь можно подключить реальный API для получения актуальных цен
      // Например, API строительных магазинов или агрегаторов цен
      
      logger.info(`Попытка получить цену для ${material} из внешнего API`);
      
      // Заглушка - возвращаем null
      return null;
    } catch (error) {
      logger.error(`Ошибка при обращении к внешнему API: ${error}`);
      return null;
    }
  }

  /**
   * Обновить кэш цен
   */
  static clearCache(): void {
    this.priceCache.clear();
    logger.info('Кэш цен очищен');
  }
} 