import React, { useState, useEffect } from 'react';
import { Book } from '../types/index';
import { getData, saveData } from '../services/storageService';
import ImportExportButton from '../components/import-export/ImportExportButton';
import ImportModal from '../components/import-export/ImportModal';
import ExportModal from '../components/import-export/ExportModal';
import { dataManager } from '../core/data/DataManager';
import { FileFormat } from '../components/import-export/ImportExportButton';
import './ReadingManagementPage.css';

const ReadingManagementPage: React.FC = () => {
  const [books, setBooks] = useState<Book[]>([]);
  const [newBook, setNewBook] = useState<Partial<Book>>({ 
    title: '',
    author: '',
    category: '',
    status: 'not-started',
    progress: { pages: { current: 0, total: 0 }, percentage: 0, words: { current: 0, total: 0 } },
    rating: 0,
    notes: '',
    tags: [],
    isbn: '',
    coverUrl: '',
    publishDate: Date.now(),
    addedAt: Date.now(),
    ebookDownloaded: false,
    physicalBookPurchased: false,
    referenceRating: 0
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('library');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notesContent, setNotesContent] = useState<string>('');
  
  // 导入导出相关状态
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedImportFormat, setSelectedImportFormat] = useState<FileFormat>('json');
  const [selectedExportFormat, setSelectedExportFormat] = useState<FileFormat>('json');
  const [dataTypes, setDataTypes] = useState<string[]>(['ReadingBooks']);
  const [dataStats, setDataStats] = useState<Record<string, number>>({});
  
  // 更新数据统计
  useEffect(() => {
    setDataStats({
      ReadingBooks: books.length
    });
  }, [books]);

  // 加载书籍数据
  useEffect(() => {
    const loadBooks = async () => {
      const savedBooks = await getData<Book[]>('readingBooks', []);
      setBooks(savedBooks);
    };
    loadBooks();
  }, []);

  // 保存书籍数据
  const saveBooks = async (updatedBooks: Book[]) => {
    await saveData('readingBooks', updatedBooks);
    setBooks(updatedBooks);
  };

  // 处理表单提交
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newBook.title || !newBook.author) return;

    const bookToSave: Book = {
      id: editingId || Date.now().toString(),
      title: newBook.title,
      author: newBook.author,
      category: newBook.category || '',
      status: newBook.status as Book['status'],
      progress: newBook.progress || { pages: { current: 0, total: 0 }, percentage: 0, words: { current: 0, total: 0 } },
      rating: newBook.rating || 0,
      notes: newBook.notes || '',
      tags: newBook.tags || [],
      isbn: newBook.isbn || '',
      coverUrl: newBook.coverUrl || '',
      publishDate: newBook.publishDate || Date.now(),
      addedAt: newBook.addedAt || Date.now(),
      startedAt: newBook.startedAt,
      completedAt: newBook.completedAt,
      ebookDownloaded: newBook.ebookDownloaded || false,
      physicalBookPurchased: newBook.physicalBookPurchased || false,
      referenceRating: newBook.referenceRating || 0
    };

    let updatedBooks;
    if (editingId) {
      updatedBooks = books.map(book => book.id === editingId ? bookToSave : book);
    } else {
      updatedBooks = [...books, bookToSave];
    }

    await saveBooks(updatedBooks);
    resetForm();
  };

  // 重置表单
  const resetForm = () => {
    setNewBook({ 
      title: '',
      author: '',
      category: '',
      status: 'not-started',
      progress: { pages: { current: 0, total: 0 }, percentage: 0, words: { current: 0, total: 0 } },
      rating: 0,
      notes: '',
      tags: [],
      isbn: '',
      coverUrl: '',
      publishDate: Date.now(),
      addedAt: Date.now(),
      ebookDownloaded: false,
      physicalBookPurchased: false,
      referenceRating: 0
    });
    setIsEditing(false);
    setEditingId('');
    setShowForm(false);
  };

  // 编辑书籍
  const handleEdit = (book: Book) => {
    setNewBook(book);
    setIsEditing(true);
    setEditingId(book.id);
    setShowForm(true);
  };

  // 删除书籍
  const handleDelete = async (id: string) => {
    const updatedBooks = books.filter(book => book.id !== id);
    await saveBooks(updatedBooks);
  };

  // 更新阅读状态
  const updateBookStatus = async (id: string, status: Book['status']) => {
    const updatedBooks = books.map(book => {
      if (book.id === id) {
        const updatedBook = {
          ...book,
          status,
          startedAt: status === 'reading' && !book.startedAt ? Date.now() : book.startedAt,
          completedAt: status === 'completed' ? Date.now() : book.completedAt
        };
        
        // 更新进度百分比
        if (status === 'completed') {
          updatedBook.progress = {
            ...updatedBook.progress,
            percentage: 100
          };
        }
        
        return updatedBook;
      }
      return book;
    });
    await saveBooks(updatedBooks);
  };

  // 更新阅读进度
  const updateProgress = async (id: string, progress: Book['progress']) => {
    const updatedBooks = books.map(book => {
      if (book.id === id) {
        const updatedBook = {
          ...book,
          progress
        };
        
        // 如果进度达到100%，自动更新状态为已完成
        if (progress.percentage >= 100 && book.status !== 'completed') {
          updatedBook.status = 'completed';
          updatedBook.completedAt = Date.now();
        } else if (progress.percentage > 0 && progress.percentage < 100 && book.status === 'not-started') {
          updatedBook.status = 'reading';
          updatedBook.startedAt = updatedBook.startedAt || Date.now();
        }
        
        return updatedBook;
      }
      return book;
    });
    await saveBooks(updatedBooks);
  };

  // 过滤书籍
  const filteredBooks = books.filter(book => {
    const matchesSearch = !searchQuery || 
      book.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      book.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
      book.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    if (activeTab === 'reading') {
      return matchesSearch && book.status === 'reading';
    } else if (activeTab === 'want-to-read') {
      return matchesSearch && book.status === 'not-started';
    } else if (activeTab === 'completed') {
      return matchesSearch && book.status === 'completed';
    }
    return matchesSearch;
  });
  
  // 处理导入按钮点击
  const handleImportClick = (format: FileFormat) => {
    setSelectedImportFormat(format);
    setImportModalOpen(true);
  };
  
  // 处理导出按钮点击
  const handleExportClick = (format: FileFormat) => {
    setSelectedExportFormat(format);
    setExportModalOpen(true);
  };
  
  // 处理导入完成
  const handleImportComplete = async (result: any) => {
    console.log('阅读数据导入完成:', result);
    // 重新加载页面数据
    const savedBooks = await getData<Book[]>('readingBooks', []);
    setBooks(savedBooks);
  };
  
  // 处理导入
  const handleImport = async (fileContent: string | ArrayBuffer, format: FileFormat, options: any) => {
    return await dataManager.importData(fileContent, format, {
      mode: options.mode,
      validate: options.validate,
      skipExisting: options.skipExisting,
      progressCallback: options.progressCallback
    });
  };
  
  // 处理导出
  const handleExport = async (options: any) => {
    return await dataManager.exportData({
      types: options.types,
      format: options.format,
      scope: options.scope,
      progressCallback: options.progressCallback
    });
  };

  return (
    <div className="reading-management-page">
      <div className="page-header">
        <div className="flex justify-between items-center">
          <div>
            <h1>阅读管理系统</h1>
            <p>管理你的阅读清单、追踪阅读进度、记录阅读体验</p>
          </div>
          <div className="header-actions flex gap-2">
            <ImportExportButton
              operations={['import', 'export']}
              formats={['json', 'csv', 'excel']}
              onImport={handleImportClick}
              onExport={handleExportClick}
              buttonText="阅读数据管理"
              className=""
            />
            <button 
              className="btn btn-primary" 
              onClick={() => setShowForm(true)}
            >
              添加书籍
            </button>
          </div>
        </div>
      </div>

      <div className="page-content">
        {/* 搜索和筛选 */}
        <div className="filter-section">
          <div className="search-bar">
            <input 
              type="text" 
              placeholder="搜索书籍、作者或标签..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="tab-navigation">
            <button 
              className={`tab-btn ${activeTab === 'library' ? 'active' : ''}`}
              onClick={() => setActiveTab('library')}
            >
              全部书籍
            </button>
            <button 
              className={`tab-btn ${activeTab === 'want-to-read' ? 'active' : ''}`}
              onClick={() => setActiveTab('want-to-read')}
            >
              想读
            </button>
            <button 
              className={`tab-btn ${activeTab === 'reading' ? 'active' : ''}`}
              onClick={() => setActiveTab('reading')}
            >
              在读
            </button>
            <button 
              className={`tab-btn ${activeTab === 'completed' ? 'active' : ''}`}
              onClick={() => setActiveTab('completed')}
            >
              已读
            </button>
          </div>
        </div>

        {/* 表单部分 */}
        {showForm && (
          <div className="form-section">
            <form onSubmit={handleSubmit} className="book-form">
              <div className="form-header">
                <h2>{isEditing ? '编辑书籍' : '添加书籍'}</h2>
                <button 
                  type="button" 
                  className="btn btn-cancel" 
                  onClick={resetForm}
                >
                  取消
                </button>
              </div>
              <div className="form-content">
                <div className="form-row">
                  <div className="form-group">
                    <label>书名</label>
                    <input
                      type="text"
                      value={newBook.title}
                      onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>作者</label>
                    <input
                      type="text"
                      value={newBook.author}
                      onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
                      required
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>ISBN</label>
                    <input
                      type="text"
                      value={newBook.isbn}
                      onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>分类</label>
                    <input
                      type="text"
                      value={newBook.category}
                      onChange={(e) => setNewBook({ ...newBook, category: e.target.value })}
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>豆瓣评分</label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      value={newBook.referenceRating}
                      onChange={(e) => setNewBook({ ...newBook, referenceRating: parseFloat(e.target.value) })}
                    />
                  </div>
                  <div className="form-group">
                    <label>我的评分</label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      value={newBook.rating}
                      onChange={(e) => setNewBook({ ...newBook, rating: parseFloat(e.target.value) })}
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>封面URL</label>
                    <input
                      type="text"
                      value={newBook.coverUrl}
                      onChange={(e) => setNewBook({ ...newBook, coverUrl: e.target.value })}
                      placeholder="https://example.com/book-cover.jpg"
                    />
                  </div>
                  <div className="form-group">
                    <label>状态</label>
                    <select
                      value={newBook.status}
                      onChange={(e) => setNewBook({ ...newBook, status: e.target.value as Book['status'] })}
                    >
                      <option value="not-started">未开始</option>
                      <option value="reading">正在读</option>
                      <option value="completed">已读完</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-section-title">阅读进度</div>
                <div className="form-row">
                  <div className="form-group">
                    <label>当前页码</label>
                    <input
                      type="number"
                      min="0"
                      value={newBook.progress?.pages.current}
                      onChange={(e) => {
                        const current = parseInt(e.target.value);
                        const total = newBook.progress?.pages.total || 0;
                        const percentage = total > 0 ? Math.round((current / total) * 100) : 0;
                        setNewBook({ 
                          ...newBook, 
                          progress: {
                            ...newBook.progress!, 
                            pages: {
                              ...newBook.progress!.pages,
                              current
                            },
                            percentage
                          } 
                        });
                      }}
                    />
                  </div>
                  <div className="form-group">
                    <label>总页码</label>
                    <input
                      type="number"
                      min="0"
                      value={newBook.progress?.pages.total}
                      onChange={(e) => {
                        const total = parseInt(e.target.value);
                        const current = newBook.progress?.pages.current || 0;
                        const percentage = total > 0 ? Math.round((current / total) * 100) : 0;
                        setNewBook({ 
                          ...newBook, 
                          progress: {
                            ...newBook.progress!, 
                            pages: {
                              ...newBook.progress!.pages,
                              total
                            },
                            percentage
                          } 
                        });
                      }}
                    />
                  </div>
                  <div className="form-group">
                    <label>进度百分比</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={newBook.progress?.percentage}
                      onChange={(e) => {
                        const percentage = parseInt(e.target.value);
                        setNewBook({ 
                          ...newBook, 
                          progress: {
                            ...newBook.progress!, 
                            percentage
                          } 
                        });
                      }}
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>已下载电子书</label>
                    <input
                      type="checkbox"
                      checked={newBook.ebookDownloaded}
                      onChange={(e) => setNewBook({ ...newBook, ebookDownloaded: e.target.checked })}
                    />
                  </div>
                  <div className="form-group">
                    <label>已购买纸质书</label>
                    <input
                      type="checkbox"
                      checked={newBook.physicalBookPurchased}
                      onChange={(e) => setNewBook({ ...newBook, physicalBookPurchased: e.target.checked })}
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label>书籍标签（用逗号分隔）</label>
                  <input
                    type="text"
                    placeholder="例如：小说, 科幻, 经典"
                    onChange={(e) => setNewBook({ ...newBook, tags: e.target.value.split(',').map(tag => tag.trim()).filter(Boolean) })}
                  />
                </div>
                
                <div className="form-group">
                  <label>读书笔记</label>
                  <textarea
                    value={newBook.notes}
                    onChange={(e) => setNewBook({ ...newBook, notes: e.target.value })}
                    rows={5}
                    placeholder="记录你的阅读心得..."
                  />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {isEditing ? '更新书籍' : '保存书籍'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 书籍列表 */}
        <div className="books-section">
          <div className="books-grid">
            {filteredBooks.map(book => (
              <div key={book.id} className={`book-card ${book.status}`}>
                {book.coverUrl && (
                  <div className="book-cover">
                    <img src={book.coverUrl} alt={book.title} />
                  </div>
                )}
                <div className="book-info">
                  <h3 className="book-title">{book.title}</h3>
                  <p className="book-author">{book.author}</p>
                  
                  <div className="book-meta">
                    <span className="book-category">{book.category || '未分类'}</span>
                    <div className="book-status">
                      <select
                        value={book.status}
                        onChange={(e) => updateBookStatus(book.id, e.target.value as Book['status'])}
                      >
                        <option value="not-started">想读</option>
                        <option value="reading">在读</option>
                        <option value="completed">已读</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="book-progress">
                    <div className="progress-bar-container">
                      <div 
                        className="progress-bar" 
                        style={{ width: `${book.progress.percentage}%` }}
                      ></div>
                    </div>
                    <div className="progress-text">
                      {book.progress.pages.total > 0 ? 
                        `${book.progress.pages.current}/${book.progress.pages.total} 页` : 
                        `${book.progress.percentage}%`
                      }
                    </div>
                  </div>
                  
                  <div className="book-rating">
                    {book.status === 'completed' && book.rating > 0 && (
                      <span className="my-rating">我的评分: {book.rating}/10</span>
                    )}
                    {book.referenceRating > 0 && (
                      <span className="reference-rating">豆瓣: {book.referenceRating}/10</span>
                    )}
                  </div>
                  
                  {book.tags.length > 0 && (
                    <div className="book-tags">
                      {book.tags.slice(0, 3).map(tag => (
                        <span key={tag} className="tag">{tag}</span>
                      ))}
                      {book.tags.length > 3 && (
                        <span className="tag-more">+{book.tags.length - 3}</span>
                      )}
                    </div>
                  )}
                  
                  <div className="book-actions">
                    <button 
                      className="btn btn-sm btn-primary"
                      onClick={() => handleEdit(book)}
                    >
                      编辑
                    </button>
                    <button 
                      className="btn btn-sm btn-secondary"
                      onClick={() => {
                        setSelectedBook(book);
                        setNotesContent(book.notes);
                        setShowNotesModal(true);
                      }}
                    >
                      查看笔记
                    </button>
                    <button 
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(book.id)}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          {filteredBooks.length === 0 && (
            <div className="empty-state">
              <h3>暂无书籍</h3>
              <p>点击"添加书籍"按钮开始管理你的阅读清单</p>
            </div>
          )}
        </div>
      </div>

      {/* 笔记模态框 */}
      {showNotesModal && selectedBook && (
        <div className="modal-overlay">
          <div className="modal-content notes-modal">
            <div className="modal-header">
              <div className="book-info-header">
                {selectedBook.coverUrl && (
                  <img 
                    src={selectedBook.coverUrl} 
                    alt={selectedBook.title} 
                    className="book-cover-small"
                  />
                )}
                <div className="book-details">
                  <h2>{selectedBook.title}</h2>
                  <p className="book-author">作者：{selectedBook.author}</p>
                  <p className="book-meta">
                    状态：{selectedBook.status === 'not-started' ? '想读' : 
                           selectedBook.status === 'reading' ? '在读' : '已读'} | 
                    进度：{selectedBook.progress.percentage}%
                  </p>
                </div>
              </div>
              <button 
                className="btn btn-close"
                onClick={() => setShowNotesModal(false)}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="book-notes">读书笔记</label>
                <textarea
                  id="book-notes"
                  value={notesContent}
                  onChange={(e) => setNotesContent(e.target.value)}
                  rows={12}
                  placeholder="记录你的阅读心得、划线内容、思考感悟..."
                  className="notes-textarea"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button 
                className="btn btn-secondary"
                onClick={() => setShowNotesModal(false)}
              >
                取消
              </button>
              <button 
                className="btn btn-primary"
                onClick={async () => {
                  if (selectedBook) {
                    const updatedBooks = books.map(book => {
                      if (book.id === selectedBook.id) {
                        return { ...book, notes: notesContent };
                      }
                      return book;
                    });
                    await saveBooks(updatedBooks);
                    setShowNotesModal(false);
                  }
                }}
              >
                保存笔记
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* 导入模态框 */}
      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        format={selectedImportFormat}
        onImportComplete={handleImportComplete}
        onImport={handleImport}
        dataType="reading"
      />
      
      {/* 导出模态框 */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        defaultFormat={selectedExportFormat}
        dataTypes={dataTypes}
        onExport={handleExport}
        dataStats={dataStats}
        dataTypeLabels={{
          ReadingBooks: '阅读书籍'
        }}
      />
  </div>
);
};

export default ReadingManagementPage;