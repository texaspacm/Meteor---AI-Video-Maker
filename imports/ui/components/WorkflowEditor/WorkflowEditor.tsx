import React, { useCallback, useState, useMemo, useEffect } from 'react';
import { Meteor } from 'meteor/meteor';
import { useTracker } from 'meteor/react-meteor-data';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
  MarkerType,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { NodePalette } from './NodePalette';
import { ConfigPanel } from './ConfigPanel';
import { WorkflowNode } from './WorkflowNode';
import { InputNode, InputField } from './InputNode';
import { 
  workflowToReactFlow, 
  reactFlowToWorkflow,
  getNodeTypeConfig,
  generateWorkflowId,
} from './workflowConverter';
import { CustomWorkflows, CustomWorkflowDefinition } from '/imports/api/collections/CustomWorkflows';

// Register custom node types
const nodeTypes = {
  workflowNode: WorkflowNode,
  inputNode: InputNode,
};

// Custom edge style
const defaultEdgeOptions = {
  type: 'smoothstep',
  markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
  style: { stroke: '#94a3b8', strokeWidth: 2 },
  animated: false,
};

interface WorkflowEditorProps {
  initialWorkflow?: CustomWorkflowDefinition;
  onSave?: (workflow: CustomWorkflowDefinition) => void;
  onClose?: () => void;
}

export const WorkflowEditor: React.FC<WorkflowEditorProps> = ({
  initialWorkflow,
  onSave,
  onClose,
}) => {
  // Subscribe to saved workflows
  const { savedWorkflows, isLoading, subError } = useTracker(() => {
    const handle = Meteor.subscribe('customWorkflows.all', {
      onStop: (error: any) => {
        if (error) {
          console.error('❌ [WorkflowEditor] Subscription stopped with error:', error);
        }
      },
      onReady: () => {
        console.log('✅ [WorkflowEditor] Subscription ready!');
      },
    });
    
    const ready = handle.ready();
    const workflows = CustomWorkflows.find({}, { sort: { updatedAt: -1 } }).fetch();
    
    console.log('📊 [WorkflowEditor] Subscription state:', { 
      ready, 
      workflowCount: workflows.length,
      subscriptionId: handle.subscriptionId,
    });
    
    return {
      savedWorkflows: workflows,
      isLoading: !ready,
      subError: null,
    };
  }, []);

  // State for current workflow being edited
  const [currentWorkflow, setCurrentWorkflow] = useState<CustomWorkflowDefinition | undefined>(initialWorkflow);
  const [showLoadModal, setShowLoadModal] = useState(false);

  // Convert initial workflow to React Flow format
  const getDefaultNodes = (): Node[] => [
    {
      id: 'input',
      type: 'inputNode',
      position: { x: 100, y: 100 },
      data: {
        label: 'Workflow Input',
        fields: [
          { name: 'imageUrl', type: 'image', label: 'Image' },
          { name: 'prompt', type: 'text', label: 'Prompt' },
          { name: 'aspectRatio', type: 'select', label: 'Aspect Ratio' },
          { name: 'duration', type: 'number', label: 'Duration' },
        ] as InputField[],
      },
    },
  ];

  const { initialNodes, initialEdges } = useMemo(() => {
    if (currentWorkflow) {
      return workflowToReactFlow(currentWorkflow);
    }
    return {
      initialNodes: getDefaultNodes(),
      initialEdges: [] as Edge[],
    };
  }, [currentWorkflow]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [workflowMeta, setWorkflowMeta] = useState({
    id: currentWorkflow?.id || '',
    label: currentWorkflow?.meta?.label || 'New Workflow',
    description: currentWorkflow?.meta?.description || '',
  });
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<any>(null);
  const [showInputModal, setShowInputModal] = useState(false);
  const [runInputs, setRunInputs] = useState<Record<string, any>>({});

  // Load a saved workflow
  const loadWorkflow = useCallback((workflow: CustomWorkflowDefinition) => {
    setCurrentWorkflow(workflow);
    const { initialNodes: newNodes, initialEdges: newEdges } = workflowToReactFlow(workflow);
    setNodes(newNodes);
    setEdges(newEdges);
    setWorkflowMeta({
      id: workflow.id,
      label: workflow.meta?.label || 'Untitled',
      description: workflow.meta?.description || '',
    });
    setSelectedNode(null);
    setShowLoadModal(false);
  }, [setNodes, setEdges]);

  // Create new workflow
  const handleNew = useCallback(() => {
    setCurrentWorkflow(undefined);
    setNodes(getDefaultNodes());
    setEdges([]);
    setWorkflowMeta({
      id: '',
      label: 'New Workflow',
      description: '',
    });
    setSelectedNode(null);
  }, [setNodes, setEdges]);

  // Delete a saved workflow
  const handleDeleteWorkflow = useCallback(async (workflowId: string) => {
    if (!confirm('Are you sure you want to delete this workflow?')) return;
    try {
      await Meteor.callAsync('customWorkflows.delete', workflowId);
    } catch (error: any) {
      alert(`Failed to delete: ${error.message}`);
    }
  }, []);

  // Reset a system workflow to its default definition
  const handleResetWorkflow = useCallback(async (workflowId: string) => {
    if (!confirm('Reset this workflow to its default definition? Any customizations will be lost.')) return;
    try {
      await Meteor.callAsync('customWorkflows.reset', workflowId);
      alert('Workflow reset to default successfully!');
    } catch (error: any) {
      alert(`Failed to reset: ${error.message}`);
    }
  }, []);

  // Handle new connections
  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => addEdge({ ...params, ...defaultEdgeOptions }, eds));
    },
    [setEdges]
  );

  // Handle node selection
  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
  }, []);

  // Handle pane click (deselect)
  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  // Add node from palette
  const addNode = useCallback(
    (nodeType: string) => {
      const nodeConfig = getNodeTypeConfig(nodeType);
      const newNode: Node = {
        id: `${nodeType}-${Date.now()}`,
        type: 'workflowNode',
        position: { x: 400, y: nodes.length * 150 + 50 },
        data: {
          nodeType,
          label: nodeConfig.label,
          icon: nodeConfig.icon,
          inputs: nodeConfig.inputs,
          outputs: nodeConfig.outputs,
          config: { ...nodeConfig.defaultConfig },
        },
      };
      setNodes((nds) => [...nds, newNode]);
    },
    [nodes, setNodes]
  );

  // Update node config
  const updateNodeConfig = useCallback(
    (nodeId: string, config: Record<string, any>) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id !== nodeId) return node;
          
          // If _inputLiterals is being updated, also update inputLiterals in data
          const newInputLiterals = config._inputLiterals 
            ? { ...(node.data as any).inputLiterals, ...config._inputLiterals }
            : (node.data as any).inputLiterals;
          
          return { 
            ...node, 
            data: { 
              ...node.data, 
              config,
              inputLiterals: newInputLiterals,
            } 
          };
        })
      );
      // Update selected node if it's the one being edited
      if (selectedNode?.id === nodeId) {
        setSelectedNode((prev) => {
          if (!prev) return prev;
          const newInputLiterals = config._inputLiterals 
            ? { ...(prev.data as any).inputLiterals, ...config._inputLiterals }
            : (prev.data as any).inputLiterals;
          return {
            ...prev,
            data: {
              ...prev.data,
              config,
              inputLiterals: newInputLiterals,
            },
          };
        });
      }
    },
    [setNodes, selectedNode]
  );

  // Delete node
  const deleteNode = useCallback(
    (nodeId: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNode?.id === nodeId) {
        setSelectedNode(null);
      }
    },
    [setNodes, setEdges, selectedNode]
  );

  // Save workflow to MongoDB
  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const workflowId = workflowMeta.id || generateWorkflowId(workflowMeta.label);
      const workflow = reactFlowToWorkflow(nodes, edges, { 
        ...workflowMeta, 
        id: workflowId 
      });
      
      await Meteor.callAsync('customWorkflows.save', {
        ...workflow,
        _id: currentWorkflow?._id,
      });
      
      setWorkflowMeta(m => ({ ...m, id: workflowId }));
      onSave?.(workflow as CustomWorkflowDefinition);
      alert('Workflow saved successfully!');
    } catch (error: any) {
      console.error('Failed to save workflow:', error);
      alert(`Failed to save: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }, [nodes, edges, workflowMeta, currentWorkflow, onSave]);

  // Get input fields for run modal
  const inputFields = useMemo(() => {
    const inputNode = nodes.find(n => n.type === 'inputNode');
    return (inputNode?.data as any)?.fields || [];
  }, [nodes]);

  // Open run modal
  const handleRunClick = useCallback(() => {
    setRunInputs({});
    setRunResult(null);
    setShowInputModal(true);
  }, []);

  // Execute workflow directly (in-memory, no save required)
  const handleRun = useCallback(async () => {
    setRunning(true);
    setRunResult(null);
    try {
      const workflowId = `temp-${Date.now()}`;
      const workflow = reactFlowToWorkflow(nodes, edges, { 
        ...workflowMeta, 
        id: workflowId 
      });
      
      // Call a special method that runs the workflow directly without saving
      const result = await Meteor.callAsync('customWorkflows.runDirect', workflow, runInputs);
      
      setRunResult(result);
      setShowInputModal(false);
    } catch (error: any) {
      console.error('Failed to run workflow:', error);
      setRunResult({ error: error.message });
    } finally {
      setRunning(false);
    }
  }, [nodes, edges, workflowMeta, runInputs]);

  return (
    <div className="h-full flex bg-slate-950">
      {/* Node Palette Sidebar */}
      <NodePalette onAddNode={addNode} />

      {/* Main Editor Canvas */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          nodeTypes={nodeTypes}
          defaultEdgeOptions={defaultEdgeOptions}
          fitView
          snapToGrid
          snapGrid={[16, 16]}
          className="bg-slate-900"
        >
          <Background 
            variant={BackgroundVariant.Dots} 
            gap={16} 
            size={1} 
            color="#334155" 
          />
          <Controls className="!bg-slate-800 !border-slate-700 !rounded-lg [&>button]:!bg-slate-800 [&>button]:!border-slate-700 [&>button]:!text-slate-300 [&>button:hover]:!bg-slate-700" />
          <MiniMap
            nodeColor={(node) => {
              if (node.type === 'inputNode') return '#8b5cf6';
              return '#f59e0b';
            }}
            className="!bg-slate-800 !border-slate-700 !rounded-lg"
            maskColor="rgba(15, 23, 42, 0.8)"
          />

          {/* Top Panel - Workflow Info & Actions */}
          <Panel position="top-center">
            <div className="flex items-center gap-3 bg-slate-800/90 backdrop-blur px-4 py-2 rounded-xl border border-slate-700 shadow-xl">
              <input
                type="text"
                value={workflowMeta.label}
                onChange={(e) => setWorkflowMeta((m) => ({ ...m, label: e.target.value }))}
                className="bg-transparent text-white font-semibold text-sm outline-none min-w-[200px] border-b border-transparent focus:border-amber-500/50"
                placeholder="Workflow Name"
              />
              <div className="w-px h-6 bg-slate-600" />
              <button
                onClick={handleNew}
                className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
              >
                New
              </button>
              <button
                onClick={() => setShowLoadModal(true)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors flex items-center gap-1.5"
              >
                <span>📂</span>
                <span>Load</span>
                {savedWorkflows.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px]">
                    {savedWorkflows.length}
                  </span>
                )}
              </button>
              {onClose && (
                <button
                  onClick={onClose}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  Close
                </button>
              )}
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={handleRunClick}
                disabled={running}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-500 text-slate-900 hover:bg-amber-400 transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                <span>▶</span>
                <span>{running ? 'Running...' : 'Run'}</span>
              </button>
            </div>
          </Panel>

          {/* Run Result Panel */}
          {runResult && (
            <Panel position="bottom-center">
              <div className="max-w-lg bg-slate-800/95 backdrop-blur px-4 py-3 rounded-xl border border-slate-700 shadow-xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">
                    {runResult.error ? '❌ Run Failed' : '✅ Run Complete'}
                  </span>
                  <button
                    onClick={() => setRunResult(null)}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    ✕
                  </button>
                </div>
                {runResult.error ? (
                  <p className="text-xs text-red-400">{runResult.error}</p>
                ) : (
                  <div className="text-xs text-slate-400">
                    <p>Run ID: {runResult.runId}</p>
                    {runResult.results && (
                      <pre className="mt-2 p-2 bg-slate-900 rounded text-[10px] max-h-32 overflow-auto">
                        {JSON.stringify(runResult.results, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            </Panel>
          )}
        </ReactFlow>
      </div>

      {/* Config Panel Sidebar */}
      <ConfigPanel
        selectedNode={selectedNode}
        onUpdateConfig={updateNodeConfig}
        onDeleteNode={deleteNode}
      />

      {/* Run Input Modal */}
      {showInputModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
              <h3 className="text-sm font-semibold text-white">Run Workflow</h3>
              <button
                onClick={() => setShowInputModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
              {inputFields.map((field: InputField) => (
                <div key={field.name}>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    {field.label}
                  </label>
                  {field.type === 'image' ? (
                    <input
                      type="url"
                      placeholder="https://example.com/image.jpg"
                      value={runInputs[field.name] || ''}
                      onChange={(e) => setRunInputs(prev => ({ ...prev, [field.name]: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-600 text-slate-200 outline-none focus:border-amber-500/50"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={runInputs[field.name] || ''}
                      onChange={(e) => setRunInputs(prev => ({ ...prev, [field.name]: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-600 text-slate-200 outline-none focus:border-amber-500/50"
                    >
                      <option value="">Select...</option>
                      {['9:16', '16:9', '1:1', '4:5', '21:9'].map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : field.type === 'number' ? (
                    <input
                      type="number"
                      value={runInputs[field.name] || ''}
                      onChange={(e) => setRunInputs(prev => ({ ...prev, [field.name]: parseInt(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-600 text-slate-200 outline-none focus:border-amber-500/50"
                    />
                  ) : (
                    <textarea
                      placeholder={`Enter ${field.label.toLowerCase()}...`}
                      value={runInputs[field.name] || ''}
                      onChange={(e) => setRunInputs(prev => ({ ...prev, [field.name]: e.target.value }))}
                      rows={3}
                      className="w-full px-3 py-2 text-xs rounded-lg bg-slate-900 border border-slate-600 text-slate-200 outline-none focus:border-amber-500/50 resize-none"
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 px-4 py-3 border-t border-slate-700">
              <button
                onClick={() => setShowInputModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRun}
                disabled={running}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-amber-500 text-slate-900 hover:bg-amber-400 transition-colors disabled:opacity-50"
              >
                {running ? 'Running...' : 'Run Workflow'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Load Workflow Modal */}
      {showLoadModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <span>📂</span>
                <span>Saved Workflows</span>
              </h3>
              <button
                onClick={() => setShowLoadModal(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto">
              {isLoading ? (
                <div className="text-center py-8 text-slate-400 text-sm">Loading...</div>
              ) : savedWorkflows.length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-slate-500 text-4xl mb-2">📭</div>
                  <p className="text-slate-400 text-sm">No saved workflows yet</p>
                  <p className="text-slate-500 text-xs mt-1">Create a workflow and click Save to see it here</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {savedWorkflows.map((wf) => (
                    <div
                      key={wf._id}
                      className="group flex items-center gap-3 p-3 rounded-lg bg-slate-700/50 hover:bg-slate-700 transition-colors cursor-pointer"
                      onClick={() => loadWorkflow(wf)}
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg ${
                        wf.isSystemWorkflow 
                          ? 'bg-violet-600/30 border border-violet-500/50' 
                          : 'bg-slate-600'
                      }`}>
                        {wf.isSystemWorkflow ? '⚙️' : '🔧'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-slate-200 truncate flex items-center gap-2">
                          {wf.meta?.label || 'Untitled'}
                          {wf.isSystemWorkflow && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-500/20 text-violet-300 border border-violet-500/30">
                              System
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                          <span>{wf.nodes?.length || 0} nodes</span>
                          <span>•</span>
                          <span>v{wf.version || 1}</span>
                          {wf.updatedAt && (
                            <>
                              <span>•</span>
                              <span>{new Date(wf.updatedAt).toLocaleDateString()}</span>
                            </>
                          )}
                        </div>
                      </div>
                      {wf.isSystemWorkflow ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleResetWorkflow(wf.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-all"
                          title="Reset to default"
                        >
                          🔄
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteWorkflow(wf._id!);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all"
                          title="Delete workflow"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end px-4 py-3 border-t border-slate-700">
              <button
                onClick={() => setShowLoadModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

