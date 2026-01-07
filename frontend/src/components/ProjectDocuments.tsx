import React, { useState } from 'react';
import { FileText, Download, Eye, Trash2, Edit3, Calendar, FileDown } from 'lucide-react';
import { ProjectDocument } from '../types';
import { PDFService } from '../services/pdfService';

interface ProjectDocumentsProps {
  documents: ProjectDocument[];
  onDeleteDocument: (documentId: string) => void;
  onUpdateDocument: (documentId: string, updates: Partial<ProjectDocument>) => void;
}

const ProjectDocuments: React.FC<ProjectDocumentsProps> = ({
  documents,
  onDeleteDocument,
  onUpdateDocument
}) => {
  const [selectedDocument, setSelectedDocument] = useState<ProjectDocument | null>(null);
  const [editingDocument, setEditingDocument] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const handleEdit = (document: ProjectDocument) => {
    setEditingDocument(document.id);
    setEditTitle(document.title);
    setEditDescription(document.description || '');
  };

  const handleSaveEdit = () => {
    if (editingDocument) {
      onUpdateDocument(editingDocument, { 
        title: editTitle,
        description: editDescription 
      });
      setEditingDocument(null);
      setEditTitle('');
      setEditDescription('');
    }
  };

  const handleCancelEdit = () => {
    setEditingDocument(null);
    setEditTitle('');
    setEditDescription('');
  };

  const downloadDocument = (doc: ProjectDocument) => {
    const blob = new Blob([doc.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const generatePDF = async (doc: ProjectDocument) => {
    try {
      const pdfBlob = await PDFService.generateSimplePDF(doc);
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${doc.title.replace(/[^a-zA-Zа-яА-Я0-9]/g, '_')}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Ошибка при генерации документа:', error);
      alert('Ошибка при генерации документа. Попробуйте еще раз.');
    }
  };

  const getDocumentIcon = (type: ProjectDocument['type']) => {
    switch (type) {
      case 'invoice':
        return <FileText className="w-5 h-5 text-red-500" />;
      case 'report':
        return <FileText className="w-5 h-5 text-blue-500" />;
      case 'plan':
        return <FileText className="w-5 h-5 text-green-500" />;
      case 'estimate':
        return <FileText className="w-5 h-5 text-purple-500" />;
      default:
        return <FileText className="w-5 h-5 text-gray-500" />;
    }
  };

  const getDocumentTypeLabel = (type: ProjectDocument['type']) => {
    switch (type) {
      case 'invoice':
        return 'Инвойс';
      case 'report':
        return 'Отчет';
      case 'plan':
        return 'План';
      case 'estimate':
        return 'Смета';
      default:
        return 'Документ';
    }
  };

  const getDocumentTypeColor = (type: ProjectDocument['type']) => {
    switch (type) {
      case 'invoice':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'report':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'plan':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'estimate':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (documents.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <FileText className="w-8 h-8 text-gray-400" />
        </div>
        <p className="text-gray-500">Нет документов в проекте</p>
        <p className="text-sm text-gray-400 mt-1">
          Документы будут автоматически сохранены при генерации AI
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Документы проекта ({documents.length})</h3>
        <div className="text-sm text-gray-500">
          Сортировка: по дате создания (новые сверху)
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {documents
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((document) => (
          <div key={document.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            {/* Заголовок документа */}
            <div className="p-4 border-b border-gray-100">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center space-x-2">
                  {getDocumentIcon(document.type)}
                  <div className="flex-1 min-w-0">
                    {editingDocument === document.id ? (
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full text-sm font-medium border border-gray-300 rounded px-2 py-1"
                      />
                    ) : (
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {document.title}
                      </h4>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => handleEdit(document)}
                    className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => onDeleteDocument(document.id)}
                    className="text-xs text-red-500 hover:text-red-700 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Тип документа */}
              <div className="flex items-center space-x-2 mb-2">
                <span className={`text-xs px-2 py-1 rounded-full border ${getDocumentTypeColor(document.type)}`}>
                  {getDocumentTypeLabel(document.type)}
                </span>
                <div className="flex items-center space-x-1 text-xs text-gray-500">
                  <Calendar className="w-3 h-3" />
                  <span>{new Date(document.createdAt).toLocaleDateString('ru-RU')}</span>
                </div>
              </div>

              {/* Описание */}
              {editingDocument === document.id ? (
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Добавьте описание..."
                  className="w-full text-xs border border-gray-300 rounded px-2 py-1 resize-none"
                  rows={2}
                />
              ) : (
                <p className="text-xs text-gray-600 line-clamp-2">
                  {document.description || 'Нет описания'}
                </p>
              )}

              {/* Кнопки редактирования */}
              {editingDocument === document.id && (
                <div className="flex space-x-2 mt-2">
                  <button
                    onClick={handleSaveEdit}
                    className="text-xs bg-primary-600 text-white px-2 py-1 rounded hover:bg-primary-700 transition-colors"
                  >
                    Сохранить
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    className="text-xs bg-gray-300 text-gray-700 px-2 py-1 rounded hover:bg-gray-400 transition-colors"
                  >
                    Отмена
                  </button>
                </div>
              )}
            </div>

            {/* Действия */}
            <div className="p-3 bg-gray-50">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">
                  {document.content.length} символов
                </span>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setSelectedDocument(document)}
                    className="p-1 text-gray-600 hover:text-gray-900 transition-colors"
                    title="Просмотреть"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => downloadDocument(document)}
                    className="p-1 text-gray-600 hover:text-gray-900 transition-colors"
                    title="Скачать как текст"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => generatePDF(document)}
                    className="p-1 text-blue-600 hover:text-blue-800 transition-colors"
                    title="Скачать как PDF"
                  >
                    <FileDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Модальное окно просмотра документа */}
      {selectedDocument && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl max-h-full overflow-hidden w-full">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <div className="flex items-center space-x-3">
                {getDocumentIcon(selectedDocument.type)}
                <div>
                  <h3 className="text-lg font-semibold">{selectedDocument.title}</h3>
                  <div className="flex items-center space-x-2 text-sm text-gray-500">
                    <span className={`px-2 py-1 rounded-full border ${getDocumentTypeColor(selectedDocument.type)}`}>
                      {getDocumentTypeLabel(selectedDocument.type)}
                    </span>
                    <span>{new Date(selectedDocument.createdAt).toLocaleString('ru-RU')}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedDocument(null)}
                className="p-2 text-gray-500 hover:text-gray-700 transition-colors"
              >
                <span className="text-2xl">&times;</span>
              </button>
            </div>
            
            <div className="p-4 max-h-96 overflow-y-auto">
              {selectedDocument.description && (
                <div className="mb-4 p-3 bg-gray-50 rounded">
                  <h4 className="text-sm font-medium text-gray-700 mb-1">Описание:</h4>
                  <p className="text-sm text-gray-600">{selectedDocument.description}</p>
                </div>
              )}
              
              <div className="bg-gray-50 p-4 rounded border">
                <pre className="text-sm text-gray-800 whitespace-pre-wrap font-mono">
                  {selectedDocument.content}
                </pre>
              </div>
              
                                   <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
                       <span>Размер: {selectedDocument.content.length} символов</span>
                       <div className="flex space-x-3">
                         <button
                           onClick={() => downloadDocument(selectedDocument)}
                           className="flex items-center space-x-1 text-primary-600 hover:text-primary-700 transition-colors"
                         >
                           <Download className="w-4 h-4" />
                           <span>Текст</span>
                         </button>
                                                   <button
                            onClick={() => generatePDF(selectedDocument)}
                            className="flex items-center space-x-1 text-blue-600 hover:text-blue-700 transition-colors"
                          >
                            <FileDown className="w-4 h-4" />
                            <span>PDF</span>
                          </button>
                       </div>
                     </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectDocuments; 