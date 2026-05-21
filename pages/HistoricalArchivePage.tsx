import React, { useState, useEffect } from 'react';
import { HistoricalPerson, HistoricalEvent, HistoricalDocument } from '../types';
import { saveData, getData } from '../services/storageService';
import './HistoricalArchivePage.css';

const HistoricalArchivePage: React.FC = () => {
  const [people, setPeople] = useState<HistoricalPerson[]>([]);
  const [events, setEvents] = useState<HistoricalEvent[]>([]);
  const [documents, setDocuments] = useState<HistoricalDocument[]>([]);
  
  const [activeTab, setActiveTab] = useState<'people' | 'events' | 'documents'>('people');
  
  const [editingPerson, setEditingPerson] = useState<HistoricalPerson | null>(null);
  const [editingEvent, setEditingEvent] = useState<HistoricalEvent | null>(null);
  const [editingDocument, setEditingDocument] = useState<HistoricalDocument | null>(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // 人物表单数据
  const [personFormData, setPersonFormData] = useState<{
    name: string;
    birthYear: number;
    deathYear: number;
    nationality: string;
    events: string;
    notes: string;
    recentlyReading: boolean;
    tags: string;
    avatarUrl?: string;
  }>({
    name: '',
    birthYear: 0,
    deathYear: 0,
    nationality: '',
    events: '',
    notes: '',
    recentlyReading: false,
    tags: '',
    avatarUrl: undefined
  });
  
  // 事件表单数据
  const [eventFormData, setEventFormData] = useState<{
    name: string;
    date: number;
    location: string;
    modernCountry: string;
    historicalCountry: string;
    city: string;
    people: string;
    description: string;
    sources: string;
    isFavorite: boolean;
  }>({
    name: '',
    date: Date.now(),
    location: '',
    modernCountry: '',
    historicalCountry: '',
    city: '',
    people: '',
    description: '',
    sources: '',
    isFavorite: false
  });
  
  // 文档表单数据
  const [documentFormData, setDocumentFormData] = useState<{
    title: string;
    author: string;
    historicalCountry: string;
    coverUrl?: string;
    isFavorite: boolean;
    readDate?: number;
    notes: string;
    relatedEvents: string;
    relatedPeople: string;
  }>({
    title: '',
    author: '',
    historicalCountry: '',
    coverUrl: undefined,
    isFavorite: false,
    readDate: undefined,
    notes: '',
    relatedEvents: '',
    relatedPeople: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      const savedPeople = await getData<HistoricalPerson[]>('historicalPeople', []);
      const savedEvents = await getData<HistoricalEvent[]>('historicalEvents', []);
      const savedDocuments = await getData<HistoricalDocument[]>('historicalDocuments', []);
      setPeople(savedPeople);
      setEvents(savedEvents);
      setDocuments(savedDocuments);
    };
    fetchData();
  }, []);

  // 人物相关函数
  const handleSavePerson = async () => {
    const newPerson: HistoricalPerson = {
      id: editingPerson?.id || crypto.randomUUID(),
      ...personFormData,
      events: personFormData.events.split(',').map(event => event.trim()).filter(event => event),
      tags: personFormData.tags.split(',').map(tag => tag.trim()).filter(tag => tag)
    };

    let updatedPeople;
    if (editingPerson) {
      updatedPeople = people.map(person => 
        person.id === editingPerson.id ? newPerson : person
      );
    } else {
      updatedPeople = [...people, newPerson];
    }

    await saveData('historicalPeople', updatedPeople);
    setPeople(updatedPeople);
    setIsModalOpen(false);
    resetPersonForm();
  };

  const handleDeletePerson = async (id: string) => {
    const updatedPeople = people.filter(person => person.id !== id);
    await saveData('historicalPeople', updatedPeople);
    setPeople(updatedPeople);
  };

  const handleEditPerson = (person: HistoricalPerson) => {
    setEditingPerson(person);
    setPersonFormData({
      name: person.name,
      birthYear: person.birthYear,
      deathYear: person.deathYear,
      nationality: person.nationality,
      events: person.events.join(', '),
      notes: person.notes,
      recentlyReading: person.recentlyReading,
      tags: person.tags.join(', '),
      avatarUrl: person.avatarUrl
    });
    setIsModalOpen(true);
  };

  const resetPersonForm = () => {
    setPersonFormData({
      name: '',
      birthYear: 0,
      deathYear: 0,
      nationality: '',
      events: '',
      notes: '',
      recentlyReading: false,
      tags: '',
      avatarUrl: undefined
    });
    setEditingPerson(null);
  };

  // 事件相关函数
  const handleSaveEvent = async () => {
    const newEvent: HistoricalEvent = {
      id: editingEvent?.id || crypto.randomUUID(),
      ...eventFormData,
      people: eventFormData.people.split(',').map(person => person.trim()).filter(person => person),
      sources: eventFormData.sources.split(',').map(source => source.trim()).filter(source => source)
    };

    let updatedEvents;
    if (editingEvent) {
      updatedEvents = events.map(event => 
        event.id === editingEvent.id ? newEvent : event
      );
    } else {
      updatedEvents = [...events, newEvent];
    }

    await saveData('historicalEvents', updatedEvents);
    setEvents(updatedEvents);
    setIsModalOpen(false);
    resetEventForm();
  };

  const handleDeleteEvent = async (id: string) => {
    const updatedEvents = events.filter(event => event.id !== id);
    await saveData('historicalEvents', updatedEvents);
    setEvents(updatedEvents);
  };

  const handleEditEvent = (event: HistoricalEvent) => {
    setEditingEvent(event);
    setEventFormData({
      name: event.name,
      date: event.date,
      location: event.location,
      modernCountry: event.modernCountry,
      historicalCountry: event.historicalCountry,
      city: event.city,
      people: event.people.join(', '),
      description: event.description,
      sources: event.sources.join(', '),
      isFavorite: event.isFavorite
    });
    setIsModalOpen(true);
  };

  const resetEventForm = () => {
    setEventFormData({
      name: '',
      date: Date.now(),
      location: '',
      modernCountry: '',
      historicalCountry: '',
      city: '',
      people: '',
      description: '',
      sources: '',
      isFavorite: false
    });
    setEditingEvent(null);
  };

  // 文档相关函数
  const handleSaveDocument = async () => {
    const newDocument: HistoricalDocument = {
      id: editingDocument?.id || crypto.randomUUID(),
      ...documentFormData,
      relatedEvents: documentFormData.relatedEvents.split(',').map(event => event.trim()).filter(event => event),
      relatedPeople: documentFormData.relatedPeople.split(',').map(person => person.trim()).filter(person => person)
    };

    let updatedDocuments;
    if (editingDocument) {
      updatedDocuments = documents.map(document => 
        document.id === editingDocument.id ? newDocument : document
      );
    } else {
      updatedDocuments = [...documents, newDocument];
    }

    await saveData('historicalDocuments', updatedDocuments);
    setDocuments(updatedDocuments);
    setIsModalOpen(false);
    resetDocumentForm();
  };

  const handleDeleteDocument = async (id: string) => {
    const updatedDocuments = documents.filter(document => document.id !== id);
    await saveData('historicalDocuments', updatedDocuments);
    setDocuments(updatedDocuments);
  };

  const handleEditDocument = (document: HistoricalDocument) => {
    setEditingDocument(document);
    setDocumentFormData({
      title: document.title,
      author: document.author,
      historicalCountry: document.historicalCountry,
      coverUrl: document.coverUrl,
      isFavorite: document.isFavorite,
      readDate: document.readDate,
      notes: document.notes,
      relatedEvents: document.relatedEvents.join(', '),
      relatedPeople: document.relatedPeople.join(', ')
    });
    setIsModalOpen(true);
  };

  const resetDocumentForm = () => {
    setDocumentFormData({
      title: '',
      author: '',
      historicalCountry: '',
      coverUrl: undefined,
      isFavorite: false,
      readDate: undefined,
      notes: '',
      relatedEvents: '',
      relatedPeople: ''
    });
    setEditingDocument(null);
  };

  const openAddModal = (type: 'people' | 'events' | 'documents') => {
    setActiveTab(type);
    switch (type) {
      case 'people':
        resetPersonForm();
        break;
      case 'events':
        resetEventForm();
        break;
      case 'documents':
        resetDocumentForm();
        break;
    }
    setIsModalOpen(true);
  };

  const handleSave = () => {
    switch (activeTab) {
      case 'people':
        handleSavePerson();
        break;
      case 'events':
        handleSaveEvent();
        break;
      case 'documents':
        handleSaveDocument();
        break;
    }
  };

  return (
    <div className="historical-archive-page">
      <header className="page-header">
        <h1>史同资料馆 - 知识管理系统</h1>
        <div className="header-stats">
          <div className="stat-card">
            <h3>历史人物</h3>
            <p className="stat-value">{people.length}</p>
          </div>
          <div className="stat-card">
            <h3>历史事件</h3>
            <p className="stat-value">{events.length}</p>
          </div>
          <div className="stat-card">
            <h3>历史文献</h3>
            <p className="stat-value">{documents.length}</p>
          </div>
        </div>
      </header>

      <main className="page-content">
        <div className="tabs">
          <button 
            className={`tab-button ${activeTab === 'people' ? 'active' : ''}`}
            onClick={() => setActiveTab('people')}
          >
            人物库
          </button>
          <button 
            className={`tab-button ${activeTab === 'events' ? 'active' : ''}`}
            onClick={() => setActiveTab('events')}
          >
            事件库
          </button>
          <button 
            className={`tab-button ${activeTab === 'documents' ? 'active' : ''}`}
            onClick={() => setActiveTab('documents')}
          >
            文档库
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'people' && (
            <div className="people-tab">
              <div className="section-header">
                <h2>历史人物</h2>
                <button className="primary-button" onClick={() => openAddModal('people')}>
                  添加人物
                </button>
              </div>

              <div className="people-grid">
                {people.map(person => (
                  <div key={person.id} className="person-card">
                    {person.avatarUrl && (
                      <div className="person-avatar">
                        <img src={person.avatarUrl} alt={person.name} />
                      </div>
                    )}
                    <div className="person-info">
                      <h3>{person.name}</h3>
                      <p className="person-basic-info">
                        {person.birthYear} - {person.deathYear} • {person.nationality}
                      </p>
                      <div className="person-tags">
                        {person.tags.map((tag, index) => (
                          <span key={index} className="tag">{tag}</span>
                        ))}
                      </div>
                      {person.recentlyReading && (
                        <span className="recently-reading-badge">最近在看</span>
                      )}
                    </div>
                    <div className="person-actions">
                      <button 
                        className="secondary-button" 
                        onClick={() => handleEditPerson(person)}
                      >
                        编辑
                      </button>
                      <button 
                        className="danger-button" 
                        onClick={() => handleDeletePerson(person.id)}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'events' && (
            <div className="events-tab">
              <div className="section-header">
                <h2>历史事件</h2>
                <button className="primary-button" onClick={() => openAddModal('events')}>
                  添加事件
                </button>
              </div>

              <div className="events-grid">
                {events.map(event => (
                  <div key={event.id} className="event-card">
                    <div className="event-header">
                      <h3>{event.name}</h3>
                      {event.isFavorite && (
                        <span className="favorite-badge">收藏</span>
                      )}
                    </div>
                    <div className="event-details">
                      <div className="detail-item">
                        <span className="detail-label">时间:</span>
                        <span className="detail-value">{new Date(event.date).toLocaleDateString()}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">地点:</span>
                        <span className="detail-value">{event.location}, {event.city}, {event.modernCountry}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">历史国家:</span>
                        <span className="detail-value">{event.historicalCountry}</span>
                      </div>
                      {event.description && (
                        <div className="event-description">
                          <p>{event.description}</p>
                        </div>
                      )}
                    </div>
                    <div className="event-actions">
                      <button 
                        className="secondary-button" 
                        onClick={() => handleEditEvent(event)}
                      >
                        编辑
                      </button>
                      <button 
                        className="danger-button" 
                        onClick={() => handleDeleteEvent(event.id)}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'documents' && (
            <div className="documents-tab">
              <div className="section-header">
                <h2>历史文献</h2>
                <button className="primary-button" onClick={() => openAddModal('documents')}>
                  添加文献
                </button>
              </div>

              <div className="documents-grid">
                {documents.map(document => (
                  <div key={document.id} className="document-card">
                    {document.coverUrl && (
                      <div className="document-cover">
                        <img src={document.coverUrl} alt={document.title} />
                      </div>
                    )}
                    <div className="document-info">
                      <h3>{document.title}</h3>
                      <p className="document-author">{document.author}</p>
                      <p className="document-country">{document.historicalCountry}</p>
                      {document.isFavorite && (
                        <span className="favorite-badge">收藏</span>
                      )}
                    </div>
                    <div className="document-actions">
                      <button 
                        className="secondary-button" 
                        onClick={() => handleEditDocument(document)}
                      >
                        编辑
                      </button>
                      <button 
                        className="danger-button" 
                        onClick={() => handleDeleteDocument(document.id)}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* 模态框 */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>
                {activeTab === 'people' && (editingPerson ? '编辑人物' : '添加人物')}
                {activeTab === 'events' && (editingEvent ? '编辑事件' : '添加事件')}
                {activeTab === 'documents' && (editingDocument ? '编辑文献' : '添加文献')}
              </h2>
              <button 
                className="close-button" 
                onClick={() => setIsModalOpen(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              {/* 人物表单 */}
              {activeTab === 'people' && (
                <form className="person-form">
                  <div className="form-group">
                    <label htmlFor="person-name">姓名</label>
                    <input
                      type="text"
                      id="person-name"
                      value={personFormData.name}
                      onChange={(e) => setPersonFormData({...personFormData, name: e.target.value})}
                      required
                    />
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="person-birth-year">出生年份</label>
                      <input
                        type="number"
                        id="person-birth-year"
                        value={personFormData.birthYear}
                        onChange={(e) => setPersonFormData({...personFormData, birthYear: parseInt(e.target.value) || 0})}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="person-death-year">去世年份</label>
                      <input
                        type="number"
                        id="person-death-year"
                        value={personFormData.deathYear}
                        onChange={(e) => setPersonFormData({...personFormData, deathYear: parseInt(e.target.value) || 0})}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="person-nationality">国籍</label>
                      <input
                        type="text"
                        id="person-nationality"
                        value={personFormData.nationality}
                        onChange={(e) => setPersonFormData({...personFormData, nationality: e.target.value})}
                        required
                      />
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="person-events">相关事件 (逗号分隔)</label>
                    <input
                      type="text"
                      id="person-events"
                      value={personFormData.events}
                      onChange={(e) => setPersonFormData({...personFormData, events: e.target.value})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="person-tags">标签 (逗号分隔)</label>
                    <input
                      type="text"
                      id="person-tags"
                      value={personFormData.tags}
                      onChange={(e) => setPersonFormData({...personFormData, tags: e.target.value})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="person-avatar-url">头像 URL (可选)</label>
                    <input
                      type="url"
                      id="person-avatar-url"
                      value={personFormData.avatarUrl || ''}
                      onChange={(e) => setPersonFormData({...personFormData, avatarUrl: e.target.value || undefined})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="person-notes">备注</label>
                    <textarea
                      id="person-notes"
                      value={personFormData.notes}
                      onChange={(e) => setPersonFormData({...personFormData, notes: e.target.value})}
                      rows={3}
                    />
                  </div>
                  
                  <div className="form-group checkbox-group">
                    <label>
                      <input
                        type="checkbox"
                        checked={personFormData.recentlyReading}
                        onChange={(e) => setPersonFormData({...personFormData, recentlyReading: e.target.checked})}
                      />
                      最近在看
                    </label>
                  </div>
                </form>
              )}
              
              {/* 事件表单 */}
              {activeTab === 'events' && (
                <form className="event-form">
                  <div className="form-group">
                    <label htmlFor="event-name">事件名称</label>
                    <input
                      type="text"
                      id="event-name"
                      value={eventFormData.name}
                      onChange={(e) => setEventFormData({...eventFormData, name: e.target.value})}
                      required
                    />
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="event-date">日期</label>
                      <input
                        type="date"
                        id="event-date"
                        value={new Date(eventFormData.date).toISOString().split('T')[0]}
                        onChange={(e) => setEventFormData({...eventFormData, date: new Date(e.target.value).getTime()})}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="event-city">城市</label>
                      <input
                        type="text"
                        id="event-city"
                        value={eventFormData.city}
                        onChange={(e) => setEventFormData({...eventFormData, city: e.target.value})}
                        required
                      />
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="event-modern-country">现代国家</label>
                      <input
                        type="text"
                        id="event-modern-country"
                        value={eventFormData.modernCountry}
                        onChange={(e) => setEventFormData({...eventFormData, modernCountry: e.target.value})}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="event-historical-country">历史国家</label>
                      <input
                        type="text"
                        id="event-historical-country"
                        value={eventFormData.historicalCountry}
                        onChange={(e) => setEventFormData({...eventFormData, historicalCountry: e.target.value})}
                        required
                      />
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="event-location">具体地点</label>
                    <input
                      type="text"
                      id="event-location"
                      value={eventFormData.location}
                      onChange={(e) => setEventFormData({...eventFormData, location: e.target.value})}
                      required
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="event-people">相关人物 (逗号分隔)</label>
                    <input
                      type="text"
                      id="event-people"
                      value={eventFormData.people}
                      onChange={(e) => setEventFormData({...eventFormData, people: e.target.value})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="event-sources">资料来源 (逗号分隔)</label>
                    <input
                      type="text"
                      id="event-sources"
                      value={eventFormData.sources}
                      onChange={(e) => setEventFormData({...eventFormData, sources: e.target.value})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="event-description">描述</label>
                    <textarea
                      id="event-description"
                      value={eventFormData.description}
                      onChange={(e) => setEventFormData({...eventFormData, description: e.target.value})}
                      rows={4}
                    />
                  </div>
                  
                  <div className="form-group checkbox-group">
                    <label>
                      <input
                        type="checkbox"
                        checked={eventFormData.isFavorite}
                        onChange={(e) => setEventFormData({...eventFormData, isFavorite: e.target.checked})}
                      />
                      收藏
                    </label>
                  </div>
                </form>
              )}
              
              {/* 文档表单 */}
              {activeTab === 'documents' && (
                <form className="document-form">
                  <div className="form-group">
                    <label htmlFor="document-title">标题</label>
                    <input
                      type="text"
                      id="document-title"
                      value={documentFormData.title}
                      onChange={(e) => setDocumentFormData({...documentFormData, title: e.target.value})}
                      required
                    />
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="document-author">作者</label>
                      <input
                        type="text"
                        id="document-author"
                        value={documentFormData.author}
                        onChange={(e) => setDocumentFormData({...documentFormData, author: e.target.value})}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="document-country">历史国家</label>
                      <input
                        type="text"
                        id="document-country"
                        value={documentFormData.historicalCountry}
                        onChange={(e) => setDocumentFormData({...documentFormData, historicalCountry: e.target.value})}
                        required
                      />
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="document-cover-url">封面 URL (可选)</label>
                    <input
                      type="url"
                      id="document-cover-url"
                      value={documentFormData.coverUrl || ''}
                      onChange={(e) => setDocumentFormData({...documentFormData, coverUrl: e.target.value || undefined})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="document-related-people">相关人物 (逗号分隔)</label>
                    <input
                      type="text"
                      id="document-related-people"
                      value={documentFormData.relatedPeople}
                      onChange={(e) => setDocumentFormData({...documentFormData, relatedPeople: e.target.value})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="document-related-events">相关事件 (逗号分隔)</label>
                    <input
                      type="text"
                      id="document-related-events"
                      value={documentFormData.relatedEvents}
                      onChange={(e) => setDocumentFormData({...documentFormData, relatedEvents: e.target.value})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="document-read-date">阅读日期 (可选)</label>
                    <input
                      type="date"
                      id="document-read-date"
                      value={documentFormData.readDate ? new Date(documentFormData.readDate).toISOString().split('T')[0] : ''}
                      onChange={(e) => setDocumentFormData({...documentFormData, readDate: e.target.value ? new Date(e.target.value).getTime() : undefined})}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="document-notes">备注</label>
                    <textarea
                      id="document-notes"
                      value={documentFormData.notes}
                      onChange={(e) => setDocumentFormData({...documentFormData, notes: e.target.value})}
                      rows={4}
                    />
                  </div>
                  
                  <div className="form-group checkbox-group">
                    <label>
                      <input
                        type="checkbox"
                        checked={documentFormData.isFavorite}
                        onChange={(e) => setDocumentFormData({...documentFormData, isFavorite: e.target.checked})}
                      />
                      收藏
                    </label>
                  </div>
                </form>
              )}
            </div>
            
            <div className="modal-footer">
              <button 
                className="secondary-button" 
                onClick={() => setIsModalOpen(false)}
              >
                取消
              </button>
              <button 
                className="primary-button" 
                onClick={handleSave}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoricalArchivePage;