import React, { memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';

export interface InputField {
  name: string;
  type: 'image' | 'text' | 'select' | 'number';
  label: string;
  options?: string[];
  default?: any;
}

export interface InputNodeData {
  label: string;
  fields: InputField[];
}

const typeColors: Record<string, string> = {
  text: '#f59e0b',
  image: '#06b6d4',
  select: '#10b981',
  number: '#8b5cf6',
};

export const InputNode = memo(({ data, selected }: NodeProps) => {
  const { label, fields } = data as InputNodeData;

  return (
    <div
      className={`
        min-w-[180px] rounded-xl border-2 transition-all shadow-lg
        ${selected 
          ? 'border-violet-500 shadow-violet-500/20 ring-2 ring-violet-500/30' 
          : 'border-violet-600/50 hover:border-violet-500/70'
        }
        bg-gradient-to-br from-violet-900/80 to-slate-800
      `}
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-violet-700/50">
        <span className="text-lg">📥</span>
        <span className="font-semibold text-sm text-violet-100">{label}</span>
      </div>

      {/* Fields */}
      <div className="p-2 space-y-1">
        {fields.map((field) => (
          <div
            key={field.name}
            className="flex items-center justify-between px-2 py-1 rounded-lg bg-slate-800/50"
          >
            <span className="text-[11px] text-slate-300">{field.label}</span>
            <div
              className="w-2.5 h-2.5 rounded-full"
              style={{ background: typeColors[field.type] || '#94a3b8' }}
            />
          </div>
        ))}
      </div>

      {/* Output Handles for each field */}
      {fields.map((field, idx) => (
        <Handle
          key={field.name}
          type="source"
          position={Position.Right}
          id={field.name}
          style={{
            top: `${60 + idx * 28}px`,
            background: typeColors[field.type] || '#94a3b8',
            width: 10,
            height: 10,
            border: '2px solid #1e293b',
          }}
          title={`$input.${field.name}`}
        />
      ))}
    </div>
  );
});

InputNode.displayName = 'InputNode';







