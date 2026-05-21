import React, { useState, useEffect } from 'react';
import { Course, CourseAttendance, ExtraCourseHour } from '../types/index';
import { getData, saveData } from '../services/storageService';
import './CourseManagementPage.css';

const CourseManagementPage: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [attendances, setAttendances] = useState<CourseAttendance[]>([]);
  const [extraHours, setExtraHours] = useState<ExtraCourseHour[]>([]);
  
  const [activeTab, setActiveTab] = useState<'courses' | 'attendances' | 'extra-hours'>('courses');
  
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  
  // 课程表单数据
  const [courseFormData, setCourseFormData] = useState<Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'remainingHours'>>({
    name: '',
    totalHours: 0,
    usedHours: 0,
    status: 'not-started',
    price: 0,
    externalLink: '',
    classProgressIds: []
  });
  
  // 出勤表单数据
  const [attendanceFormData, setAttendanceFormData] = useState<Omit<CourseAttendance, 'id'>>({
    courseId: '',
    date: Date.now(),
    attendance: 'present',
    hoursUsed: 1,
    notes: ''
  });
  
  // 额外课时表单数据
  const [extraHourFormData, setExtraHourFormData] = useState<Omit<ExtraCourseHour, 'id'>>(
    {
    courseId: '',
    date: Date.now(),
    hours: 1,
    notes: ''
  });
  
  // 加载数据
  useEffect(() => {
    const loadData = async () => {
      const savedCourses = await getData<Course[]>('courses', []);
      const savedAttendances = await getData<CourseAttendance[]>('courseAttendances', []);
      const savedExtraHours = await getData<ExtraCourseHour[]>('extraCourseHours', []);
      
      // 计算剩余课时
      const coursesWithRemaining = savedCourses.map(course => ({
        ...course,
        remainingHours: course.totalHours - course.usedHours
      }));
      
      setCourses(coursesWithRemaining);
      setAttendances(savedAttendances);
      setExtraHours(savedExtraHours);
    };
    
    loadData();
  }, []);
  
  // 保存课程
  const saveCourse = async (course: Course) => {
    const updatedCourses = courses.map(c => c.id === course.id ? course : c);
    await saveData('courses', updatedCourses);
    setCourses(updatedCourses);
    setShowModal(false);
    resetForm();
  };
  
  // 添加课程
  const addCourse = async (courseData: Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'remainingHours'>) => {
    const newCourse: Course = {
      ...courseData,
      id: `course-${Date.now()}`,
      remainingHours: courseData.totalHours - courseData.usedHours,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    
    const updatedCourses = [...courses, newCourse];
    await saveData('courses', updatedCourses);
    setCourses(updatedCourses);
    setShowModal(false);
    resetForm();
  };
  
  // 编辑课程
  const editCourse = (course: Course) => {
    const { id, createdAt, updatedAt, remainingHours, ...rest } = course;
    setCourseFormData(rest);
    setIsEditing(true);
    setEditingId(id);
    setShowModal(true);
  };
  
  // 删除课程
  const deleteCourse = async (id: string) => {
    const updatedCourses = courses.filter(c => c.id !== id);
    await saveData('courses', updatedCourses);
    setCourses(updatedCourses);
  };
  
  // 保存出勤记录
  const saveAttendance = async (attendance: CourseAttendance) => {
    // 更新课程已用课时
    const updatedCourses = courses.map(course => {
      if (course.id === attendance.courseId) {
        const newUsedHours = course.usedHours + attendance.hoursUsed;
        return {
          ...course,
          usedHours: newUsedHours,
          remainingHours: course.totalHours - newUsedHours,
          updatedAt: Date.now()
        };
      }
      return course;
    });
    
    const updatedAttendances = attendances.map(a => a.id === attendance.id ? attendance : a);
    await Promise.all([
      saveData('courses', updatedCourses),
      saveData('courseAttendances', updatedAttendances)
    ]);
    
    setCourses(updatedCourses);
    setAttendances(updatedAttendances);
    setShowModal(false);
    resetForm();
  };
  
  // 添加出勤记录
  const addAttendance = async (attendanceData: Omit<CourseAttendance, 'id'>) => {
    const newAttendance: CourseAttendance = {
      ...attendanceData,
      id: `attendance-${Date.now()}`
    };
    
    // 更新课程已用课时
    const updatedCourses = courses.map(course => {
      if (course.id === attendanceData.courseId) {
        const newUsedHours = course.usedHours + attendanceData.hoursUsed;
        return {
          ...course,
          usedHours: newUsedHours,
          remainingHours: course.totalHours - newUsedHours,
          updatedAt: Date.now()
        };
      }
      return course;
    });
    
    const updatedAttendances = [...attendances, newAttendance];
    await Promise.all([
      saveData('courses', updatedCourses),
      saveData('courseAttendances', updatedAttendances)
    ]);
    
    setCourses(updatedCourses);
    setAttendances(updatedAttendances);
    setShowModal(false);
    resetForm();
  };
  
  // 编辑出勤记录
  const editAttendance = (attendance: CourseAttendance) => {
    setAttendanceFormData(attendance);
    setIsEditing(true);
    setEditingId(attendance.id);
    setShowModal(true);
  };
  
  // 删除出勤记录
  const deleteAttendance = async (attendance: CourseAttendance) => {
    // 恢复课程已用课时
    const updatedCourses = courses.map(course => {
      if (course.id === attendance.courseId) {
        const newUsedHours = course.usedHours - attendance.hoursUsed;
        return {
          ...course,
          usedHours: newUsedHours,
          remainingHours: course.totalHours - newUsedHours,
          updatedAt: Date.now()
        };
      }
      return course;
    });
    
    const updatedAttendances = attendances.filter(a => a.id !== attendance.id);
    await Promise.all([
      saveData('courses', updatedCourses),
      saveData('courseAttendances', updatedAttendances)
    ]);
    
    setCourses(updatedCourses);
    setAttendances(updatedAttendances);
  };
  
  // 保存额外课时
  const saveExtraHour = async (extraHour: ExtraCourseHour) => {
    // 更新课程总课时和剩余课时
    const updatedCourses = courses.map(course => {
      if (course.id === extraHour.courseId) {
        const newTotalHours = course.totalHours + extraHour.hours;
        return {
          ...course,
          totalHours: newTotalHours,
          remainingHours: newTotalHours - course.usedHours,
          updatedAt: Date.now()
        };
      }
      return course;
    });
    
    const updatedExtraHours = extraHours.map(e => e.id === extraHour.id ? extraHour : e);
    await Promise.all([
      saveData('courses', updatedCourses),
      saveData('extraCourseHours', updatedExtraHours)
    ]);
    
    setCourses(updatedCourses);
    setExtraHours(updatedExtraHours);
    setShowModal(false);
    resetForm();
  };
  
  // 添加额外课时
  const addExtraHour = async (extraHourData: Omit<ExtraCourseHour, 'id'>) => {
    const newExtraHour: ExtraCourseHour = {
      ...extraHourData,
      id: `extra-hour-${Date.now()}`
    };
    
    // 更新课程总课时和剩余课时
    const updatedCourses = courses.map(course => {
      if (course.id === extraHourData.courseId) {
        const newTotalHours = course.totalHours + extraHourData.hours;
        return {
          ...course,
          totalHours: newTotalHours,
          remainingHours: newTotalHours - course.usedHours,
          updatedAt: Date.now()
        };
      }
      return course;
    });
    
    const updatedExtraHours = [...extraHours, newExtraHour];
    await Promise.all([
      saveData('courses', updatedCourses),
      saveData('extraCourseHours', updatedExtraHours)
    ]);
    
    setCourses(updatedCourses);
    setExtraHours(updatedExtraHours);
    setShowModal(false);
    resetForm();
  };
  
  // 编辑额外课时
  const editExtraHour = (extraHour: ExtraCourseHour) => {
    setExtraHourFormData(extraHour);
    setIsEditing(true);
    setEditingId(extraHour.id);
    setShowModal(true);
  };
  
  // 删除额外课时
  const deleteExtraHour = async (extraHour: ExtraCourseHour) => {
    // 恢复课程总课时
    const updatedCourses = courses.map(course => {
      if (course.id === extraHour.courseId) {
        const newTotalHours = course.totalHours - extraHour.hours;
        return {
          ...course,
          totalHours: newTotalHours,
          remainingHours: newTotalHours - course.usedHours,
          updatedAt: Date.now()
        };
      }
      return course;
    });
    
    const updatedExtraHours = extraHours.filter(e => e.id !== extraHour.id);
    await Promise.all([
      saveData('courses', updatedCourses),
      saveData('extraCourseHours', updatedExtraHours)
    ]);
    
    setCourses(updatedCourses);
    setExtraHours(updatedExtraHours);
  };
  
  // 重置表单
  const resetForm = () => {
    setCourseFormData({
      name: '',
      totalHours: 0,
      usedHours: 0,
      status: 'not-started',
      price: 0,
      externalLink: '',
      classProgressIds: []
    });
    setAttendanceFormData({
      courseId: '',
      date: Date.now(),
      attendance: 'present',
      hoursUsed: 1,
      notes: ''
    });
    setExtraHourFormData({
      courseId: '',
      date: Date.now(),
      hours: 1,
      notes: ''
    });
    setIsEditing(false);
    setEditingId('');
    setShowModal(false);
  };
  
  // 处理表单提交
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    switch (activeTab) {
      case 'courses':
        if (isEditing && editingId) {
          saveCourse({
            ...courseFormData,
            id: editingId,
            remainingHours: courseFormData.totalHours - courseFormData.usedHours,
            createdAt: courses.find(c => c.id === editingId)?.createdAt || Date.now(),
            updatedAt: Date.now()
          });
        } else {
          addCourse(courseFormData);
        }
        break;
      case 'attendances':
        if (isEditing && editingId) {
          saveAttendance({ ...attendanceFormData, id: editingId });
        } else {
          addAttendance(attendanceFormData);
        }
        break;
      case 'extra-hours':
        if (isEditing && editingId) {
          saveExtraHour({ ...extraHourFormData, id: editingId });
        } else {
          addExtraHour(extraHourFormData);
        }
        break;
    }
  };
  
  return (
    <div className="course-management-page">
      <header className="page-header">
        <h1>课时管理系统</h1>
        <p>全面管理课程课时、出勤记录和额外课时</p>
      </header>
      
      <div className="tabs-container">
        <div className="tabs">
          <button
            className={`tab-button ${activeTab === 'courses' ? 'active' : ''}`}
            onClick={() => setActiveTab('courses')}
          >
            课程管理
          </button>
          <button
            className={`tab-button ${activeTab === 'attendances' ? 'active' : ''}`}
            onClick={() => setActiveTab('attendances')}
          >
            出勤记录
          </button>
          <button
            className={`tab-button ${activeTab === 'extra-hours' ? 'active' : ''}`}
            onClick={() => setActiveTab('extra-hours')}
          >
            额外课时
          </button>
        </div>
      </div>
      
      <div className="tab-content">
        {/* 课程管理 */}
        {activeTab === 'courses' && (
          <div className="courses-section">
            <div className="section-header">
              <h2>课程列表</h2>
              <button className="primary-button" onClick={() => {
                setIsEditing(false);
                setEditingId('');
                setShowModal(true);
              }}>
                添加课程
              </button>
            </div>
            
            <div className="courses-grid">
              {courses.map(course => (
                <div key={course.id} className="course-card">
                  <div className="course-header">
                    <h3>{course.name}</h3>
                    <span className={`status-badge ${course.status}`}>
                      {course.status === 'not-started' && '未开始'}
                      {course.status === 'in-progress' && '进行中'}
                      {course.status === 'completed' && '已完成'}
                    </span>
                  </div>
                  
                  <div className="course-info">
                    <div className="info-row">
                      <span className="label">总课时:</span>
                      <span className="value">{course.totalHours} 小时</span>
                    </div>
                    <div className="info-row">
                      <span className="label">已用课时:</span>
                      <span className="value">{course.usedHours} 小时</span>
                    </div>
                    <div className="info-row">
                      <span className="label">剩余课时:</span>
                      <span className="value">{course.remainingHours} 小时</span>
                    </div>
                    <div className="info-row">
                      <span className="label">价格:</span>
                      <span className="value">¥{course.price.toFixed(2)}</span>
                    </div>
                    {course.externalLink && (
                      <div className="info-row">
                        <span className="label">外部链接:</span>
                        <a href={course.externalLink} className="value external-link" target="_blank" rel="noopener noreferrer">
                          查看课程
                        </a>
                      </div>
                    )}
                  </div>
                  
                  <div className="course-actions">
                    <button className="secondary-button" onClick={() => editCourse(course)}>
                      编辑
                    </button>
                    <button className="danger-button" onClick={() => deleteCourse(course.id)}>
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* 出勤记录 */}
        {activeTab === 'attendances' && (
          <div className="attendances-section">
            <div className="section-header">
              <h2>出勤记录</h2>
              <button className="primary-button" onClick={() => {
                setIsEditing(false);
                setEditingId('');
                setShowModal(true);
              }}>
                添加出勤记录
              </button>
            </div>
            
            <div className="attendances-list">
              {attendances.map(attendance => {
                const course = courses.find(c => c.id === attendance.courseId);
                return (
                  <div key={attendance.id} className="attendance-card">
                    <div className="attendance-header">
                      <div>
                        <h3>{course?.name || '未知课程'}</h3>
                        <p className="date">{new Date(attendance.date).toLocaleDateString()}</p>
                      </div>
                      <span className={`attendance-badge ${attendance.attendance}`}>
                        {attendance.attendance === 'present' && '出勤'}
                        {attendance.attendance === 'absent' && '缺勤'}
                        {attendance.attendance === 'late' && '迟到'}
                      </span>
                    </div>
                    
                    <div className="attendance-details">
                      <div className="detail-row">
                        <span className="label">课时:</span>
                        <span className="value">{attendance.hoursUsed} 小时</span>
                      </div>
                      {attendance.notes && (
                        <div className="detail-row">
                          <span className="label">备注:</span>
                          <span className="value">{attendance.notes}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="attendance-actions">
                      <button className="secondary-button" onClick={() => editAttendance(attendance)}>
                        编辑
                      </button>
                      <button className="danger-button" onClick={() => deleteAttendance(attendance)}>
                        删除
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        
        {/* 额外课时 */}
        {activeTab === 'extra-hours' && (
          <div className="extra-hours-section">
            <div className="section-header">
              <h2>额外课时记录</h2>
              <button className="primary-button" onClick={() => {
                setIsEditing(false);
                setEditingId('');
                setShowModal(true);
              }}>
                添加额外课时
              </button>
            </div>
            
            <div className="extra-hours-list">
              {extraHours.map(extraHour => {
                const course = courses.find(c => c.id === extraHour.courseId);
                return (
                  <div key={extraHour.id} className="extra-hour-card">
                    <div className="extra-hour-header">
                      <div>
                        <h3>{course?.name || '未知课程'}</h3>
                        <p className="date">{new Date(extraHour.date).toLocaleDateString()}</p>
                      </div>
                      <span className="hours-badge">+{extraHour.hours} 小时</span>
                    </div>
                    
                    <div className="extra-hour-details">
                      {extraHour.notes && (
                        <div className="detail-row">
                          <span className="label">备注:</span>
                          <span className="value">{extraHour.notes}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="extra-hour-actions">
                      <button className="secondary-button" onClick={() => editExtraHour(extraHour)}>
                        编辑
                      </button>
                      <button className="danger-button" onClick={() => deleteExtraHour(extraHour)}>
                        删除
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      
      {/* 模态框 */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>
                {activeTab === 'courses' && (isEditing ? '编辑课程' : '添加课程')}
                {activeTab === 'attendances' && (isEditing ? '编辑出勤记录' : '添加出勤记录')}
                {activeTab === 'extra-hours' && (isEditing ? '编辑额外课时' : '添加额外课时')}
              </h2>
              <button className="close-button" onClick={resetForm}>
                ×
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-content">
                {/* 课程表单 */}
                {activeTab === 'courses' && (
                  <>
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="course-name">课程名称</label>
                        <input
                          type="text"
                          id="course-name"
                          value={courseFormData.name}
                          onChange={(e) => setCourseFormData({ ...courseFormData, name: e.target.value })}
                          required
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="course-status">状态</label>
                        <select
                          id="course-status"
                          value={courseFormData.status}
                          onChange={(e) => setCourseFormData({ ...courseFormData, status: e.target.value as Course['status'] })}
                        >
                          <option value="not-started">未开始</option>
                          <option value="in-progress">进行中</option>
                          <option value="completed">已完成</option>
                        </select>
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="total-hours">总课时</label>
                        <input
                          type="number"
                          id="total-hours"
                          min="0"
                          step="0.5"
                          value={courseFormData.totalHours}
                          onChange={(e) => setCourseFormData({ ...courseFormData, totalHours: parseFloat(e.target.value) || 0 })}
                          required
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="used-hours">已用课时</label>
                        <input
                          type="number"
                          id="used-hours"
                          min="0"
                          step="0.5"
                          value={courseFormData.usedHours}
                          onChange={(e) => setCourseFormData({ ...courseFormData, usedHours: parseFloat(e.target.value) || 0 })}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="course-price">价格</label>
                        <input
                          type="number"
                          id="course-price"
                          min="0"
                          step="0.01"
                          value={courseFormData.price}
                          onChange={(e) => setCourseFormData({ ...courseFormData, price: parseFloat(e.target.value) || 0 })}
                          required
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="external-link">外部链接</label>
                        <input
                          type="url"
                          id="external-link"
                          value={courseFormData.externalLink}
                          onChange={(e) => setCourseFormData({ ...courseFormData, externalLink: e.target.value })}
                        />
                      </div>
                    </div>
                  </>
                )}
                
                {/* 出勤表单 */}
                {activeTab === 'attendances' && (
                  <>
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="attendance-course">课程</label>
                        <select
                          id="attendance-course"
                          value={attendanceFormData.courseId}
                          onChange={(e) => setAttendanceFormData({ ...attendanceFormData, courseId: e.target.value })}
                          required
                        >
                          <option value="">选择课程</option>
                          {courses.map(course => (
                            <option key={course.id} value={course.id}>
                              {course.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="attendance-date">日期</label>
                        <input
                          type="date"
                          id="attendance-date"
                          value={new Date(attendanceFormData.date).toISOString().split('T')[0]}
                          onChange={(e) => setAttendanceFormData({ ...attendanceFormData, date: new Date(e.target.value).getTime() })}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="attendance-type">出勤类型</label>
                        <select
                          id="attendance-type"
                          value={attendanceFormData.attendance}
                          onChange={(e) => setAttendanceFormData({ ...attendanceFormData, attendance: e.target.value as CourseAttendance['attendance'] })}
                          required
                        >
                          <option value="present">出勤</option>
                          <option value="absent">缺勤</option>
                          <option value="late">迟到</option>
                        </select>
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="hours-used">课时</label>
                        <input
                          type="number"
                          id="hours-used"
                          min="0"
                          step="0.5"
                          value={attendanceFormData.hoursUsed}
                          onChange={(e) => setAttendanceFormData({ ...attendanceFormData, hoursUsed: parseFloat(e.target.value) || 0 })}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="attendance-notes">备注</label>
                      <textarea
                        id="attendance-notes"
                        rows={3}
                        value={attendanceFormData.notes}
                        onChange={(e) => setAttendanceFormData({ ...attendanceFormData, notes: e.target.value })}
                      />
                    </div>
                  </>
                )}
                
                {/* 额外课时表单 */}
                {activeTab === 'extra-hours' && (
                  <>
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="extra-hour-course">课程</label>
                        <select
                          id="extra-hour-course"
                          value={extraHourFormData.courseId}
                          onChange={(e) => setExtraHourFormData({ ...extraHourFormData, courseId: e.target.value })}
                          required
                        >
                          <option value="">选择课程</option>
                          {courses.map(course => (
                            <option key={course.id} value={course.id}>
                              {course.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="extra-hour-date">日期</label>
                        <input
                          type="date"
                          id="extra-hour-date"
                          value={new Date(extraHourFormData.date).toISOString().split('T')[0]}
                          onChange={(e) => setExtraHourFormData({ ...extraHourFormData, date: new Date(e.target.value).getTime() })}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="extra-hours">额外课时</label>
                        <input
                          type="number"
                          id="extra-hours"
                          min="0"
                          step="0.5"
                          value={extraHourFormData.hours}
                          onChange={(e) => setExtraHourFormData({ ...extraHourFormData, hours: parseFloat(e.target.value) || 0 })}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="extra-hour-notes">备注</label>
                      <textarea
                        id="extra-hour-notes"
                        rows={3}
                        value={extraHourFormData.notes}
                        onChange={(e) => setExtraHourFormData({ ...extraHourFormData, notes: e.target.value })}
                      />
                    </div>
                  </>
                )}
              </div>
              
              <div className="modal-footer">
                <button type="button" className="secondary-button" onClick={resetForm}>
                  取消
                </button>
                <button type="submit" className="primary-button">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseManagementPage;