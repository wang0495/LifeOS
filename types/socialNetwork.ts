export interface Contact {
  id: string;
  name: string;
  avatar: string;
  relationship: string;
  relationshipStatus: string;
  relationshipType: string;
  closeness: 1 | 2 | 3 | 4 | 5 | number;
  lastContact: number;
  contactFrequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  notes: string;
  tags: string[];
  profile: string;
  company: string;
  position: string;
  location: string;
  socialMedia: {
    wechat?: string;
    qq?: string;
    email?: string;
    phone?: string;
  };
  importantDates: {
    birthday?: number;
    anniversary?: number;
    other?: { name: string; date: number }[];
  };
  interactions: Interaction[];
  createdAt: number;
  updatedAt: number;
}

export interface SocialGroup {
  id: string;
  name: string;
  color: string;
  contacts: string[];
  description: string;
}

export interface Interaction {
  id: string;
  type: 'message' | 'call' | 'meeting' | 'gift' | 'help' | string;
  date: number;
  note: string;
  details: string;
  contact: string;
  occasion: string;
  tags: string[];
  sentiment: 'positive' | 'neutral' | 'negative';
  createdAt: number;
  updatedAt: number;
}

export interface Message {
  id: string;
  contactId: string;
  content: string;
  timestamp: number;
  read: boolean;
  type: 'sent' | 'received';
}

export interface Gift {
  id: string;
  name: string;
  amount: number;
  date: number;
  type: string;
  contact: string;
  occasion: string;
  tags: string[];
  notes: string;
  createdAt: number;
  updatedAt: number;
}