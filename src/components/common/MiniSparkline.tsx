import React from 'react';

interface Props {
  data: number[];
  isPositive: boolean;
  width?: number;
  height?: number;
  showDashedLine?: boolean;
}

export const MiniSparkline: React.FC<Props> = ({
  data,
  isPositive,
  width = 64,
  height = 24,
  showDashedLine = true,
}) => {
  if (!data || data.length < 2) return <div style={{ width, height }} />;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data
    .map((val, idx) => {
      const x = (idx / (data.length - 1)) * (width - 4) + 2;
      const y = height - ((val - min) / range) * (height - 8) - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const strokeColor = isPositive ? '#2563EB' : '#EF4444'; // blue for up, red for down matching screenshot 2

  return (
    <svg width={width} height={height} className="overflow-visible shrink-0">
      {showDashedLine && (
        <line
          x1={width * 0.4}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="#D1D5DB"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
      )}
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};
