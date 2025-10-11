import React from 'react';
import Card from './common/Card';

interface QuickActionsProps {
  onNavigate: (view: string) => void;
}

const QuickActions: React.FC<QuickActionsProps> = ({ onNavigate }) => {
  const actions = [
    {
      id: 'challenges',
      icon: '🏅',
      title: 'Join Challenge',
      description: 'Browse & join challenges',
      color: 'bg-yellow-50 hover:bg-yellow-100 border-yellow-200',
      view: 'challenges'
    },
    {
      id: 'badges',
      icon: '🏆',
      title: 'View Badges',
      description: 'Check achievements',
      color: 'bg-purple-50 hover:bg-purple-100 border-purple-200',
      view: 'badges'
    },
    {
      id: 'partners',
      icon: '🤝',
      title: 'Find Partner',
      description: 'Study with someone',
      color: 'bg-blue-50 hover:bg-blue-100 border-blue-200',
      view: 'partners'
    },
    {
      id: 'groups',
      icon: '👥',
      title: 'Study Groups',
      description: 'Join or create groups',
      color: 'bg-green-50 hover:bg-green-100 border-green-200',
      view: 'groups'
    },
    {
      id: 'resources',
      icon: '📚',
      title: 'Resources',
      description: 'Browse materials',
      color: 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200',
      view: 'resources'
    }
  ];

  return (
    <Card className="p-6">
      <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
        <span className="text-xl">⚡</span>
        <span>Quick Actions</span>
      </h3>
      
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {actions.map(action => (
          <button
            key={action.id}
            onClick={() => onNavigate(action.view)}
            className={`p-4 rounded-lg border-2 transition-all hover:scale-105 ${action.color} text-left`}
          >
            <div className="text-3xl mb-2">{action.icon}</div>
            <div className="font-semibold text-gray-900 text-sm mb-1">{action.title}</div>
            <div className="text-xs text-gray-600">{action.description}</div>
          </button>
        ))}
      </div>
    </Card>
  );
};

export default QuickActions;
