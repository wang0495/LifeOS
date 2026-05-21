import { createContext, useContext, useReducer, ReactNode, useEffect } from 'react';
import { getLocalStorageItem, setLocalStorageItem, removeLocalStorageItem } from '../../services/storageService';
import { eventBus } from '../../core/EventBus';
type EmotionRecord = any;

interface EmotionState {
  records: EmotionRecord[];
  loading: boolean;
  filter: {
    emotion: string;
    dateRange: string;
    intensity: number;
    location: string;
    weather: string;
  };
  showForm: boolean;
  editingRecord: EmotionRecord | null;
}

type EmotionAction =
  | { type: 'SET_RECORDS'; payload: EmotionRecord[] }
  | { type: 'ADD_RECORD'; payload: EmotionRecord }
  | { type: 'UPDATE_RECORD'; payload: { id: string; updates: Partial<EmotionRecord> } }
  | { type: 'DELETE_RECORD'; payload: string }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_FILTER'; payload: Partial<EmotionState['filter']> }
  | { type: 'SET_SHOW_FORM'; payload: boolean }
  | { type: 'SET_EDITING_RECORD'; payload: EmotionRecord | null }
  | { type: 'RESET_STATE' };

const initialState: EmotionState = {
  records: [],
  loading: false,
  filter: {
    emotion: '',
    dateRange: 'week',
    intensity: 0,
    location: '',
    weather: ''
  },
  showForm: false,
  editingRecord: null
};

function emotionReducer(state: EmotionState, action: EmotionAction): EmotionState {
  switch (action.type) {
    case 'SET_RECORDS':
      return { ...state, records: action.payload, loading: false };
    
    case 'ADD_RECORD':
      return { 
        ...state, 
        records: [...state.records, action.payload],
        loading: false,
        showForm: false
      };
    
    case 'UPDATE_RECORD':
      return {
        ...state,
        records: state.records.map(record => 
          record.id === action.payload.id 
            ? { ...record, ...action.payload.updates }
            : record
        ),
        loading: false,
        editingRecord: null,
        showForm: false
      };
    
    case 'DELETE_RECORD':
      return {
        ...state,
        records: state.records.filter(record => record.id !== action.payload),
        loading: false
      };
    
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    
    case 'SET_FILTER':
      return { ...state, filter: { ...state.filter, ...action.payload } };
    
    case 'SET_SHOW_FORM':
      return { ...state, showForm: action.payload, editingRecord: action.payload ? null : state.editingRecord };
    
    case 'SET_EDITING_RECORD':
      return { 
        ...state, 
        editingRecord: action.payload, 
        showForm: action.payload !== null 
      };
    
    case 'RESET_STATE':
      return initialState;
    
    default:
      return state;
  }
}

interface EmotionContextType {
  state: EmotionState;
  dispatch: React.Dispatch<EmotionAction>;
  // 便捷方法
  addRecord: (record: Omit<EmotionRecord, 'id'>) => void;
  updateRecord: (id: string, updates: Partial<EmotionRecord>) => void;
  deleteRecord: (id: string) => void;
  setFilter: (filter: Partial<EmotionState['filter']>) => void;
  resetState: () => void;
  showAddForm: () => void;
  showEditForm: (record: EmotionRecord) => void;
  hideForm: () => void;
  loadRecords: () => void;
}

const EmotionContext = createContext<EmotionContextType | undefined>(undefined);

export const useEmotionContext = () => {
  const context = useContext(EmotionContext);
  if (!context) {
    throw new Error('useEmotionContext must be used within an EmotionProvider');
  }
  return context;
};

interface EmotionProviderProps {
  children: ReactNode;
}

export const EmotionProvider: React.FC<EmotionProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(emotionReducer, initialState);

  // 从本地存储加载情绪记录
  useEffect(() => {
    loadRecords();
  }, []);

  // 监听账号切换事件
  useEffect(() => {
    // 处理用户登录事件
    const handleUserLoggedIn = () => {
      // 重新加载情绪记录
      loadRecords();
    };

    // 处理用户登出事件
    const handleUserLoggedOut = () => {
      // 重置状态
      dispatch({ type: 'RESET_STATE' });
    };

    // 订阅事件
    const unsubscribeLoggedIn = eventBus.on('userLoggedIn', handleUserLoggedIn);
    const unsubscribeLoggedOut = eventBus.on('userLoggedOut', handleUserLoggedOut);

    // 清理函数
    return () => {
      unsubscribeLoggedIn();
      unsubscribeLoggedOut();
    };
  }, []);

  // 当记录发生变化时，保存到本地存储
  useEffect(() => {
    if (state.records.length > 0) {
      try {
        setLocalStorageItem('sop-emotion-records', state.records);
      } catch (error) {
        console.error('保存情绪记录失败:', error);
      }
    }
  }, [state.records]);

  // 加载情绪记录
  const loadRecords = () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    
    try {
      const savedRecords = getLocalStorageItem<EmotionRecord[]>('sop-emotion-records', []);
      dispatch({ type: 'SET_RECORDS', payload: savedRecords });
    } catch (error) {
      console.error('加载情绪记录失败:', error);
      dispatch({ type: 'SET_RECORDS', payload: [] });
    }
  };

  // 便捷方法
  const addRecord = (recordData: Omit<EmotionRecord, 'id'>) => {
    const newRecord: EmotionRecord = {
      ...recordData,
      id: Date.now().toString()
    };
    
    dispatch({ type: 'ADD_RECORD', payload: newRecord });
  };

  const updateRecord = (id: string, updates: Partial<EmotionRecord>) => {
    dispatch({ type: 'UPDATE_RECORD', payload: { id, updates } });
  };

  const deleteRecord = (id: string) => {
    dispatch({ type: 'DELETE_RECORD', payload: id });
  };

  const setFilter = (filter: Partial<EmotionState['filter']>) => {
    dispatch({ type: 'SET_FILTER', payload: filter });
  };

  const showAddForm = () => {
    dispatch({ type: 'SET_SHOW_FORM', payload: true });
  };

  const showEditForm = (record: EmotionRecord) => {
    dispatch({ type: 'SET_EDITING_RECORD', payload: record });
  };

  const hideForm = () => {
    dispatch({ type: 'SET_SHOW_FORM', payload: false });
    dispatch({ type: 'SET_EDITING_RECORD', payload: null });
  };

  const resetState = () => {
    // 重置状态
    dispatch({ type: 'RESET_STATE' });
    // 清除本地存储中的情绪记录
    removeLocalStorageItem('sop-emotion-records');
  };

  const value: EmotionContextType = {
    state,
    dispatch,
    addRecord,
    updateRecord,
    deleteRecord,
    setFilter,
    resetState,
    showAddForm,
    showEditForm,
    hideForm,
    loadRecords
  };

  return <EmotionContext.Provider value={value}>{children}</EmotionContext.Provider>;
};
