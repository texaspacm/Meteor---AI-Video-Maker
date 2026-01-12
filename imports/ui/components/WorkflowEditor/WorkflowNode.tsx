import React, { memo } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';

interface HandleDef {
  name: string;
  type: 'text' | 'image' | 'video';
  optional?: boolean;
}

export interface WorkflowNodeData {
  nodeType: string;
  label: string;
  icon: string;
  inputs: HandleDef[];
  outputs: HandleDef[];
  config: Record<string, any>;
}

// Color coding by data type
const typeColors: Record<string, { bg: string; border: string; handle: string }> = {
  text: { bg: 'bg-amber-500/10', border: 'border-amber-500/40', handle: '#f59e0b' },
  image: { bg: 'bg-cyan-500/10', border: 'border-cyan-500/40', handle: '#06b6d4' },
  video: { bg: 'bg-purple-500/10', border: 'border-purple-500/40', handle: '#a855f7' },
};

export const WorkflowNode = memo(({ data, selected }: NodeProps) => {
  const { label, icon, inputs, outputs, config } = data as WorkflowNodeData;

  return (
    <div
      className={`
        min-w-[200px] rounded-xl border-2 transition-all shadow-lg
        ${selected 
          ? 'border-amber-500 shadow-amber-500/20 ring-2 ring-amber-500/30' 
          : 'border-slate-600 hover:border-slate-500'
        }
        bg-slate-800
      `}
    >
      {/* Input Handles */}
      {inputs.map((input, idx) => (
        <Handle
          key={`in-${input.name}`}
          type="target"
          position={Position.Left}
          id={input.name}
          style={{
            top: `${((idx + 1) / (inputs.length + 1)) * 100}%`,
            background: typeColors[input.type]?.handle || '#94a3b8',
            width: 10,
            height: 10,
            border: '2px solid #1e293b',
          }}
          title={`${input.name} (${input.type})`}
        />
      ))}

      {/* Node Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-700">
        <span className="text-lg">{icon}</span>
        <span className="font-semibold text-sm text-slate-100">{label}</span>
      </div>

      {/* Input/Output Labels */}
      <div className="flex justify-between px-3 py-2 text-[10px]">
        {/* Inputs Column */}
        <div className="flex flex-col gap-1">
          {inputs.map((input) => (
            <div key={input.name} className="flex items-center gap-1.5">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: typeColors[input.type]?.handle || '#94a3b8' }}
              />
              <span className={`text-slate-400 ${input.optional ? 'italic' : ''}`}>
                {input.name}
                {input.optional && ' ?'}
              </span>
            </div>
          ))}
        </div>

        {/* Outputs Column */}
        <div className="flex flex-col gap-1 items-end">
          {outputs.map((output) => (
            <div key={output.name} className="flex items-center gap-1.5">
              <span className="text-slate-400">{output.name}</span>
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: typeColors[output.type]?.handle || '#94a3b8' }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Config Preview */}
      {Object.keys(config || {}).length > 0 && (
        <div className="px-3 py-1.5 border-t border-slate-700 bg-slate-800/50">
          <div className="flex flex-wrap gap-1">
            {Object.entries(config).slice(0, 3).map(([key, value]) => (
              <span
                key={key}
                className="text-[9px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300"
              >
                {key}: {String(value).substring(0, 10)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Output Handles */}
      {outputs.map((output, idx) => (
        <Handle
          key={`out-${output.name}`}
          type="source"
          position={Position.Right}
          id={output.name}
          style={{
            top: `${((idx + 1) / (outputs.length + 1)) * 100}%`,
            background: typeColors[output.type]?.handle || '#94a3b8',
            width: 10,
            height: 10,
            border: '2px solid #1e293b',
          }}
          title={`${output.name} (${output.type})`}
        />
      ))}
    </div>
  );
});

WorkflowNode.displayName = 'WorkflowNode';







