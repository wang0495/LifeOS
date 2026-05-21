import React, { createContext, useContext, useEffect, useState } from 'react';

// 服务上下文类型定义
interface ServiceContextType {
  getService: (name: string) => any;
  registerService: (name: string, service: any, options?: any) => void;
  hasService: (name: string) => boolean;
  getAllServices: () => Map<string, any>;
}

// 创建服务上下文
const ServiceContext = createContext<ServiceContextType | undefined>(undefined);

// 服务提供者组件
export const ServiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [services, setServices] = useState<Map<string, any>>(new Map());

  const getService = (name: string): any => {
    return services.get(name);
  };

  const registerService = (name: string, service: any, options?: any): void => {
    setServices(prev => {
      const newServices = new Map(prev);
      newServices.set(name, service);
      return newServices;
    });
  };

  const hasService = (name: string): boolean => {
    return services.has(name);
  };

  const getAllServices = (): Map<string, any> => {
    return new Map(services);
  };

  const contextValue: ServiceContextType = {
    getService,
    registerService,
    hasService,
    getAllServices,
  };

  return (
    <ServiceContext.Provider value={contextValue}>
      {children}
    </ServiceContext.Provider>
  );
};

// 自定义 Hook 用于使用服务
export const useService = (serviceName: string): any => {
  const context = useContext(ServiceContext);
  
  if (!context) {
    throw new Error('useService must be used within a ServiceProvider');
  }

  const service = context.getService(serviceName);
  
  if (!service) {
    console.warn(`Service "${serviceName}" not found in context`);
    return null;
  }

  return service;
};

// 导出服务上下文 Hook
export const useServiceContext = (): ServiceContextType => {
  const context = useContext(ServiceContext);
  
  if (!context) {
    throw new Error('useServiceContext must be used within a ServiceProvider');
  }

  return context;
};

export default ServiceContext;