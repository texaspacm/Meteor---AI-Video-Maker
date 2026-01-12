import React, { useState } from 'react';

interface NodeCategory {
  name: string;
  icon: string;
  nodes: { type: string; label: string; icon: string; description: string }[];
}

const categories: NodeCategory[] = [
  {
    name: 'Text / Prompts',
    icon: '📝',
    nodes: [
      { type: 'prompt-builder', label: 'Prompt Builder', icon: '📝', description: 'Build prompts from templates' },
      { type: 'prompt-enhancer', label: 'Prompt Enhancer', icon: '✨', description: 'GPT-powered prompt enhancement' },
      { type: 'gemini-prompt-enhancer', label: 'Gemini Enhancer', icon: '💎', description: 'Gemini-powered enhancement' },
      { type: 'text-generator', label: 'Text Generator', icon: '📄', description: 'Generate text with GPT' },
      { type: 'gemini-text-generator', label: 'Gemini Text', icon: '💬', description: 'Generate text with Gemini' },
    ],
  },
  {
    name: 'Vision / Analysis',
    icon: '👁️',
    nodes: [
      { type: 'image-analyzer', label: 'Image Analyzer', icon: '👁️', description: 'GPT-4o vision analysis' },
      { type: 'gemini-image-analyzer', label: 'Gemini Vision', icon: '🔍', description: 'Gemini vision analysis' },
    ],
  },
  {
    name: 'Image Generation',
    icon: '🖼️',
    nodes: [
      { type: 'image-gen', label: 'Image Generator', icon: '🖼️', description: 'Runway text-to-image' },
      { type: 'image-edit', label: 'Image Edit', icon: '✏️', description: 'Runway image editing' },
      { type: 'image-variation', label: 'Image Variation', icon: '🔄', description: 'Generate image variations' },
      { type: 'gemini-image-fill', label: 'Gemini Fill', icon: '🎨', description: 'Gemini image generation' },
    ],
  },
  {
    name: 'Video Generation',
    icon: '🎬',
    nodes: [
      { type: 'image-to-video', label: 'Image to Video', icon: '🎬', description: 'Luma/Runway video' },
      { type: 'image-pair-to-video', label: 'Keyframe Video', icon: '🎞️', description: 'Transition between keyframes' },
    ],
  },
];

interface NodePaletteProps {
  onAddNode: (nodeType: string) => void;
}

export const NodePalette: React.FC<NodePaletteProps> = ({ onAddNode }) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>('Text / Prompts');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredCategories = categories.map((cat) => ({
    ...cat,
    nodes: cat.nodes.filter(
      (n) =>
        n.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        n.description.toLowerCase().includes(searchTerm.toLowerCase())
    ),
  })).filter((cat) => cat.nodes.length > 0);

  return (
    <div className="w-56 bg-slate-900 border-r border-slate-800 flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-slate-800">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          Node Palette
        </h3>
        <input
          type="text"
          placeholder="Search nodes..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-800 border border-slate-700 text-slate-200 placeholder:text-slate-500 outline-none focus:border-amber-500/50"
        />
      </div>

      {/* Categories */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredCategories.map((category) => (
          <div key={category.name}>
            <button
              onClick={() =>
                setExpandedCategory(
                  expandedCategory === category.name ? null : category.name
                )
              }
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              <span>{category.icon}</span>
              <span className="flex-1">{category.name}</span>
              <svg
                className={`w-3 h-3 transition-transform ${
                  expandedCategory === category.name ? 'rotate-90' : ''
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>

            {expandedCategory === category.name && (
              <div className="mt-1 ml-2 space-y-1">
                {category.nodes.map((node) => (
                  <button
                    key={node.type}
                    onClick={() => onAddNode(node.type)}
                    className="w-full flex items-start gap-2 p-2 rounded-lg text-left bg-slate-800/50 hover:bg-slate-800 border border-transparent hover:border-amber-500/30 transition-all group"
                  >
                    <span className="text-base">{node.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-slate-200 group-hover:text-amber-400 transition-colors">
                        {node.label}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {node.description}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="p-3 border-t border-slate-800">
        <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">
          Data Types
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { type: 'text', color: '#f59e0b', label: 'Text' },
            { type: 'image', color: '#06b6d4', label: 'Image' },
            { type: 'video', color: '#a855f7', label: 'Video' },
          ].map((t) => (
            <div key={t.type} className="flex items-center gap-1">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: t.color }}
              />
              <span className="text-[10px] text-slate-400">{t.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};







