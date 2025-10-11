

import React from 'react';

// Fix: Extended CardProps to include standard HTML div attributes. This allows
// props like `onClick` to be passed to the underlying div element, fixing a type
// error in CreateGroupModal.tsx.
interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ children, className = '', ...props }) => {
  return (
    <div
      className={`bg-white rounded-xl shadow-md border-2 border-gray-300 overflow-hidden transition-all duration-300 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;