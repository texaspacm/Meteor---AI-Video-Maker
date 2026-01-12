import React, { useState } from 'react';
import { Node } from '@xyflow/react';
import { MODEL_CAPABILITIES } from '/imports/api/config/modelCapabilities';

interface ConfigPanelProps {
  selectedNode: Node | null;
  onUpdateConfig: (nodeId: string, config: Record<string, any>) => void;
  onDeleteNode: (nodeId: string) => void;
}

export const ConfigPanel: React.FC<ConfigPanelProps> = ({
  selectedNode,
  onUpdateConfig,
  onDeleteNode,
}) => {
  const [expandedFields, setExpandedFields] = useState<Set<string>>(new Set());

  const toggleExpand = (field: string) => {
    setExpandedFields(prev => {
      const next = new Set(prev);
      if (next.has(field)) {
        next.delete(field);
      } else {
        next.add(field);
      }
      return next;
    });
  };

  if (!selectedNode || selectedNode.type === 'inputNode') {
    return (
      <div className="w-80 bg-slate-900 border-l border-slate-800 p-4">
        <div className="text-xs text-slate-500 text-center mt-8">
          Select a node to configure
        </div>
      </div>
    );
  }

  const { nodeType, config, label, icon, inputLiterals } = selectedNode.data as any;

  const handleChange = (key: string, value: any) => {
    onUpdateConfig(selectedNode.id, { ...config, [key]: value });
  };

  // Get available options based on node type
  const isGeminiNode = nodeType?.includes('gemini');
  const isVideoNode = nodeType === 'image-to-video' || nodeType === 'image-pair-to-video';
  const isTextNode = nodeType?.includes('text') || nodeType?.includes('prompt') || nodeType?.includes('analyzer');
  const isImageNode = nodeType === 'image-gen' || nodeType === 'image-edit' || nodeType === 'image-variation' || nodeType?.includes('fill');
  
  const providerOptions = isGeminiNode
    ? ['gemini']
    : isVideoNode
    ? ['luma', 'runway']
    : ['runway', 'openai'];

  const modelOptions = MODEL_CAPABILITIES.filter((m) =>
    providerOptions.includes(m.provider)
  ).map((m) => m.model);

  const aspectRatioOptions = ['9:16', '16:9', '1:1', '4:5', '21:9'];
  const resolutionOptions = ['720p', '1080p', '4k'];

  // Determine which config fields to show based on node type
  const showProvider = isVideoNode;
  const showModel = isTextNode || isVideoNode || nodeType === 'image-gen' || nodeType === 'image-edit';
  const showAspectRatio = isVideoNode || nodeType === 'image-gen';
  const showResolution = isVideoNode || nodeType === 'image-gen';
  const showDuration = isVideoNode;
  const showTemperature = isTextNode;
  const showMaxTokens = isTextNode;
  const showTemplate = nodeType === 'prompt-builder';
  
  // Show prompt editing for all nodes that can have prompts (analyzers, image nodes, etc.)
  const showPrompt = nodeType?.includes('analyzer') || nodeType?.includes('fill') || isImageNode;
  const showSystemPrompt = isTextNode || nodeType?.includes('analyzer');

  return (
    <div className="w-80 bg-slate-900 border-l border-slate-800 flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-slate-800">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-lg">{icon}</span>
          <span className="text-sm font-semibold text-slate-100">{label}</span>
        </div>
        <div className="text-[10px] text-slate-500 font-mono">{selectedNode.id}</div>
      </div>

      {/* Config Fields */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Provider (for video nodes) */}
        {showProvider && (
          <ConfigField label="Provider">
            <select
              value={config?.provider || 'luma'}
              onChange={(e) => handleChange('provider', e.target.value)}
              className="config-select"
            >
              {providerOptions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </ConfigField>
        )}

        {/* Model */}
        {showModel && modelOptions.length > 0 && (
          <ConfigField label="Model">
            <select
              value={config?.model || modelOptions[0]}
              onChange={(e) => handleChange('model', e.target.value)}
              className="config-select"
            >
              {modelOptions.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </ConfigField>
        )}

        {/* Aspect Ratio */}
        {showAspectRatio && (
          <ConfigField label="Aspect Ratio">
            <div className="flex flex-wrap gap-1">
              {aspectRatioOptions.map((ar) => (
                <button
                  key={ar}
                  onClick={() => handleChange('aspectRatio', ar)}
                  className={`px-2 py-1 text-[10px] rounded-md transition-colors ${
                    config?.aspectRatio === ar
                      ? 'bg-amber-500 text-slate-900'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {ar}
                </button>
              ))}
            </div>
          </ConfigField>
        )}

        {/* Resolution */}
        {showResolution && (
          <ConfigField label="Resolution">
            <select
              value={config?.resolution || '720p'}
              onChange={(e) => handleChange('resolution', e.target.value)}
              className="config-select"
            >
              {resolutionOptions.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </ConfigField>
        )}

        {/* Duration */}
        {showDuration && (
          <ConfigField label="Duration (seconds)">
            <input
              type="range"
              min={2}
              max={10}
              step={1}
              value={config?.duration || 5}
              onChange={(e) => handleChange('duration', parseInt(e.target.value))}
              className="w-full accent-amber-500"
            />
            <div className="text-center text-xs text-slate-400 mt-1">
              {config?.duration || 5}s
            </div>
          </ConfigField>
        )}

        {/* Temperature */}
        {showTemperature && (
          <ConfigField label="Temperature">
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={config?.temperature ?? 0.7}
              onChange={(e) => handleChange('temperature', parseFloat(e.target.value))}
              className="w-full accent-amber-500"
            />
            <div className="text-center text-xs text-slate-400 mt-1">
              {config?.temperature ?? 0.7}
            </div>
          </ConfigField>
        )}

        {/* Max Tokens */}
        {showMaxTokens && (
          <ConfigField label="Max Tokens">
            <input
              type="number"
              value={config?.maxTokens || 500}
              onChange={(e) => handleChange('maxTokens', parseInt(e.target.value))}
              className="config-input"
              min={100}
              max={4096}
              step={100}
            />
          </ConfigField>
        )}

        {/* Template (for prompt-builder) */}
        {showTemplate && (
          <ConfigField label="Template" expandable onToggle={() => toggleExpand('template')} expanded={expandedFields.has('template')}>
            <textarea
              value={config?.template || ''}
              onChange={(e) => handleChange('template', e.target.value)}
              className="config-textarea"
              rows={expandedFields.has('template') ? 8 : 3}
              placeholder="Use {{variable}} for placeholders"
            />
          </ConfigField>
        )}

        {/* Prompt (for analyzers, image nodes, etc.) */}
        {showPrompt && (
          <ConfigField label="Prompt" expandable onToggle={() => toggleExpand('prompt')} expanded={expandedFields.has('prompt')}>
            <textarea
              value={config?.prompt || ''}
              onChange={(e) => handleChange('prompt', e.target.value)}
              className="config-textarea"
              rows={expandedFields.has('prompt') ? 10 : 4}
              placeholder="Enter the prompt for this node..."
            />
            <div className="text-[9px] text-slate-500 mt-1">
              This prompt is passed directly to the AI model.
            </div>
          </ConfigField>
        )}

        {/* System Prompt (for text generators, analyzers) */}
        {showSystemPrompt && (
          <ConfigField label="System Prompt" expandable onToggle={() => toggleExpand('systemPrompt')} expanded={expandedFields.has('systemPrompt')}>
            <textarea
              value={config?.systemPrompt || ''}
              onChange={(e) => handleChange('systemPrompt', e.target.value)}
              className="config-textarea"
              rows={expandedFields.has('systemPrompt') ? 8 : 3}
              placeholder="Optional system instructions for the AI..."
            />
            <div className="text-[9px] text-slate-500 mt-1">
              Sets the AI's role/behavior before processing.
            </div>
          </ConfigField>
        )}

        {/* Input Literals Section - prompts stored in inputs */}
        {inputLiterals && Object.keys(inputLiterals).length > 0 && (
          <div className="pt-3 mt-3 border-t border-slate-700">
            <div className="text-[10px] font-medium text-amber-400/80 uppercase tracking-wider mb-2">
              📝 Static Inputs
            </div>
            {Object.entries(inputLiterals).map(([key, value]) => {
              // Only show text-based inputs (skip non-strings)
              if (typeof value !== 'string') return null;
              
              const fieldKey = `inputLiteral-${key}`;
              const isExpanded = expandedFields.has(fieldKey);
              
              return (
                <ConfigField 
                  key={key} 
                  label={formatInputLabel(key)}
                  expandable 
                  onToggle={() => toggleExpand(fieldKey)} 
                  expanded={isExpanded}
                >
                  <textarea
                    value={value}
                    onChange={(e) => {
                      const newInputLiterals = { ...inputLiterals, [key]: e.target.value };
                      onUpdateConfig(selectedNode.id, { ...config, _inputLiterals: newInputLiterals });
                    }}
                    className="config-textarea"
                    rows={isExpanded ? 10 : 4}
                    placeholder={`Enter ${key}...`}
                  />
                </ConfigField>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Button */}
      <div className="p-3 border-t border-slate-800">
        <button
          onClick={() => onDeleteNode(selectedNode.id)}
          className="w-full px-3 py-2 text-xs font-medium rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
        >
          Delete Node
        </button>
      </div>

      {/* Scoped styles */}
      <style>{`
        .config-select {
          width: 100%;
          padding: 6px 8px;
          font-size: 11px;
          border-radius: 6px;
          background: rgb(30 41 59);
          border: 1px solid rgb(71 85 105);
          color: rgb(226 232 240);
          outline: none;
        }
        .config-select:focus {
          border-color: rgb(245 158 11 / 0.5);
        }
        .config-input {
          width: 100%;
          padding: 6px 8px;
          font-size: 11px;
          border-radius: 6px;
          background: rgb(30 41 59);
          border: 1px solid rgb(71 85 105);
          color: rgb(226 232 240);
          outline: none;
        }
        .config-input:focus {
          border-color: rgb(245 158 11 / 0.5);
        }
        .config-textarea {
          width: 100%;
          padding: 6px 8px;
          font-size: 11px;
          border-radius: 6px;
          background: rgb(30 41 59);
          border: 1px solid rgb(71 85 105);
          color: rgb(226 232 240);
          outline: none;
          resize: vertical;
          font-family: inherit;
        }
        .config-textarea:focus {
          border-color: rgb(245 158 11 / 0.5);
        }
      `}</style>
    </div>
  );
};

// Helper to format input key names into readable labels
function formatInputLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1') // Add space before capitals
    .replace(/^./, (str) => str.toUpperCase()) // Capitalize first letter
    .replace(/Url/g, 'URL')
    .trim();
}

interface ConfigFieldProps {
  label: string;
  children: React.ReactNode;
  expandable?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
}

const ConfigField: React.FC<ConfigFieldProps> = ({
  label,
  children,
  expandable,
  expanded,
  onToggle,
}) => (
  <div>
    <div className="flex items-center justify-between mb-1.5">
      <label className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
        {label}
      </label>
      {expandable && (
        <button
          onClick={onToggle}
          className="text-[9px] text-slate-500 hover:text-amber-400 transition-colors"
          title={expanded ? 'Collapse' : 'Expand'}
        >
          {expanded ? '⊖ Collapse' : '⊕ Expand'}
        </button>
      )}
    </div>
    {children}
  </div>
);


