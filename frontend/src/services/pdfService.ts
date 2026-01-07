import { ProjectDocument } from '../types';

export class PDFService {
  // Генерирует PDF из текстового документа
  static async generatePDF(document: ProjectDocument): Promise<Blob> {
    return this.generateSimplePDF(document);
  }

  private static getDocumentTypeLabel(type: ProjectDocument['type']): string {
    switch (type) {
      case 'invoice':
        return 'Invoice / Bill';
      case 'report':
        return 'Report';
      case 'plan':
        return 'Work Plan';
      case 'estimate':
        return 'Estimate / Quote';
      default:
        return 'Document';
    }
  }

  // Простой метод генерации PDF через HTML
  static async generateSimplePDF(document: ProjectDocument): Promise<Blob> {
    try {
      // Динамически импортируем jsPDF
      const jsPDF = (await import('jspdf')).default;
      
      // Создаем новый PDF документ с правильной кодировкой
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      // Настройки страницы
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      const lineHeight = 7;
      let yPosition = margin;
      
      // Добавляем заголовок
      pdf.setFontSize(18);
      pdf.setFont('helvetica', 'bold');
      pdf.text(document.title, pageWidth / 2, yPosition, { align: 'center' });
      yPosition += lineHeight * 2;
      
      // Добавляем подзаголовок
      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Type: ${this.getDocumentTypeLabel(document.type)}`, margin, yPosition);
      yPosition += lineHeight;
      pdf.text(`Created: ${new Date(document.createdAt).toLocaleDateString('en-US')}`, margin, yPosition);
      yPosition += lineHeight * 2;
      
      // Добавляем контент
      pdf.setFontSize(10);
      const contentLines = this.formatContentForPDF(document.content);
      
      for (const line of contentLines) {
        // Проверяем, не выходит ли текст за пределы страницы
        if (yPosition > pageHeight - margin) {
          pdf.addPage();
          yPosition = margin;
        }
        
        if (line.type === 'header') {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
          pdf.text(line.text, margin, yPosition);
          yPosition += lineHeight * 1.5;
        } else if (line.type === 'table' && line.tableData) {
          // Обрабатываем таблицы
          if (line.tableData.length > 0) {
            yPosition = this.addTableToPDF(pdf, line.tableData, margin, yPosition, pageWidth - 2 * margin);
          }
        } else {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
          pdf.text(line.text, margin, yPosition);
          yPosition += lineHeight;
        }
      }
      
      // Добавляем футер
      if (yPosition > pageHeight - margin - 20) {
        pdf.addPage();
        yPosition = margin;
      }
      
      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'italic');
      pdf.text('Document generated automatically', margin, pageHeight - 10);
      pdf.text(`ID: ${document.id}`, pageWidth - margin - 20, pageHeight - 10, { align: 'right' });
      
      // Возвращаем PDF как blob
      return pdf.output('blob');
      
    } catch (error) {
      console.error('Ошибка при генерации PDF:', error);
      // Fallback: возвращаем HTML если PDF не удалось создать
      return this.generateHTMLFallback(document);
    }
  }
  
  private static generateHTMLFallback(document: ProjectDocument): Blob {
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="ru">
        <head>
          <meta charset="UTF-8">
          <title>${document.title}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 40px; line-height: 1.6; color: #333; }
            .header { border-bottom: 2px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: bold; color: #2563eb; margin-bottom: 5px; }
            .subtitle { font-size: 16px; color: #6b7280; margin-bottom: 10px; }
            .date { font-size: 14px; color: #9ca3af; }
            .content { margin-bottom: 30px; }
            .footer { border-top: 1px solid #e5e7eb; padding-top: 20px; font-size: 12px; color: #6b7280; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            td, th { border: 1px solid #d1d5db; padding: 8px 12px; text-align: left; }
            th { background-color: #f3f4f6; font-weight: bold; }
            .total-row { font-weight: bold; background-color: #fef3c7; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">${document.title}</div>
            <div class="subtitle">${this.getDocumentTypeLabel(document.type)}</div>
            <div class="date">Created: ${new Date(document.createdAt).toLocaleDateString('en-US')}</div>
          </div>
          <div class="content">${this.formatContent(document.content)}</div>
          <div class="footer">
            <p>Document generated automatically</p>
            <p>Type: ${this.getDocumentTypeLabel(document.type)} | ID: ${document.id}</p>
          </div>
        </body>
      </html>
    `;
    return new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  }
  
  private static formatContentForPDF(content: string): Array<{type: 'text' | 'header' | 'table', text: string, tableData?: string[][]}> {
    const lines = content.split('\n');
    const result: Array<{type: 'text' | 'header' | 'table', text: string, tableData?: string[][]}> = [];
    let currentTable: string[][] = [];
    let inTable = false;
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Проверяем, является ли это строкой таблицы (содержит | и не пустая)
      const isTableRow = trimmedLine.includes('|') && trimmedLine.replace(/\|/g, '').trim().length > 0;
      
      if (trimmedLine.includes('**') && trimmedLine.replace(/\*\*/g, '').trim() && !isTableRow) {
        // Это заголовок (не в таблице)
        if (inTable && currentTable.length > 0) {
          result.push({
            type: 'table',
            text: 'table',
            tableData: currentTable
          });
          currentTable = [];
          inTable = false;
        }
        result.push({
          type: 'header',
          text: trimmedLine.replace(/\*\*/g, '').trim()
        });
      } else if (isTableRow) {
        // Это строка таблицы
        if (!inTable) {
          inTable = true;
        }
        
        // Убираем лишние пробелы и символы
        const cells = trimmedLine
          .split('|')
          .map(cell => cell.trim())
          .filter(cell => cell && !cell.match(/^[-|]+$/)) // Убираем строки только с дефисами
          .map(cell => cell.replace(/\*\*/g, '').trim()); // Убираем markdown
        
        if (cells.length > 0) {
          currentTable.push(cells);
        }
      } else if (trimmedLine && !trimmedLine.match(/^[-|]+$/)) {
        // Обычный текст (не разделители таблицы)
        if (inTable && currentTable.length > 0) {
          result.push({
            type: 'table',
            text: 'table',
            tableData: currentTable
          });
          currentTable = [];
          inTable = false;
        }
        result.push({
          type: 'text',
          text: trimmedLine
        });
      }
    }
    
    // Если таблица была в конце
    if (inTable && currentTable.length > 0) {
      result.push({
        type: 'table',
        text: 'table',
        tableData: currentTable
      });
    }
    
    return result;
  }
  
  private static parseTableForPDF(tableLine: string): string[][] {
    const cells = tableLine.split('|').map(cell => cell.trim()).filter(cell => cell);
    return [cells];
  }
  
  private static addTableToPDF(pdf: any, tableData: string[][], x: number, y: number, width: number): number {
    const cellHeight = 12;
    const cellPadding = 4;
    const headerHeight = 15;
    
    // Проверяем, не выходит ли таблица за пределы страницы
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 20;
    const tableHeight = tableData.length * cellHeight + headerHeight;
    
    if (y + tableHeight > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
    
    for (let i = 0; i < tableData.length; i++) {
      const row = tableData[i];
      const cellWidth = width / row.length;
      const isHeader = i === 0;
      const currentCellHeight = isHeader ? headerHeight : cellHeight;
      
      for (let j = 0; j < row.length; j++) {
        const cellX = x + j * cellWidth;
        const cellY = y + i * cellHeight + (isHeader ? 0 : headerHeight);
        
        // Рисуем границы ячейки
        pdf.rect(cellX, cellY, cellWidth, currentCellHeight);
        
        // Добавляем текст в ячейку
        const cellText = row[j].replace(/\*\*/g, ''); // Убираем markdown
        
        // Определяем стиль текста
        let fontSize = 9;
        let fontWeight = 'normal';
        let textColor = [0, 0, 0]; // Черный текст
        
        if (isHeader) {
          // Заголовок таблицы - жирный, увеличенный шрифт
          fontSize = 11;
          fontWeight = 'bold';
        } else {
          // Проверяем, является ли это итоговой строкой
          const isTotalRow = cellText.toLowerCase().includes('total') || 
                            cellText.toLowerCase().includes('sum') || 
                            cellText.toLowerCase().includes('gesamt') ||
                            cellText.toLowerCase().includes('итого') ||
                            cellText.toLowerCase().includes('subtotal') ||
                            cellText.toLowerCase().includes('vat');
          
          if (isTotalRow) {
            // Итоговая строка - жирный, увеличенный шрифт
            fontSize = 11;
            fontWeight = 'bold';
          }
        }
        
        // Применяем стиль
        pdf.setFontSize(fontSize);
        pdf.setFont('helvetica', fontWeight);
        pdf.setTextColor(textColor[0], textColor[1], textColor[2]);
        
        // Проверяем, помещается ли текст в ячейку
        const textWidth = pdf.getTextWidth(cellText);
        let textX = cellX + cellPadding;
        let textY = cellY + currentCellHeight / 2 + 3;
        
        // Если текст не помещается, уменьшаем шрифт или обрезаем
        if (textWidth > cellWidth - 2 * cellPadding) {
          // Пытаемся уменьшить шрифт
          const originalFontSize = pdf.getFontSize();
          let newFontSize = originalFontSize;
          while (newFontSize > 6 && pdf.getTextWidth(cellText) > cellWidth - 2 * cellPadding) {
            newFontSize -= 0.5;
            pdf.setFontSize(newFontSize);
          }
          
          // Если все еще не помещается, обрезаем текст
          if (pdf.getTextWidth(cellText) > cellWidth - 2 * cellPadding) {
            let truncatedText = cellText;
            while (pdf.getTextWidth(truncatedText + '...') > cellWidth - 2 * cellPadding && truncatedText.length > 0) {
              truncatedText = truncatedText.slice(0, -1);
            }
            pdf.text(truncatedText + '...', textX, textY);
          } else {
            pdf.text(cellText, textX, textY);
          }
          
          // Возвращаем исходный размер шрифта
          pdf.setFontSize(originalFontSize);
        } else {
          // Текст помещается, центрируем его
          textX = cellX + (cellWidth - textWidth) / 2;
          pdf.text(cellText, textX, textY);
        }
      }
    }
    
    return y + tableData.length * cellHeight + headerHeight + 10; // Убрал отступ после заголовков
  }

  private static formatContent(content: string): string {
    // Форматируем контент для лучшего отображения
    let formatted = content;
    
    // Обрабатываем заголовки с **
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<h2>$1</h2>');
    
    // Обрабатываем таблицы
    const lines = formatted.split('\n');
    let inTable = false;
    let tableHtml = '';
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (line.includes('|')) {
        if (!inTable) {
          inTable = true;
          tableHtml = '<table>';
        }
        
        const cells = line.split('|').map(cell => cell.trim()).filter(cell => cell);
        if (cells.length > 0) {
          tableHtml += '<tr>';
          cells.forEach(cell => {
            if (cell.includes('**')) {
              // Это заголовок таблицы или итоговая строка
              const cleanCell = cell.replace(/\*\*/g, '');
              tableHtml += `<th>${cleanCell}</th>`;
            } else {
              tableHtml += `<td>${cell}</td>`;
            }
          });
          tableHtml += '</tr>';
        }
      } else if (inTable && line === '') {
        // Пустая строка после таблицы - закрываем таблицу
        inTable = false;
        tableHtml += '</table>';
        lines[i] = tableHtml;
        tableHtml = '';
      } else if (inTable) {
        // Закрываем таблицу если больше нет строк с |
        inTable = false;
        tableHtml += '</table>';
        lines[i-1] = tableHtml;
        tableHtml = '';
      }
    }
    
    // Если таблица была в конце, закрываем её
    if (inTable) {
      tableHtml += '</table>';
      lines[lines.length - 1] = tableHtml;
    }
    
    formatted = lines.join('\n');
    
    // Дополнительное форматирование
    formatted = formatted
      .replace(/\n/g, '<br>')
      .replace(/(\d+\.\d+)/g, '<strong>$1</strong>') // Выделяем цены
      .replace(/(Итого|Всего|Сумма|Zwischensumme|MwSt|Gesamt):/gi, '<strong>$1:</strong>') // Выделяем итоги
      .replace(/([А-Я][а-я]+|[A-Z][a-z]+):/g, '<strong>$1:</strong>'); // Выделяем заголовки
    
    return formatted;
  }
} 