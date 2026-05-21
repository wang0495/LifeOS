import React from 'react';
import { Brain } from 'lucide-react';

interface BehaviorRecommendation {
  type: string;
  content: string;
  score?: number;
}

interface BehaviorRecommendationsProps {
  recommendations: BehaviorRecommendation[];
}

const BehaviorRecommendations: React.FC<BehaviorRecommendationsProps> = ({ recommendations }) => {
  if (!recommendations || recommendations.length === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
      <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200 hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
            <Brain className="w-5 h-5 text-purple-600" />
            <span>行为推荐</span>
          </h3>
        </div>
        <ul className="space-y-2 text-sm text-gray-700">
          {recommendations.slice(0, 6).map((rec, idx) => (
            <li key={idx} className="flex items-start">
              <span className="mr-2 text-purple-600">•</span>
              <span>{rec.content}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default BehaviorRecommendations;