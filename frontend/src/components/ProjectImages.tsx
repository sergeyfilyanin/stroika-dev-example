import React, { useState } from 'react';
import { X, Download, Eye, Trash2 } from 'lucide-react';
import { ProjectImage } from '../types';
import { getFullImageUrl, createImageErrorHandler, testImageUrls } from '../utils/imageUtils';

interface ProjectImagesProps {
  images: ProjectImage[];
  onDeleteImage: (imageId: string) => void;
  onUpdateImage: (imageId: string, updates: Partial<ProjectImage>) => void;
}

const ProjectImages: React.FC<ProjectImagesProps> = ({
  images,
  onDeleteImage,
  onUpdateImage
}) => {
  const [selectedImage, setSelectedImage] = useState<ProjectImage | null>(null);
  const [editingImage, setEditingImage] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');

  const handleEdit = (image: ProjectImage) => {
    setEditingImage(image.id);
    setEditDescription(image.description || '');
  };

  const handleSaveEdit = () => {
    if (editingImage) {
      onUpdateImage(editingImage, { description: editDescription });
      setEditingImage(null);
      setEditDescription('');
    }
  };

  const handleCancelEdit = () => {
    setEditingImage(null);
    setEditDescription('');
  };

  const downloadImage = (image: ProjectImage) => {
    try {
      const link = document.createElement('a');
      link.href = getFullImageUrl(image.url);
      link.download = image.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Ошибка при скачивании изображения:', error);
      alert('Ошибка при скачивании изображения');
    }
  };

  // Тестируем формирование URL в development режиме
  React.useEffect(() => {
    if (process.env.NODE_ENV === 'development' && images.length > 0) {
      console.log('=== Отладка изображений в ProjectImages ===');
      console.log('Первое изображение:', images[0]);
      testImageUrls();
    }
  }, [images]);

  if (images.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Eye className="w-8 h-8 text-gray-400" />
        </div>
        <p className="text-gray-500">Нет изображений в проекте</p>
        <p className="text-sm text-gray-400 mt-1">
          Добавьте изображения через чат с AI
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Изображения проекта ({images.length})</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {images.map((image) => (
          <div key={image.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            {/* Изображение */}
            <div className="relative group">
              <img
                src={getFullImageUrl(image.url)}
                alt={image.filename}
                className="w-full h-48 object-cover cursor-pointer"
                onClick={() => setSelectedImage(image)}
                onError={createImageErrorHandler(image.filename)}
              />
              
              {/* Оверлей с действиями */}
              <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-200 flex items-center justify-center">
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex space-x-2">
                  <button
                    onClick={() => setSelectedImage(image)}
                    className="p-2 bg-white rounded-full text-gray-700 hover:text-gray-900 transition-colors"
                    title="Просмотреть"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => downloadImage(image)}
                    className="p-2 bg-white rounded-full text-gray-700 hover:text-gray-900 transition-colors"
                    title="Скачать"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDeleteImage(image.id)}
                    className="p-2 bg-red-500 rounded-full text-white hover:bg-red-600 transition-colors"
                    title="Удалить"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Информация об изображении */}
            <div className="p-3">
              <div className="flex items-start justify-between mb-2">
                <h4 className="text-sm font-medium text-gray-900 truncate">
                  {image.filename}
                </h4>
                <button
                  onClick={() => handleEdit(image)}
                  className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
                >
                  Редактировать
                </button>
              </div>

              {/* Описание */}
              {editingImage === image.id ? (
                <div className="space-y-2">
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Добавьте описание..."
                    className="w-full text-xs border border-gray-300 rounded px-2 py-1 resize-none"
                    rows={2}
                  />
                  <div className="flex space-x-2">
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
                </div>
              ) : (
                <p className="text-xs text-gray-600 line-clamp-2">
                  {image.description || 'Нет описания'}
                </p>
              )}

              <p className="text-xs text-gray-500 mt-2">
                {new Date(image.uploadedAt).toLocaleDateString('ru-RU')}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Модальное окно просмотра изображения */}
      {selectedImage && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl max-h-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold">{selectedImage.filename}</h3>
              <button
                onClick={() => setSelectedImage(null)}
                className="p-2 text-gray-500 hover:text-gray-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4">
              <img
                src={getFullImageUrl(selectedImage.url)}
                alt={selectedImage.filename}
                className="w-full h-auto max-h-96 object-contain rounded"
                onError={createImageErrorHandler(selectedImage.filename)}
              />
              
              {selectedImage.description && (
                <div className="mt-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Описание:</h4>
                  <p className="text-sm text-gray-600">{selectedImage.description}</p>
                </div>
              )}
              
              <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
                <span>Загружено: {new Date(selectedImage.uploadedAt).toLocaleString('ru-RU')}</span>
                <button
                  onClick={() => downloadImage(selectedImage)}
                  className="flex items-center space-x-1 text-primary-600 hover:text-primary-700 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Скачать</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectImages; 