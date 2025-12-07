import React, { useMemo, useState } from 'react';
import { Meteor } from 'meteor/meteor';
import { useSubscribe, useFind } from 'meteor/react-meteor-data';
import MultiFrameUploadcareCropper, {
  RatioLabel,
  MultiFrameOutput,
} from '../components/UploadcareImageCropper';
import { realEstateImageToVideo } from '/imports/api/workflows/definitions/realEstateImageToVideo';
import { imageToAngles } from '/imports/api/workflows/definitions/imageToAngles';
import { closetStageAndAnimate } from '/imports/api/workflows/definitions/closetStageAndAnimate';
import { Runs, Run } from '/imports/api/collections/Runs';

const workflows = [realEstateImageToVideo, imageToAngles, closetStageAndAnimate];
const createRequestId = () =>
  `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

function parseAspect(aspect: string): number {
  const [w, h] = aspect.split(':').map(Number);
  return w / h;
}

export const WorkflowRunner: React.FC = () => {
  const [workflowId, setWorkflowId] = useState<string>(workflows[0].id);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [primaryImages, setPrimaryImages] = useState<string[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);
  const [lastRunId, setLastRunId] = useState<string | null>(null);
  const [cropperOpen, setCropperOpen] = useState(false);

  const workflow = useMemo(
    () => workflows.find(w => w.id === workflowId)!,
    [workflowId]
  );

  const ui = workflow.meta?.ui;
  const primaryAspect = ui?.primaryMediaInput?.aspectRatio || '16:9';
  const aspect = parseAspect(primaryAspect);
  const aspectOptions: RatioLabel[] = Array.from(
    new Set<RatioLabel>([
      (primaryAspect as RatioLabel) || '16:9',
      '9:16',
      '16:9',
      '1:1',
      '4:5',
    ])
  );

  const runsSubReady = useSubscribe('runs.byWorkflow', workflowId);
  const runs = useFind(
    () =>
      Runs.find(
        { workflowId },
        { sort: { createdAt: -1 }, limit: 5 }
      ) as Mongo.Cursor<Run>,
    [workflowId]
  );

  const activeRun =
    runs.find(r => r.runId === lastRunId) ||
    runs.find(r => r.status === 'running') ||
    runs[0];

  const onCropChange = (output: MultiFrameOutput) => {
    const urls = [output.Frame1, output.Frame2, output.Frame3].filter(Boolean) as string[];
    setPrimaryImages(urls);
    setImagePreview(urls[0] || null);
  };

  const onChangeField = (name: string, value: string) => {
    setFormValues(prev => ({ ...prev, [name]: value }));
  };

  const run = () => {
    const primaryFields: string[] =
      (ui as any)?.primaryMediaInputs?.map((p: any) => p.field).filter(Boolean) ||
      (ui?.primaryMediaInput?.field ? [ui.primaryMediaInput.field] : []);

    const firstImage = primaryImages[0];

    if (!firstImage && !primaryFields.length) {
      alert('Workflow is missing a primary media input.');
      return;
    }

    if (!firstImage) {
      alert('Please upload and crop an image first.');
      return;
    }
    setRunning(true);

    const input = { ...formValues };
    if (primaryFields.length === 0 && ui?.primaryMediaInput?.field) {
      primaryFields.push(ui.primaryMediaInput.field);
    }
    primaryFields.forEach((field, idx) => {
      input[field] = primaryImages[idx] || primaryImages[0] || '';
    });

    const requestId = createRequestId();

    Meteor.call('workflows.run', workflow.id, input, requestId, (err, res) => {
      setRunning(false);
      if (err) {
        alert(err.message);
        return;
      }
      setLastResult(res);
      setLastRunId(res?.runId || null);
    });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-1">
          <label className="text-xs uppercase tracking-wide text-slate-400">Workflow</label>
          <div className="flex items-center gap-3">
            <select
              value={workflowId}
              onChange={e => setWorkflowId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm min-w-[240px]"
            >
              {workflows.map(w => (
                <option key={w.id} value={w.id}>
                  {w.meta?.label || w.id}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-400">{workflow.meta?.description}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-sm text-slate-50">Photo</h2>
            <button
              type="button"
              onClick={() => setCropperOpen(true)}
              className="text-[11px] px-3 py-1 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 transition"
            >
              Open Cropper
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(primaryImages.length ? primaryImages : [null, null]).slice(0, 2).map((url, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-center overflow-hidden text-xs text-slate-500"
                style={{ aspectRatio: primaryAspect, minHeight: 180 }}
              >
                {url ? <img src={url} className="w-full h-full object-contain" /> : 'No image'}
              </div>
            ))}
          </div>
          {!primaryImages.length && (
            <div className="text-xs text-slate-400">
              Paste Uploadcare URLs/UUIDs in the cropper to generate frames.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-4">
          <h2 className="font-medium text-sm text-slate-50">Details</h2>
          <div className="grid grid-cols-1 gap-3">
            {ui.fields?.map((f: any) => (
              <div key={f.name} className="space-y-1 text-sm">
                <label className="block text-slate-200">{f.label}</label>
                {f.type === 'select' ? (
                  <select
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
                    value={formValues[f.name] || f.default || ''}
                    onChange={e => onChangeField(f.name, e.target.value)}
                  >
                    {(f.options || []).map((opt: string) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm"
                    type={f.type === 'number' ? 'number' : 'text'}
                    value={formValues[f.name] ?? f.default ?? ''}
                    onChange={e => onChangeField(f.name, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>

          <button
            className="w-full mt-1 px-4 py-3 rounded-xl bg-sky-500 text-sm font-semibold disabled:opacity-50"
            onClick={run}
            disabled={running}
          >
            {running ? 'Running…' : 'Run Workflow'}
          </button>

          <div className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
            <div className="font-semibold">Progress</div>
            {!runsSubReady && <div>Loading run history…</div>}
            {runsSubReady && !activeRun && <div>No runs yet.</div>}
            {runsSubReady && activeRun && (
              <div className="space-y-1">
                <div>Status: {activeRun.status}</div>
                {activeRun.status === 'failed' && activeRun.errorMessage && (
                  <div className="text-rose-400">Error: {activeRun.errorMessage}</div>
                )}
                {typeof activeRun.currentNodeIndex === 'number' &&
                  typeof activeRun.totalNodes === 'number' && (
                    <div>
                      Step {Math.min(
                        activeRun.currentNodeIndex + 1,
                        activeRun.totalNodes
                      )}{' '}
                      / {activeRun.totalNodes}{' '}
                      {activeRun.currentNodeId && `(${activeRun.currentNodeId})`}
                    </div>
                  )}
                {activeRun.completedAt && (
                  <div className="text-slate-400">
                    Finished at {new Date(activeRun.completedAt).toLocaleTimeString()}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {cropperOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-6xl max-h-[90vh] bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div>
                <div className="text-sm font-semibold text-slate-50">Crop Frames</div>
                <div className="text-xs text-slate-400">Uploadcare cropper (supports multiple frames)</div>
              </div>
              <div className="flex gap-2">
                <button
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800"
                  onClick={() => setCropperOpen(false)}
                >
                  Done
                </button>
              </div>
            </div>
            <div className="p-4 overflow-auto max-h-[calc(90vh-60px)]">
              <MultiFrameUploadcareCropper
                aspectOptions={aspectOptions}
                frames={(ui as any)?.primaryMediaInputs?.length || 1}
                width={520}
                maxPreviewHeight={560}
                onChange={onCropChange}
              />
            </div>
          </div>
        </div>
      )}

      {lastResult && (
        <pre className="mt-4 text-xs bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto">
          {JSON.stringify(lastResult, null, 2)}
        </pre>
      )}
    </div>
  );
};
