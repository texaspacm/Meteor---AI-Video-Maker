import React from 'react';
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
  if (!selectedNode || selectedNode.type === 'inputNode') {
    return (
      <div className="w-64 bg-slate-900 border-l border-slate-800 p-4">
        <div className="text-xs text-slate-500 text-center mt-8">
          Select a node to configure
        </div>
      </div>
    );
  }

  const { nodeType, config, label, icon } = selectedNode.data as any;

  const handleChange = (key: string, value: any) => {
    onUpdateConfig(selectedNode.id, { ...config, [key]: value });
  };

  // Get available options based on node type
  const isGeminiNode = nodeType?.includes('gemini');
  const isVideoNode = nodeType === 'image-to-video' || nodeType === 'image-pair-to-video';
  const isTextNode = nodeType?.includes('text') || nodeType?.includes('prompt') || nodeType?.includes('analyzer');
  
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
  const showPrompt = nodeType?.includes('analyzer');

  return (
    <div className="w-64 bg-slate-900 border-l border-slate-800 flex flex-col">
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
          <ConfigField label="Template">
            <textarea
              value={config?.template || ''}
              onChange={(e) => handleChange('template', e.target.value)}
              className="config-textarea"
              rows={3}
              placeholder="Use {{variable}} for placeholders"
            />
          </ConfigField>
        )}

        {/* Prompt (for analyzers) */}
        {showPrompt && (
          <ConfigField label="Analysis Prompt">
            <textarea
              value={config?.prompt || ''}
              onChange={(e) => handleChange('prompt', e.target.value)}
              className="config-textarea"
              rows={3}
              placeholder="Describe what to analyze..."
            />
          </ConfigField>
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

const ConfigField: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div>
    <label className="block text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1.5">
      {label}
    </label>
    {children}
  </div>
);


