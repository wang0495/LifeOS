import React, { useState, useEffect } from 'react';
import {
  Course,
  CourseAttendance,
  ExtraCourseHour,
  TeachingPlan,
  ClassProgress
} from '../types/index';
import { UnifiedDataService } from '../core/unified/UnifiedDataService';
import './UnifiedCourseManagementPage.css';

const UnifiedCourseManagementPage: React.FC = () => {
  // 获取数据服务实例
  const unifiedDataService = UnifiedDataService.getInstance();
  
  // 主标签页状态
  const [activeTab, setActiveTab] = useState<'courses' | 'attendances' | 'extra-hours' | 'teaching-plans' | 'class-progress'>('courses');
  
  // 数据状态
  const [courses, setCourses] = useState<Course[]>([]);
  const [attendances, setAttendances] = useState<CourseAttendance[]>([]);
  const [extraHours, setExtraHours] = useState<ExtraCourseHour[]>([]);
  const [teachingPlans, setTeachingPlans] = useState<TeachingPlan[]>([]);
  const [classProgresses, setClassProgresses] = useState<ClassProgress[]>([]);
  
  // 模态框和表单状态
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  
  // 搜索状态
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // 课程表单数据
  const [courseFormData, setCourseFormData] = useState<Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'remainingHours' | 'classProgressIds'>>({
    name: '',
    totalHours: 0,
    usedHours: 0,
    status: 'not-started',
    price: 0,
    externalLink: '',
    teachingPlanId: undefined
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
  const [extraHourFormData, setExtraHourFormData] = useState<Omit<ExtraCourseHour, 'id'>>({
    courseId: '',
    date: Date.now(),
    hours: 1,
    notes: ''
  });
  
  // 教学计划表单数据
  const [teachingPlanFormData, setTeachingPlanFormData] = useState<Omit<TeachingPlan, 'id' | 'createdAt' | 'updatedAt'>>({  
    course: '',
    courseId: undefined
  });
  
  // 班级进度表单数据
  const [classProgressFormData, setClassProgressFormData] = useState<Omit<ClassProgress, 'id' | 'lastUpdated'>>({  
    classId: '',
    progress: '',
    teachingPlanId: undefined
  });
  
  // 加载数据
  useEffect(() => {
    const loadData = async () => {
      // 初始化数据服务
      await unifiedDataService.initialize();
      
      // 加载数据
      const savedCourses = unifiedDataService.getCourses();
      const savedAttendances = unifiedDataService.getAttendances();
      const savedExtraHours = unifiedDataService.getExtraHours();
      const savedTeachingPlans = unifiedDataService.getTeachingPlans();
      const savedClassProgresses = unifiedDataService.getClassProgresses();
      
      // 确保courses有classProgressIds字段
      const coursesWithProgressIds = savedCourses.map(course => ({
        ...course,
        classProgressIds: course.classProgressIds || [],
        remainingHours: course.totalHours - course.usedHours
      }));
      
      setCourses(coursesWithProgressIds);
      setAttendances(savedAttendances);
      setExtraHours(savedExtraHours);
      setTeachingPlans(savedTeachingPlans);
      setClassProgresses(savedClassProgresses);
    };
    
    loadData();
  }, []);
  
  // 监听数据变化事件
  useEffect(() => {
    const handleDataChange = (event: any) => {
      switch (event.type) {
        case 'courseAdded':
        case 'courseUpdated':
        case 'courseDeleted':
          // 确保courses有classProgressIds和remainingHours字段
          const updatedCourses = unifiedDataService.getCourses().map(course => ({
            ...course,
            classProgressIds: course.classProgressIds || [],
            remainingHours: course.totalHours - course.usedHours
          }));
          setCourses(updatedCourses);
          break;
        case 'attendanceAdded':
        case 'attendanceUpdated':
        case 'attendanceDeleted':
          setAttendances(unifiedDataService.getAttendances());
          break;
        case 'extraHourAdded':
        case 'extraHourUpdated':
        case 'extraHourDeleted':
          setExtraHours(unifiedDataService.getExtraHours());
          break;
        case 'teachingPlanAdded':
        case 'teachingPlanUpdated':
        case 'teachingPlanDeleted':
          setTeachingPlans(unifiedDataService.getTeachingPlans());
          break;
        case 'classProgressAdded':
        case 'classProgressUpdated':
        case 'classProgressDeleted':
          setClassProgresses(unifiedDataService.getClassProgresses());
          break;
        default:
          break;
      }
    };
    
    // 注册事件监听器
    unifiedDataService.registerListener('course-management', handleDataChange);
    
    // 清理函数
    return () => {
      unifiedDataService.removeListener('course-management');
    };
  }, []);
  
  // 重置表单
  const resetForm = () => {
    setCourseFormData({
      name: '',
      totalHours: 0,
      usedHours: 0,
      status: 'not-started',
      price: 0,
      externalLink: '',
      teachingPlanId: undefined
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
    
    setTeachingPlanFormData({
      course: '',
      courseId: undefined
    });
    
    setClassProgressFormData({
      classId: '',
      progress: '',
      teachingPlanId: undefined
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
            classProgressIds: courses.find(c => c.id === editingId)?.classProgressIds || [],
            createdAt: courses.find(c => c.id === editingId)?.createdAt || Date.now(),
            updatedAt: Date.now()
          });
        } else {
          addCourse({ ...courseFormData, classProgressIds: [] });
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
      case 'teaching-plans':
        if (isEditing && editingId) {
          const existingPlan = teachingPlans.find(p => p.id === editingId);
          saveTeachingPlan({
            ...teachingPlanFormData, 
            id: editingId,
            createdAt: existingPlan?.createdAt || Date.now(),
            updatedAt: Date.now()
          });
        } else {
          addTeachingPlan(teachingPlanFormData);
        }
        break;
      case 'class-progress':
        if (isEditing && editingId) {
          saveClassProgress({
            ...classProgressFormData, 
            id: editingId,
            lastUpdated: Date.now()
          });
        } else {
          addClassProgress(classProgressFormData);
        }
        break;
    }
  };
  
  // 课程相关操作
  const addCourse = async (courseData: Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'remainingHours'>) => {
    unifiedDataService.createCourse(courseData);
    setShowModal(false);
    resetForm();
  };
  
  const saveCourse = async (course: Course) => {
    const { id, ...updates } = course;
    unifiedDataService.updateCourse(id, updates);
    setShowModal(false);
    resetForm();
  };
  
  const editCourse = (course: Course) => {
    const { id, createdAt, updatedAt, remainingHours, classProgressIds, ...rest } = course;
    setCourseFormData(rest);
    setIsEditing(true);
    setEditingId(id);
    setShowModal(true);
  };
  
  const deleteCourse = async (id: string) => {
    // 删除关联的出勤记录
    attendances.forEach(attendance => {
      if (attendance.courseId === id) {
        unifiedDataService.deleteAttendance(attendance.id);
      }
    });
    
    // 删除关联的额外课时
    extraHours.forEach(extraHour => {
      if (extraHour.courseId === id) {
        unifiedDataService.deleteExtraHour(extraHour.id);
      }
    });
    
    // 删除关联的教学计划（如果有）
    teachingPlans.forEach(plan => {
      if (plan.courseId === id) {
        unifiedDataService.deleteTeachingPlan(plan.id);
      }
    });
    
    // 删除课程
    unifiedDataService.deleteCourse(id);
  };
  
  // 出勤记录相关操作
  const addAttendance = async (attendanceData: Omit<CourseAttendance, 'id'>) => {
    unifiedDataService.createAttendance(attendanceData);
    
    // 更新课程已用课时
    const course = courses.find(c => c.id === attendanceData.courseId);
    if (course) {
      unifiedDataService.updateCourse(course.id, {
        usedHours: course.usedHours + attendanceData.hoursUsed
      });
    }
    
    setShowModal(false);
    resetForm();
  };
  
  const saveAttendance = async (attendance: CourseAttendance) => {
    // 获取原出勤记录
    const originalAttendance = attendances.find(a => a.id === attendance.id);
    unifiedDataService.updateAttendance(attendance.id, attendance);
    
    // 更新课程已用课时 - 只更新变化量
    const course = courses.find(c => c.id === attendance.courseId);
    if (course && originalAttendance) {
      const hoursChange = attendance.hoursUsed - originalAttendance.hoursUsed;
      unifiedDataService.updateCourse(course.id, {
        usedHours: course.usedHours + hoursChange
      });
    }
    
    setShowModal(false);
    resetForm();
  };
  
  const editAttendance = (attendance: CourseAttendance) => {
    setAttendanceFormData(attendance);
    setIsEditing(true);
    setEditingId(attendance.id);
    setShowModal(true);
  };
  
  const deleteAttendance = async (attendance: CourseAttendance) => {
    unifiedDataService.deleteAttendance(attendance.id);
    
    // 恢复课程已用课时
    const course = courses.find(c => c.id === attendance.courseId);
    if (course) {
      unifiedDataService.updateCourse(course.id, {
        usedHours: course.usedHours - attendance.hoursUsed
      });
    }
  };
  
  // 额外课时相关操作
  const addExtraHour = async (extraHourData: Omit<ExtraCourseHour, 'id'>) => {
    unifiedDataService.createExtraHour(extraHourData);
    
    // 更新课程总课时和剩余课时
    const course = courses.find(c => c.id === extraHourData.courseId);
    if (course) {
      unifiedDataService.updateCourse(course.id, {
        totalHours: course.totalHours + extraHourData.hours
      });
    }
    
    setShowModal(false);
    resetForm();
  };
  
  const saveExtraHour = async (extraHour: ExtraCourseHour) => {
    // 获取原额外课时记录
    const originalExtraHour = extraHours.find(e => e.id === extraHour.id);
    unifiedDataService.updateExtraHour(extraHour.id, extraHour);
    
    // 更新课程总课时 - 只更新变化量
    const course = courses.find(c => c.id === extraHour.courseId);
    if (course && originalExtraHour) {
      const hoursChange = extraHour.hours - originalExtraHour.hours;
      unifiedDataService.updateCourse(course.id, {
        totalHours: course.totalHours + hoursChange
      });
    }
    
    setShowModal(false);
    resetForm();
  };
  
  const editExtraHour = (extraHour: ExtraCourseHour) => {
    setExtraHourFormData(extraHour);
    setIsEditing(true);
    setEditingId(extraHour.id);
    setShowModal(true);
  };
  
  const deleteExtraHour = async (extraHour: ExtraCourseHour) => {
    unifiedDataService.deleteExtraHour(extraHour.id);
    
    // 恢复课程总课时
    const course = courses.find(c => c.id === extraHour.courseId);
    if (course) {
      unifiedDataService.updateCourse(course.id, {
        totalHours: course.totalHours - extraHour.hours
      });
    }
  };
  
  // 教学计划相关操作
  const addTeachingPlan = async (planData: Omit<TeachingPlan, 'id' | 'createdAt' | 'updatedAt'>) => {
    unifiedDataService.createTeachingPlan(planData);
    setShowModal(false);
    resetForm();
  };
  
  const saveTeachingPlan = async (plan: TeachingPlan) => {
    const { id, createdAt, updatedAt, ...updates } = plan;
    unifiedDataService.updateTeachingPlan(id, {
      ...updates,
      updatedAt: Date.now()
    });
    setShowModal(false);
    resetForm();
  };
  
  const editTeachingPlan = (plan: TeachingPlan) => {
    const { id, createdAt, updatedAt, ...rest } = plan;
    setTeachingPlanFormData(rest);
    setIsEditing(true);
    setEditingId(id);
    setShowModal(true);
  };
  
  const deleteTeachingPlan = async (id: string) => {
    unifiedDataService.deleteTeachingPlan(id);
  };
  
  // 班级进度相关操作
  const addClassProgress = async (progressData: Omit<ClassProgress, 'id' | 'lastUpdated'>) => {
    unifiedDataService.createClassProgress(progressData);
    setShowModal(false);
    resetForm();
  };
  
  const saveClassProgress = async (progress: ClassProgress) => {
    const { id, ...updates } = progress;
    unifiedDataService.updateClassProgress(id, updates);
    setShowModal(false);
    resetForm();
  };
  
  const editClassProgress = (progress: ClassProgress) => {
    const { id, lastUpdated, ...rest } = progress;
    setClassProgressFormData(rest);
    setIsEditing(true);
    setEditingId(id);
    setShowModal(true);
  };
  
  const deleteClassProgress = async (id: string) => {
    unifiedDataService.deleteClassProgress(id);
  };
  
  // 过滤班级进度
  const filteredClassProgresses = classProgresses.filter(progress => {
    if (!searchQuery) return true;
    return progress.classId.toLowerCase().includes(searchQuery.toLowerCase()) ||
           progress.progress.toLowerCase().includes(searchQuery.toLowerCase());
  });
  
  // 按班级ID排序
  const sortedClassProgresses = [...filteredClassProgresses].sort((a, b) => {
    const idA = parseInt(a.classId.split('.')[1] || '0', 10);
    const idB = parseInt(b.classId.split('.')[1] || '0', 10);
    return idA - idB;
  });
  
  // 计算课程统计数据
  const calculateCourseStats = () => {
    const total = courses.length;
    const completed = courses.filter(c => c.status === 'completed').length;
    const inProgress = courses.filter(c => c.status === 'in-progress').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    return {
      total,
      completed,
      inProgress,
      completionRate
    };
  };

  const courseStats = calculateCourseStats();

  return (
    <div className="unified-course-management-page">
      <header className="page-header">
        <h1>统一课程管理系统</h1>
        <p>全面管理课程信息、课时、教学计划和班级进度</p>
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
          <button
            className={`tab-button ${activeTab === 'teaching-plans' ? 'active' : ''}`}
            onClick={() => setActiveTab('teaching-plans')}
          >
            教学计划
          </button>
          <button
            className={`tab-button ${activeTab === 'class-progress' ? 'active' : ''}`}
            onClick={() => setActiveTab('class-progress')}
          >
            班级进度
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
              {courses.map(course => {
                const relatedPlan = teachingPlans.find(p => p.id === course.teachingPlanId);
                const relatedProgresses = classProgresses.filter(p => course.classProgressIds.includes(p.id));
                return (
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
                      {relatedPlan && (
                        <div className="info-row">
                          <span className="label">教学计划:</span>
                          <span className="value">{relatedPlan.course}</span>
                        </div>
                      )}
                      <div className="info-row">
                        <span className="label">关联班级进度:</span>
                        <span className="value">{relatedProgresses.length} 条</span>
                      </div>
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
                );
              })}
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
        
        {/* 教学计划 */}
        {activeTab === 'teaching-plans' && (
          <div className="teaching-plans-section">
            <div className="section-header">
              <h2>教学计划管理</h2>
              <button className="primary-button" onClick={() => {
                setIsEditing(false);
                setEditingId('');
                setShowModal(true);
              }}>
                添加教学计划
              </button>
            </div>
            
            <div className="plans-grid">
              {teachingPlans.length === 0 ? (
                <div className="empty-state">
                  <p>暂无教学计划</p>
                  <button 
                    className="btn btn-primary" 
                    onClick={() => {
                      setIsEditing(false);
                      setEditingId('');
                      setShowModal(true);
                    }}
                  >
                    添加首个教学计划
                  </button>
                </div>
              ) : (
                teachingPlans.map(plan => {
                  const relatedCourse = courses.find(c => c.teachingPlanId === plan.id);
                  return (
                    <div key={plan.id} className="plan-card">
                      <div className="plan-header">
                        <h3 className="plan-name">{plan.course}</h3>
                        {relatedCourse && (
                          <span className="related-course">关联课程: {relatedCourse.name}</span>
                        )}
                        <div className="plan-actions">
                          <button 
                            className="btn btn-sm btn-edit"
                            onClick={() => editTeachingPlan(plan)}
                          >
                            编辑
                          </button>
                          <button 
                            className="btn btn-sm btn-delete"
                            onClick={() => deleteTeachingPlan(plan.id)}
                          >
                            删除
                          </button>
                        </div>
                      </div>
                      
                      <div className="plan-meta">
                        <div className="meta-item">
                          <span className="meta-label">创建时间:</span>
                          <span className="meta-value">{new Date(plan.createdAt).toLocaleString()}</span>
                        </div>
                        <div className="meta-item">
                          <span className="meta-label">更新时间:</span>
                          <span className="meta-value">{new Date(plan.updatedAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
        
        {/* 班级进度 */}
        {activeTab === 'class-progress' && (
          <div className="class-progress-section">
            <div className="section-header">
              <h2>班级进度管理</h2>
              <div className="header-actions">
                <input 
                  type="text" 
                  placeholder="搜索课程进度..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="search-input"
                />
                <button className="primary-button" onClick={() => {
                  setIsEditing(false);
                  setEditingId('');
                  setShowModal(true);
                }}>
                  添加课程进度
                </button>
              </div>
            </div>
            
            <div className="progress-list">
              {sortedClassProgresses.length === 0 ? (
                <div className="empty-state">
                  <p>暂无课程进度</p>
                  <button 
                    className="btn btn-primary" 
                    onClick={() => {
                      setIsEditing(false);
                      setEditingId('');
                      setShowModal(true);
                    }}
                  >
                    添加首个课程进度
                  </button>
                </div>
              ) : (
                <table className="progress-table">
                      <thead>
                        <tr>
                          <th>班级ID</th>
                          <th>关联教学计划</th>
                          <th>进度内容</th>
                          <th>最后更新</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedClassProgresses.map(progress => {
                          const relatedPlan = teachingPlans.find(p => p.id === progress.teachingPlanId);
                          return (
                            <tr key={progress.id} className="progress-row">
                              <td className="class-id">{progress.classId}</td>
                              <td className="related-plan">
                                {relatedPlan ? relatedPlan.course : '无关联'}
                              </td>
                              <td className="progress-content">
                                <div className="progress-text">{progress.progress}</div>
                              </td>
                              <td className="last-updated">
                                {new Date(progress.lastUpdated).toLocaleString()}
                              </td>
                              <td className="progress-actions">
                                <button 
                                  className="btn btn-sm btn-edit"
                                  onClick={() => editClassProgress(progress)}
                                >
                                  编辑
                                </button>
                                <button 
                                  className="btn btn-sm btn-delete"
                                  onClick={() => deleteClassProgress(progress.id)}
                                >
                                  删除
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
              )}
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
                {activeTab === 'teaching-plans' && (isEditing ? '编辑教学计划' : '添加教学计划')}
                {activeTab === 'class-progress' && (isEditing ? '编辑班级进度' : '添加班级进度')}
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
                        <label htmlFor="teaching-plan">关联教学计划</label>
                        <select
                          id="teaching-plan"
                          value={courseFormData.teachingPlanId || ''}
                          onChange={(e) => setCourseFormData({ ...courseFormData, teachingPlanId: e.target.value || undefined })}
                        >
                          <option value="">无关联</option>
                          {teachingPlans.map(plan => (
                            <option key={plan.id} value={plan.id}>
                              {plan.course}
                            </option>
                          ))}
                        </select>
                      </div>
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
                
                {/* 教学计划表单 */}
                {activeTab === 'teaching-plans' && (
                  <>
                    <div className="form-group">
                      <label>课程信息（格式：[编号]_[课程名称]）</label>
                      <input
                        type="text"
                        value={teachingPlanFormData.course}
                        onChange={(e) => setTeachingPlanFormData({ ...teachingPlanFormData, course: e.target.value })}
                        required
                        placeholder="例如：001_数学基础"
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>关联课程</label>
                      <select
                        value={teachingPlanFormData.courseId || ''}
                        onChange={(e) => setTeachingPlanFormData({ ...teachingPlanFormData, courseId: e.target.value || undefined })}
                      >
                        <option value="">无关联</option>
                        {courses.map(course => (
                          <option key={course.id} value={course.id}>
                            {course.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
                
                {/* 班级进度表单 */}
                {activeTab === 'class-progress' && (
                  <>
                    <div className="form-row">
                      <div className="form-group">
                        <label>班级ID（格式：N.[序号]）</label>
                        <input
                          type="text"
                          value={classProgressFormData.classId}
                          onChange={(e) => setClassProgressFormData({ ...classProgressFormData, classId: e.target.value })}
                          required
                          placeholder="例如：N.1"
                        />
                      </div>
                      
                      <div className="form-group">
                        <label>关联教学计划</label>
                        <select
                          value={classProgressFormData.teachingPlanId || ''}
                          onChange={(e) => setClassProgressFormData({ ...classProgressFormData, teachingPlanId: e.target.value || undefined })}
                        >
                          <option value="">无关联</option>
                          {teachingPlans.map(plan => (
                            <option key={plan.id} value={plan.id}>
                              {plan.course}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label>进度内容（课程标识 + 资源链接）</label>
                        <input
                          type="text"
                          value={classProgressFormData.progress}
                          onChange={(e) => setClassProgressFormData({ ...classProgressFormData, progress: e.target.value })}
                          required
                          placeholder="例如：001_数学基础 | https://example.com/course/1"
                        />
                      </div>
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

export default UnifiedCourseManagementPage;