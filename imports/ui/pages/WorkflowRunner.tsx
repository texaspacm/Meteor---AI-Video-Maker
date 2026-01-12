import React, { useMemo, useState, useCallback, useEffect } from 'react';
import { Meteor } from 'meteor/meteor';
import { useSubscribe, useFind } from 'meteor/react-meteor-data';
import MultiFrameUploadcareCropper, {
  RatioLabel,
  MultiFrameOutput,
} from '../components/UploadcareImageCropper';
import PhotoSelectorModal, { PhotoSelectorResult } from '../components/PhotoSelectorModal';
import { Runs, Run } from '/imports/api/collections/Runs';
import { Outputs, GenerationOutput } from '/imports/api/collections/Outputs';
import { Usage, UsageRecord } from '/imports/api/collections/Usage';
import { CustomWorkflows, CustomWorkflowDefinition } from '/imports/api/collections/CustomWorkflows';
const Icon = {
  Search: (props: any) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <circle cx="11" cy="11" r="7" strokeWidth="2" />
      <line x1="16.65" y1="16.65" x2="21" y2="21" strokeWidth="2" />
    </svg>
  ),
  Image: (props: any) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" strokeWidth="2" />
      <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
      <path d="M21 15l-5-5-11 11" strokeWidth="2" />
    </svg>
  ),
  Video: (props: any) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <rect x="3" y="5" width="15" height="14" rx="2" strokeWidth="2" />
      <path d="M21 7l-3 2v6l3 2V7z" strokeWidth="2" />
    </svg>
  ),
  Hash: (props: any) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M5 9h14M5 15h14M10 3L8 21M16 3l-2 18" strokeWidth="2" />
    </svg>
  ),
  Sparkles: (props: any) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z" strokeWidth="2" />
      <path d="M5 18l.5 1.5L7 20l-1.5.5L5 22l-.5-1.5L3 20l1.5-.5L5 18zM19 14l.5 1.5L21 16l-1.5.5L19 18l-.5-1.5L17 16l1.5-.5L19 14z" strokeWidth="2" />
    </svg>
  ),
  ArrowUp: (props: any) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M12 19V5M5 12l7-7 7 7" strokeWidth="2" />
    </svg>
  ),
  Layers: (props: any) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path d="M12 3l8 4.5-8 4.5-8-4.5L12 3z" strokeWidth="2" />
      <path d="M4 12l8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" strokeWidth="2" />
    </svg>
  ),
};

const createRequestId = () =>
  `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

// --- BlurHash decoder (adapted from woltapp/blurhash TypeScript impl) ---
function decodeBlurHash(blurHash: string, width: number, height: number, punch = 1): Uint8ClampedArray | null {
  if (!blurHash || blurHash.length < 6) return null;

  const decode83 = (str: string) => {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';
    let value = 0;
    for (let i = 0; i < str.length; i++) value = value * 83 + chars.indexOf(str[i]);
    return value;
  };

  const sRGBToLinear = (value: number) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const linearTosRGB = (value: number) => {
    const v = Math.max(0, Math.min(1, value));
    return v <= 0.0031308 ? Math.round(v * 12.92 * 255 + 0.5) : Math.round((1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255 + 0.5);
  };

  const decodeDC = (value: number) => {
    const r = value >> 16;
    const g = (value >> 8) & 255;
    const b = value & 255;
    return [sRGBToLinear(r), sRGBToLinear(g), sRGBToLinear(b)];
  };
  const decodeAC = (value: number, maximumValue: number) => {
    const quantize = (v: number) => {
      const v2 = v / 9;
      return Math.sign(v2) * Math.pow(Math.abs(v2), 1.5);
    };
    const r = quantize(Math.floor(value / (19 * 19)));
    const g = quantize(Math.floor(value / 19) % 19);
    const b = quantize(value % 19);
    return [r * maximumValue, g * maximumValue, b * maximumValue];
  };

  const sizeFlag = decode83(blurHash[0]);
  const numY = Math.floor(sizeFlag / 9) + 1;
  const numX = (sizeFlag % 9) + 1;
  const quantisedMaximumValue = decode83(blurHash[1]);
  const maximumValue = (quantisedMaximumValue + 1) / 166;

  const colors: number[][] = [];
  colors.push(decodeDC(decode83(blurHash.substring(2, 6))));
  let pos = 6;
  for (let i = 1; i < numX * numY; i++) {
    colors.push(decodeAC(decode83(blurHash.substring(pos, pos + 2)), maximumValue * punch));
    pos += 2;
  }

  const pixels = new Uint8ClampedArray(width * height * 4);
  let idx = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < numY; j++) {
        for (let i = 0; i < numX; i++) {
          const basis = Math.cos((Math.PI * x * i) / width) * Math.cos((Math.PI * y * j) / height);
          const color = colors[i + j * numX];
          r += color[0] * basis;
          g += color[1] * basis;
          b += color[2] * basis;
        }
      }
      pixels[idx++] = linearTosRGB(r);
      pixels[idx++] = linearTosRGB(g);
      pixels[idx++] = linearTosRGB(b);
      pixels[idx++] = 255;
    }
  }
  return pixels;
}

function buildPreviewJsonUrl(url: string | undefined | null) {
  if (!url) return null;
  const parts = url.split('/-/');
  const base = parts[0];
  return `${base}/-/preview/-/json/`;
}

function useBlurHashDataUrl(inputUrl: string | undefined | null) {
  const [dataUrl, setDataUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      const previewJson = buildPreviewJsonUrl(inputUrl);
      if (!previewJson) return;
      try {
        const res = await fetch(previewJson);
        if (!res.ok) return;
        const json = await res.json();
        const bh = json?.blurhash;
        const w = 32, h = 32;
        const pixels = decodeBlurHash(bh, w, h);
        if (!pixels) return;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const imageData = ctx.createImageData(w, h);
        imageData.data.set(pixels);
        ctx.putImageData(imageData, 0, 0);
        const url = canvas.toDataURL();
        if (!cancelled) setDataUrl(url);
      } catch (e) {
        console.warn('blurhash preview fetch failed', e);
      }
    }
    run();
    return () => { cancelled = true; };
  }, [inputUrl]);
  return dataUrl;
}
type PrefillState = {
  workflowId: string;
  formValues: Record<string, string>;
  primaryImages: string[];
};

function parseAspect(aspect: string): number {
  const [w, h] = aspect.split(':').map(Number);
  return w / h;
}

export const WorkflowRunner: React.FC = () => {
  // Subscribe to workflows from MongoDB (single source of truth)
  const workflowsLoading = useSubscribe('customWorkflows.all');
  const workflows = useFind(() => CustomWorkflows.find({}, { sort: { 'meta.label': 1 } }), []);

  const [workflowId, setWorkflowId] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [primaryImages, setPrimaryImages] = useState<string[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);
  const [lastRunId, setLastRunId] = useState<string | null>(null);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [photoSelectorOpen, setPhotoSelectorOpen] = useState(false);
  const [photoSelectorFrameIndex, setPhotoSelectorFrameIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pendingPrefill, setPendingPrefill] = useState<PrefillState | null>(null);
  const [recreateParentRunId, setRecreateParentRunId] = useState<string | null>(null);

  const workflow = useMemo(
    () => workflowId ? workflows.find(w => w.id === workflowId) : null,
    [workflowId, workflows]
  );

  // Auto-select first workflow when workflows load
  useEffect(() => {
    if (!workflowId && workflows.length > 0) {
      setWorkflowId(workflows[0].id);
    }
  }, [workflows, workflowId]);

  // Track whether we just applied a prefill to avoid resetting on the next effect run
  const justAppliedPrefillRef = React.useRef(false);
  // Track previous workflowId to detect genuine workflow switches
  const prevWorkflowIdRef = React.useRef(workflowId);

  React.useEffect(() => {
    if (pendingPrefill && pendingPrefill.workflowId === workflowId) {
      setFormValues(pendingPrefill.formValues || {});
      setPrimaryImages(pendingPrefill.primaryImages || []);
      setImagePreview(
        pendingPrefill.primaryImages && pendingPrefill.primaryImages[0]
          ? pendingPrefill.primaryImages[0]
          : null
      );
      setError(null);
      justAppliedPrefillRef.current = true;
      setPendingPrefill(null);
      prevWorkflowIdRef.current = workflowId;
      return;
    }
    
    // Skip reset if we just applied a prefill (pendingPrefill becoming null)
    if (justAppliedPrefillRef.current) {
      justAppliedPrefillRef.current = false;
      return;
    }
    
    // Only reset when workflow actually changes (not when pendingPrefill clears)
    if (prevWorkflowIdRef.current !== workflowId) {
      setFormValues({});
      setPrimaryImages([]);
      setImagePreview(null);
      setError(null);
      prevWorkflowIdRef.current = workflowId;
    }
  }, [workflowId, pendingPrefill]);

  const ui = workflow?.meta?.ui;
  const primaryAspect = ui?.primaryMediaInput?.aspectRatio || '16:9';
  const aspect = parseAspect(primaryAspect);
  
  // Get aspect ratio field from workflow
  const aspectField = ui?.fields?.find((f: any) => f.name === 'aspectRatio');
  
  // Calculate aspect options from field options or use defaults
  const aspectOptions: RatioLabel[] = useMemo(() => {
    const fieldOptions = (aspectField?.options as RatioLabel[]) || [];
    const defaultOptions: RatioLabel[] = [
      (primaryAspect as RatioLabel) || '16:9',
      '9:16',
      '16:9',
      '1:1',
      '4:5',
      '21:9',
    ];
    // Create stable array reference by sorting
    const uniqueOptions = Array.from(
      new Set<RatioLabel>([...fieldOptions, ...defaultOptions].filter(Boolean) as RatioLabel[])
    );
    return uniqueOptions.sort();
  }, [JSON.stringify(aspectField?.options), primaryAspect]);

  // Get current aspect ratio from form or use default
  const currentAspectRatio = useMemo(() => {
    const fromForm = formValues['aspectRatio'] as RatioLabel;
    const fromDefault = aspectField?.default as RatioLabel;
    const fromOptions = aspectOptions[0];
    const result = fromForm || fromDefault || fromOptions || '16:9';
    
    console.log('━━━ WorkflowRunner: currentAspectRatio calculation ━━━');
    console.log('  formValues.aspectRatio:', fromForm);
    console.log('  aspectField?.default:', fromDefault);
    console.log('  aspectOptions[0]:', fromOptions);
    console.log('  → RESULT:', result);
    console.log('  aspectOptions:', aspectOptions);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    return result;
  }, [formValues, aspectField, aspectOptions]);

  const runsSubReady = useSubscribe('runs.all');
  const runs = useFind(
    () =>
      Runs.find(
        {},
        { sort: { createdAt: -1 }, limit: 20 }
      ) as Mongo.Cursor<Run>,
    []
  );

  const activeRun =
    runs.find(r => r.runId === lastRunId) ||
    runs.find(r => r.status === 'running') ||
    runs[0];

  const onCropChange = React.useCallback((output: MultiFrameOutput) => {
    console.log('📥 onCropChange - Received cropped output:');
    console.log('  Full output:', output);
    console.log('  Frame1:', output.Frame1);
    console.log('  Frame2:', output.Frame2);
    console.log('  Frame3:', output.Frame3);
    const urls = [output.Frame1, output.Frame2, output.Frame3].filter(Boolean) as string[];
    console.log('  → Extracted URLs array:', urls);
    console.log('  → URLs count:', urls.length);
    urls.forEach((url, idx) => {
      console.log(`    [${idx}] ${url.substring(0, 80)}...`);
    });
    setPrimaryImages(urls);
    setImagePreview(urls[0] || null);
    console.log('  → Set primaryImages state with', urls.length, 'URL(s)');
  }, []);

  // Handler for photo selector - when user selects and crops a photo
  const onPhotoSelect = useCallback((result: PhotoSelectorResult) => {
    console.log('📸 onPhotoSelect - Photo selected from DAM:');
    console.log('  sourceUrl:', result.sourceUrl);
    console.log('  croppedUrl:', result.croppedUrl);
    console.log('  thumbUrl:', result.thumbUrl);
    console.log('  frameIndex:', photoSelectorFrameIndex);
    
    setPrimaryImages(prev => {
      const next = [...prev];
      // Ensure array has enough slots
      while (next.length <= photoSelectorFrameIndex) {
        next.push('');
      }
      // Use cropped URL if available, otherwise thumbnail
      next[photoSelectorFrameIndex] = result.croppedUrl || result.thumbUrl || result.sourceUrl;
      console.log('  → Updated primaryImages:', next);
      return next;
    });
    
    // Update preview with the first available image
    setImagePreview(prev => {
      if (photoSelectorFrameIndex === 0) {
        return result.croppedUrl || result.thumbUrl || result.sourceUrl;
      }
      return prev;
    });
  }, [photoSelectorFrameIndex]);

  // Open photo selector for a specific frame
  const openPhotoSelector = useCallback((frameIndex: number) => {
    setPhotoSelectorFrameIndex(frameIndex);
    setPhotoSelectorOpen(true);
  }, []);

  const onChangeField = (name: string, value: string) => {
    console.log('🔄 onChangeField called:', { name, value });
    if (name === 'aspectRatio') {
      console.log('🎯 ASPECT RATIO CHANGED TO:', value);
    }
    setFormValues(prev => {
      const next = { ...prev, [name]: value };
      console.log('  → New formValues:', next);
      return next;
    });
  };

  const run = () => {
    // Guard: require a workflow to be selected
    if (!workflow) {
      setError('Please select a workflow first.');
      return;
    }

    console.log('🚀 run - Starting workflow execution');
    console.log('  Current primaryImages:', primaryImages);
    console.log('  primaryImages.length:', primaryImages.length);
    
    const primaryFields: string[] =
      (ui as any)?.primaryMediaInputs?.map((p: any) => p.field).filter(Boolean) ||
      (ui?.primaryMediaInput?.field ? [ui.primaryMediaInput.field] : []);

    console.log('  Primary fields from workflow:', primaryFields);
    console.log('  primaryFields.length:', primaryFields.length);

    const firstImage = primaryImages[0];

    if (!firstImage && !primaryFields.length) {
      setError('Workflow is missing a primary media input.');
      return;
    }

    if (!firstImage) {
      setError('Please upload and crop an image first.');
      return;
    }
    
    setError(null);
    setRunning(true);

    const input = { ...formValues };
    if (primaryFields.length === 0 && ui?.primaryMediaInput?.field) {
      primaryFields.push(ui.primaryMediaInput.field);
    }
    
    console.log('  Mapping primaryImages to input fields:');
    primaryFields.forEach((field, idx) => {
      // Only set the field if the corresponding image exists
      // Don't fall back to primaryImages[0] for secondary fields
      if (idx === 0) {
        // First field always gets first image (or empty if missing)
        input[field] = primaryImages[idx] || '';
        console.log(`    [${idx}] ${field} = ${input[field] ? input[field].substring(0, 80) + '...' : '(empty)'}`);
      } else {
        // Secondary fields (Frame 2, 3, etc.) only set if that specific image exists
        if (primaryImages[idx]) {
          input[field] = primaryImages[idx];
          console.log(`    [${idx}] ${field} = ${primaryImages[idx].substring(0, 80)}...`);
        } else {
          console.log(`    [${idx}] ${field} = (not set - no image at this index)`);
          // Don't set the field at all if the image doesn't exist
          // This prevents sending empty strings or duplicates to the API
        }
      }
    });

    console.log('  Final workflow input:', input);
    console.log('  input.imageUrl:', input.imageUrl);
    console.log('  input.imageUrl2:', input.imageUrl2);

    const requestId = createRequestId();

    Meteor.call('workflows.run', workflow.id, input, requestId, recreateParentRunId, (err, res) => {
      setRunning(false);
      setRecreateParentRunId(null);
      if (err) {
        console.error('❌ Workflow error:', err);
        setError(err.message || 'An unexpected error occurred. Please try again.');
        return;
      }
      console.log('✅ Workflow completed:', res);
      setError(null);
      setLastResult(res);
      setLastRunId(res?.runId || null);
      // Clear images after submit
      setPrimaryImages([]);
      setImagePreview(null);
    });
  };

  const handleRecreateFromRun = (sourceRun: Run, outputs?: GenerationOutput[]) => {
    const workflowForRun = workflows.find(w => w.id === sourceRun.workflowId);
    const uiForRun = workflowForRun?.meta?.ui;
    
    const primaryFields: string[] =
      (uiForRun as any)?.primaryMediaInputs?.map((p: any) => p.field).filter(Boolean) ||
      (uiForRun?.primaryMediaInput?.field ? [uiForRun.primaryMediaInput.field] : []);

    if (primaryFields.length === 0 && uiForRun?.primaryMediaInput?.field) {
      primaryFields.push(uiForRun.primaryMediaInput.field);
    }

    const sourceInput = (sourceRun as any).input || {};
    
    let primaryImagesFromRun = primaryFields
      .map(field => sourceInput?.[field])
      .filter(Boolean) as string[];

    // Fallback 1: try any input keys that look like image/frame fields
    if (!primaryImagesFromRun.length) {
      const imageKeys = Object.keys(sourceInput || {}).filter(k =>
        /^image|^frame/i.test(k)
      );
      primaryImagesFromRun = imageKeys
        .map(k => sourceInput[k])
        .filter(Boolean) as string[];
    }
    
    // Fallback 2: try to get input image URL from output metadata
    if (!primaryImagesFromRun.length && outputs && outputs.length > 0) {
      for (const output of outputs) {
        const meta = output.meta || {};
        // Check various possible metadata keys for input image
        const possibleKeys = ['imageUrl', 'image1Url', 'inputImageUrl', 'sourceImageUrl', 'image', 'inputImage'];
        for (const key of possibleKeys) {
          if (meta[key] && typeof meta[key] === 'string') {
            primaryImagesFromRun.push(meta[key]);
            break;
          }
        }
        // Also check for second image
        const secondaryKeys = ['imageUrl2', 'image2Url'];
        for (const key of secondaryKeys) {
          if (meta[key] && typeof meta[key] === 'string') {
            primaryImagesFromRun.push(meta[key]);
            break;
          }
        }
        if (primaryImagesFromRun.length) break;
      }
    }

    const nextFormValues: Record<string, string> = {};
    Object.entries(sourceInput || {}).forEach(([key, value]) => {
      if (primaryFields.includes(key)) return;
      if (value === undefined || value === null) return;
      if (typeof value === 'object') return;
      nextFormValues[key] = String(value);
    });

    setPendingPrefill({
      workflowId: sourceRun.workflowId,
      formValues: nextFormValues,
      primaryImages: primaryImagesFromRun,
    });
    setRecreateParentRunId(sourceRun.parentRunId || sourceRun.runId);
    setWorkflowId(sourceRun.workflowId);
    setImagePreview(primaryImagesFromRun[0] || null);
    
    // Scroll to composer after state updates
    setTimeout(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }, 100);
  };

  // Handler for using an output asset as input for a new fresh run
  const handleUseOutputAsInput = (url: string, kind: 'video' | 'image') => {
    console.log('[WorkflowRunner] Using output as input:', { url: url.substring(0, 80), kind });
    
    // Clear the form for a fresh run
    setFormValues({});
    setRecreateParentRunId(null);
    setError(null);
    
    // Set the output as the primary image
    setPrimaryImages([url]);
    setImagePreview(url);
    
    // If no workflow is selected, leave it as-is so user can choose
    // The composer will show the image and let them pick a workflow
    
    // Scroll to bottom where the composer is
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  return (
    <div className="relative flex min-h-screen bg-white text-slate-900 w-full">
      <main className="mt-4 pb-[380px] px-6 w-full max-w-[1500px] mx-auto space-y-8 overflow-x-hidden">
        <div className="space-y-3">
          <button
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-800 transition-colors"
          >
            <svg 
              className={`w-4 h-4 transition-transform ${filtersOpen ? 'rotate-90' : ''}`}
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            Search Filters
          </button>
          
          {filtersOpen && (
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
          <SearchBar />
          <div className="flex items-center gap-3 text-sm text-slate-700">
            <label className="text-xs uppercase tracking-wide text-slate-500">Workflow</label>
            <select
              value={workflowId}
              onChange={e => setWorkflowId(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm min-w-[220px] text-slate-900"
            >
              {workflows.map(w => (
                <option key={w._id || w.id} value={w.id}>
                  {w.meta?.label || w.id}
                </option>
              ))}
            </select>
          </div>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-600" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-red-800">Error</h3>
                <p className="mt-1 text-sm text-red-700">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                className="flex-shrink-0 rounded-lg p-1 text-red-600 hover:bg-red-100"
                aria-label="Dismiss error"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}

        <RecentRuns runs={runs} runsSubReady={runsSubReady} workflows={workflows} onRecreate={handleRecreateFromRun} onUseAsInput={handleUseOutputAsInput} />

        {lastResult && (
          <pre className="text-xs bg-white border border-slate-200 rounded-lg p-3 overflow-x-auto text-slate-800">
            {JSON.stringify(lastResult, null, 2)}
          </pre>
        )}
      </main>

      <ChatDock>
        <GenerationComposer
          ui={ui}
          workflow={workflow}
          workflows={workflows}
          workflowId={workflowId}
          onWorkflowChange={setWorkflowId}
          formValues={formValues}
          onChangeField={onChangeField}
          primaryImages={primaryImages}
          imagePreview={imagePreview}
          openCropper={() => setCropperOpen(true)}
          openPhotoSelector={openPhotoSelector}
          run={run}
          running={running}
          activeRun={activeRun}
          aspectOptions={aspectOptions}
          onRemoveImage={(idx) => {
            setPrimaryImages(prev => {
              const next = [...prev];
              next.splice(idx, 1);
              const first = next.find(Boolean) || null;
              setImagePreview(first);
              return next;
            });
          }}
        />
      </ChatDock>

      {/* Keep cropper always mounted to preserve crop state, but hide when not open */}
      <div 
        className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 ${cropperOpen ? '' : 'hidden'}`}
        style={{ display: cropperOpen ? undefined : 'none' }}
      >
        <div className="relative w-full max-w-6xl min-w-[640px] h-[90vh] bg-white rounded-2xl border border-gray-200 shadow-2xl flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 flex-shrink-0">
            <div>
              <div className="text-sm font-semibold text-gray-900">Crop Frames</div>
              <div className="text-xs text-gray-500">Uploadcare cropper (supports multiple frames)</div>
            </div>
            <div className="flex gap-2">
              <button
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
                onClick={() => setCropperOpen(false)}
              >
                Done
              </button>
            </div>
          </div>
          <div className="flex-1 p-4 overflow-auto">
            <div className="h-full w-auto [&>div]:max-w-full [&>div]:mx-auto [&>div]:p-4 [&>div]:h-full [&>div]:min-h-0 [&>div]:overflow-auto">
              <MultiFrameUploadcareCropper
                aspectOptions={aspectOptions}
                selectedAspect={currentAspectRatio}
                frames={(ui as any)?.primaryMediaInputs?.length || 1}
                width={620}
                maxPreviewHeight={640}
                onChange={onCropChange}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Photo Selector Modal - Algolia-powered image search */}
      <PhotoSelectorModal
        open={photoSelectorOpen}
        onClose={() => setPhotoSelectorOpen(false)}
        onSelect={onPhotoSelect}
        aspectRatio={currentAspectRatio}
        cdnBase="https://cdn.lineups.io/"
        cropWidth={1280}
        thumbnailWidth={320}
      />
    </div>
  );
};

// --- Additional UI pieces adapted from chat layout ---

function SearchBar() {
  return (
    <div className="relative flex w-full max-w-xl">
      <Icon.Search className="w-[18px] h-[18px] text-foreground/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-1 focus-visible:ring-slate-300 hover:border-slate-300"
        placeholder="Search generations..."
        aria-label="Search generations"
      />
    </div>
  );
}

function RecentRuns({ runs, runsSubReady, workflows, onRecreate, onUseAsInput }: { runs: Run[]; runsSubReady: boolean; workflows: CustomWorkflowDefinition[]; onRecreate: (run: Run, outputs?: GenerationOutput[]) => void; onUseAsInput?: (url: string, kind: 'video' | 'image') => void }) {
  const groupedByParent = useMemo(() => {
    const map: Record<string, Run[]> = {};
    runs.forEach(run => {
      const key = run.parentRunId || run.runId;
      if (!map[key]) map[key] = [];
      map[key].push(run);
    });
    Object.values(map).forEach(group => {
      group.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });
    return map;
  }, [runs]);

  const groupedRows = useMemo(() => {
    const seen = new Set<string>();
    const rows: { primary: Run; group: Run[] }[] = [];
    runs.forEach(run => {
      const key = run.parentRunId || run.runId;
      if (seen.has(key)) return;
      seen.add(key);
      const group = groupedByParent[key] || [run];
      const primary = group[0] || run;
      rows.push({ primary, group });
    });
    return rows;
  }, [runs, groupedByParent]);

  const runsByDate = useMemo(() => {
    const grouped: Record<string, { primary: Run; group: Run[] }[]> = {};
    groupedRows.forEach(row => {
      const date = new Date(row.primary.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(row);
    });
    return grouped;
  }, [groupedRows]);

  if (!runsSubReady) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-gray-600">Recent Runs</p>
        <div className="text-sm text-gray-500">Loading…</div>
      </div>
    );
  }

  if (groupedRows.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-gray-600">Recent Runs</p>
        <div className="text-sm text-gray-500">No runs yet.</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {Object.entries(runsByDate).map(([date, dateRuns]) => (
        <div key={date}>
          <p className="text-md font-medium text-gray-600 mb-4.5">{date}</p>
          <div className="space-y-4">
            {dateRuns.map(row => (
              <RunCard key={row.primary._id || row.primary.runId} run={row.primary} runGroup={row.group} workflows={workflows} onRecreate={onRecreate} onUseAsInput={onUseAsInput} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function RunCard({ run, runGroup, workflows, onRecreate, onUseAsInput }: { run: Run; runGroup: Run[]; workflows: CustomWorkflowDefinition[]; onRecreate: (run: Run, outputs?: GenerationOutput[]) => void; onUseAsInput?: (url: string, kind: 'video' | 'image') => void }) {
  const groupRunIds = React.useMemo(() => {
    const ids = (runGroup && runGroup.length ? runGroup : [run]).map(r => r.runId);
    return Array.from(new Set(ids));
  }, [runGroup, run]);

  const outputsSubReady = useSubscribe('outputs.byRuns', groupRunIds);
  const outputs = useFind(
    () =>
      Outputs.find(
        { runId: { $in: groupRunIds }, deletedAt: { $exists: false } },
        { sort: { createdAt: 1 } }
      ) as Mongo.Cursor<GenerationOutput>,
    [groupRunIds.join(',')]
  );

  const usageSubReady = useSubscribe('usage.byRuns', groupRunIds);
  const usageRecords = useFind(
    () =>
      Usage.find(
        { runId: { $in: groupRunIds } },
        { sort: { createdAt: 1 } }
      ) as Mongo.Cursor<UsageRecord>,
    [groupRunIds.join(',')]
  );

  // Show both video and image outputs (not just videos)
  const mediaOutputs = outputs.filter(o => o.kind === 'video' || o.kind === 'image');
  const workflow = workflows.find(w => w.id === run.workflowId);
  const [deleting, setDeleting] = React.useState(false);
  const [logsModalOpen, setLogsModalOpen] = React.useState(false);
  const [previewImageUrl, setPreviewImageUrl] = React.useState<string | null>(null);

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this run?')) {
      setDeleting(true);
      Meteor.call('runs.delete', run.runId, (err: any) => {
        setDeleting(false);
        if (err) {
          console.error('Failed to delete run:', err);
        }
      });
    }
  };

  const handleRecreate = () => {
    onRecreate(run, outputs);
  };

  // Get workflow label (1-2 words)
  const workflowLabel = workflow?.meta?.label || run.workflowId;
  const shortLabel = workflowLabel.split(' ').slice(0, 2).join(' ');

  // Get status display
  const getStatusBadge = () => {
    switch (run.status) {
      case 'running':
        return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded font-medium bg-blue-100 text-blue-700">Running</span>;
      case 'completed':
        return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded font-medium bg-green-100 text-green-700">Complete</span>;
      case 'failed':
        return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded font-medium bg-red-100 text-red-700">Failed</span>;
      default:
        return <span className="inline-flex items-center text-xs px-2 py-0.5 rounded font-medium bg-gray-100 text-gray-700">{run.status}</span>;
    }
  };

  // Get metadata from first output
  const firstOutput = mediaOutputs[0];
  const metadata = firstOutput?.meta || {};

  // Determine if outputs are portrait orientation
  const isPortrait = mediaOutputs.some(o => {
    const ar = o.meta?.aspectRatio || '16:9';
    const [w, h] = ar.split(':').map(Number);
    return h > w; // Portrait if height > width
  });

  // Build grid classes based on video count and orientation
  const getGridClasses = () => {
    if (isPortrait) {
      // Portrait videos: horizontal row, fit as many as needed
      return 'flex flex-row gap-2 justify-start items-start';
    }
    
    // Landscape videos: always 2 columns so videos are 50% width
    // This prevents layout shift when the 2nd video comes in
    return 'grid grid-cols-2 gap-2';
  };

  return (
    <div className="mt-2.5 flex gap-3 items-start overflow-hidden">
      {/* Media outputs (video and image) with inline actions */}
      <div className={`flex-1 min-w-0 ${getGridClasses()}`}>
        {mediaOutputs.length > 0 ? (
          mediaOutputs.map((output, idx) => (
            <OutputThumbnail 
              key={output._id || idx} 
              output={output} 
              isFullWidth={!isPortrait && mediaOutputs.length === 1}
              isPortrait={isPortrait}
              onRecreate={handleRecreate}
              onShowLogs={() => setLogsModalOpen(true)}
              onDelete={handleDelete}
              onUseAsInput={onUseAsInput}
              deleting={deleting}
              workflowLabel={shortLabel}
            />
          ))
        ) : (
          <BlurPlaceholder
            loading={!outputsSubReady}
            imageUrl={
              (run.input as any)?.imageUrl ||
              (run.input as any)?.image1Url ||
              (run.input as any)?.imageUrl2 ||
              (run.input as any)?.image2Url
            }
            aspectRatio={(run.input as any)?.aspectRatio || '16:9'}
            isPortrait={(() => {
              const ar = (run.input as any)?.aspectRatio || '16:9';
              const [w, h] = ar.split(':').map(Number);
              return h > w;
            })()}
          />
        )}
      </div>

      {/* Compact metadata sidebar */}
      <div className="flex flex-col gap-1.5 w-36 flex-shrink-0">
        <p className="text-xs font-semibold text-gray-900">{shortLabel}</p>
        {getStatusBadge()}
        
        {/* Metadata row */}
        {firstOutput && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 mt-1">
            {metadata.aspectRatio && <span>{metadata.aspectRatio}</span>}
            {metadata.resolution && <span>{metadata.resolution}</span>}
            {metadata.duration && <span>{metadata.duration}s</span>}
          </div>
        )}

        {/* Input frames preview */}
        {run.input && (run.input.imageUrl || run.input.image1Url) && (
          <div className="flex gap-1 mt-1">
            {run.input.imageUrl && (
              <button 
                type="button"
                onClick={() => setPreviewImageUrl(run.input.imageUrl)}
                className="w-6 h-6 rounded border border-gray-200 bg-gray-100 overflow-hidden hover:ring-2 hover:ring-indigo-400 hover:ring-offset-1 transition-all cursor-pointer"
              >
                <img src={run.input.imageUrl} alt="Input" className="w-full h-full object-cover" />
              </button>
            )}
            {run.input.imageUrl2 && (
              <button 
                type="button"
                onClick={() => setPreviewImageUrl(run.input.imageUrl2)}
                className="w-6 h-6 rounded border border-gray-200 bg-gray-100 overflow-hidden hover:ring-2 hover:ring-indigo-400 hover:ring-offset-1 transition-all cursor-pointer"
              >
                <img src={run.input.imageUrl2} alt="Input 2" className="w-full h-full object-cover" />
              </button>
            )}
            {run.input.image1Url && (
              <button 
                type="button"
                onClick={() => setPreviewImageUrl(run.input.image1Url)}
                className="w-6 h-6 rounded border border-gray-200 bg-gray-100 overflow-hidden hover:ring-2 hover:ring-indigo-400 hover:ring-offset-1 transition-all cursor-pointer"
              >
                <img src={run.input.image1Url} alt="Input" className="w-full h-full object-cover" />
              </button>
            )}
            {run.input.image2Url && (
              <button 
                type="button"
                onClick={() => setPreviewImageUrl(run.input.image2Url)}
                className="w-6 h-6 rounded border border-gray-200 bg-gray-100 overflow-hidden hover:ring-2 hover:ring-indigo-400 hover:ring-offset-1 transition-all cursor-pointer"
              >
                <img src={run.input.image2Url} alt="Input 2" className="w-full h-full object-cover" />
              </button>
            )}
          </div>
        )}

        {/* Action buttons - Logs for runs without outputs, Delete always available */}
        <div className="flex gap-1.5 mt-2">
          {/* Logs button - show for stuck runs or failed runs */}
          {(mediaOutputs.length === 0 || run.status === 'failed') && (
            <button
              onClick={() => setLogsModalOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-1 text-[10px] px-2 py-1.5 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 hover:text-gray-800 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              Logs
            </button>
          )}
          {/* Delete run button - always visible */}
          <button
            onClick={handleDelete}
            disabled={deleting}
            className={`inline-flex items-center justify-center gap-1 text-[10px] px-2 py-1.5 rounded-md border border-gray-200 text-gray-500 hover:bg-red-50 hover:border-red-200 hover:text-red-600 transition-colors disabled:opacity-50 ${
              mediaOutputs.length === 0 || run.status === 'failed' ? 'flex-1' : 'w-full'
            }`}
            title="Delete run"
          >
            {deleting ? (
              <svg className="animate-spin h-2.5 w-2.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h18"></path>
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
              </svg>
            )}
            Delete Run
          </button>
        </div>
      </div>

      {/* Logs Modal */}
      {logsModalOpen && (
        <div 
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLogsModalOpen(false);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setLogsModalOpen(false);
            }
          }}
        >
          <div className="relative w-full max-w-6xl h-[90vh] bg-gray-900 rounded-2xl border border-gray-700 shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700 flex-shrink-0">
              <div>
                <div className="text-lg font-semibold text-white">Run Logs</div>
                <div className="text-sm text-gray-400">{workflow?.meta?.label || run.workflowId}</div>
              </div>
              <div className="flex gap-2">
                <button
                  className="px-4 py-2 text-sm rounded-lg border border-gray-600 text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
                  onClick={() => {
                    const logsText = generateLogsText(run, runGroup, outputs, usageRecords, workflow);
                    navigator.clipboard.writeText(logsText);
                  }}
                >
                  Copy to clipboard
                </button>
                <button
                  className="px-4 py-2 text-sm rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-white transition-colors"
                  onClick={() => setLogsModalOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
            
            {/* Modal Body - 50/50 Split */}
            <div className="flex-1 overflow-y-auto p-6">
              <div className="text-xs text-gray-300 font-mono">
                <RunLogs 
                  run={run} 
                  runGroup={runGroup} 
                  outputs={outputs} 
                  usageRecords={usageRecords}
                  workflow={workflow}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {previewImageUrl && (
        <div 
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-8"
          onClick={() => setPreviewImageUrl(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setPreviewImageUrl(null);
          }}
        >
          <div className="relative max-w-2xl max-h-[80vh] rounded-xl overflow-hidden shadow-2xl bg-gray-900">
            <img 
              src={previewImageUrl} 
              alt="Input preview" 
              className="max-w-full max-h-[80vh] object-contain"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewImageUrl(null);
              }}
              className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              aria-label="Close preview"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function generateLogsText(
  run: Run,
  runGroup: Run[],
  outputs: GenerationOutput[],
  usageRecords: UsageRecord[],
  workflow: any
): string {
  const allRuns = runGroup && runGroup.length ? runGroup : [run];
  const totalCost = usageRecords.reduce((sum, u) => sum + (u.estimatedUsd || 0), 0);
  
  let text = '═══════════════════════════════════════════════════════\n';
  text += '                    RUN GROUP LOGS                     \n';
  text += '═══════════════════════════════════════════════════════\n\n';
  text += `Total Runs: ${allRuns.length}\n`;
  text += `Total Cost: $${totalCost.toFixed(4)}\n`;
  text += `Workflow: ${workflow?.meta?.label || run.workflowId}\n\n`;

  allRuns.forEach((r, idx) => {
    const runOutputs = outputs.filter(o => o.runId === r.runId);
    const runUsage = usageRecords.filter(u => u.runId === r.runId);
    const runCost = runUsage.reduce((sum, u) => sum + (u.estimatedUsd || 0), 0);

    text += `\n${'─'.repeat(55)}\n`;
    text += `RUN #${idx + 1} ${idx === 0 ? '(Primary)' : ''}\n`;
    text += `${'─'.repeat(55)}\n\n`;
    text += `Run ID: ${r.runId}\n`;
    if (r.parentRunId) text += `Parent Run ID: ${r.parentRunId}\n`;
    text += `Status: ${r.status.toUpperCase()}\n`;
    text += `Created: ${new Date(r.createdAt).toLocaleString()}\n`;
    if (r.completedAt) text += `Completed: ${new Date(r.completedAt).toLocaleString()}\n`;
    if (typeof r.currentNodeIndex === 'number' && r.totalNodes) {
      text += `Progress: ${r.currentNodeIndex + 1}/${r.totalNodes}\n`;
    }
    if (r.currentNodeId) text += `Current Node: ${r.currentNodeId}\n`;
    if (r.errorMessage) text += `ERROR: ${r.errorMessage}\n`;
    if (r.errorNodeId) text += `Failed at Node: ${r.errorNodeId}\n`;
    text += `Cost: $${runCost.toFixed(4)}\n`;

    if (r.input && Object.keys(r.input).length > 0) {
      text += `\n── Input Data ──\n`;
      Object.entries(r.input).forEach(([key, value]) => {
        text += `  ${key}: ${JSON.stringify(value)}\n`;
      });
    }

    if (runUsage.length > 0) {
      text += `\n── Provider Calls ──\n`;
      runUsage.forEach((u, uIdx) => {
        text += `  [${uIdx + 1}] ${u.provider} • ${u.model || 'N/A'} • ${u.endpoint}\n`;
        text += `      Node: ${u.nodeId}\n`;
        if (u.inputChars) text += `      Input chars: ${u.inputChars}\n`;
        if (u.inputTokens) text += `      Input tokens: ${u.inputTokens}\n`;
        if (u.outputTokens) text += `      Output tokens: ${u.outputTokens}\n`;
        if (u.outputDurationSeconds) text += `      Duration: ${u.outputDurationSeconds}s\n`;
        if (u.outputResolution) text += `      Resolution: ${u.outputResolution}\n`;
        if (u.estimatedUsd) text += `      Cost: $${u.estimatedUsd.toFixed(4)}\n`;
        text += `      Time: ${new Date(u.createdAt).toLocaleString()}\n`;
      });
    }

    if (runOutputs.length > 0) {
      text += `\n── Outputs ──\n`;
      runOutputs.forEach((o, oIdx) => {
        text += `  [${oIdx + 1}] ${o.kind.toUpperCase()} • Node: ${o.nodeId}\n`;
        text += `      URL: ${o.url}\n`;
        if (o.thumbnailUrl) text += `      Thumbnail: ${o.thumbnailUrl}\n`;
        if (o.meta && Object.keys(o.meta).length > 0) {
          text += `      Metadata: ${JSON.stringify(o.meta, null, 2).split('\n').join('\n      ')}\n`;
        }
      });
    }
  });

  text += `\n${'═'.repeat(55)}\n`;
  text += `Generated: ${new Date().toLocaleString()}\n`;
  text += `${'═'.repeat(55)}\n`;

  return text;
}

// Visual Workflow Diagram Component
function WorkflowDiagram({ 
  workflow, 
  run, 
  usageRecords, 
  outputs 
}: { 
  workflow: any; 
  run: Run; 
  usageRecords: UsageRecord[];
  outputs: GenerationOutput[];
}) {
  const nodes = workflow?.nodes || [];
  
  // Get node status based on run progress
  const getNodeStatus = (nodeId: string, nodeIndex: number) => {
    if (run.errorNodeId === nodeId) return 'failed';
    if (run.currentNodeId === nodeId && run.status === 'running') return 'running';
    if (typeof run.currentNodeIndex === 'number') {
      if (nodeIndex < run.currentNodeIndex) return 'completed';
      if (nodeIndex === run.currentNodeIndex && run.status === 'completed') return 'completed';
    }
    if (run.status === 'completed') return 'completed';
    return 'pending';
  };

  // Get usage records for a node
  const getNodeUsage = (nodeId: string) => usageRecords.filter(u => u.nodeId === nodeId);
  
  // Get outputs for a node
  const getNodeOutputs = (nodeId: string) => outputs.filter(o => o.nodeId === nodeId);

  // Node type icons
  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'prompt-builder': return '📝';
      case 'gemini-image-analyzer': return '🔍';
      case 'image-to-video': return '🎬';
      case 'image-gen': return '🖼️';
      case 'image-edit': return '✏️';
      case 'image-pair-to-video': return '🎞️';
      default: return '⚙️';
    }
  };

  // Status colors
  const getStatusStyles = (status: string) => {
    switch (status) {
      case 'completed': return 'border-emerald-500 bg-emerald-500/10';
      case 'running': return 'border-blue-500 bg-blue-500/10 animate-pulse';
      case 'failed': return 'border-red-500 bg-red-500/10';
      default: return 'border-gray-600 bg-gray-800/50';
    }
  };

  const getStatusDot = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-emerald-500';
      case 'running': return 'bg-blue-500 animate-ping';
      case 'failed': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="flex flex-col">
      {/* Diagram Header */}
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-700">
        <div className="text-lg font-semibold text-white">Workflow Pipeline</div>
        <div className="flex gap-3 ml-auto text-xs">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Complete</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Running</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500"></span> Failed</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-500"></span> Pending</span>
        </div>
      </div>

      {/* Input Box */}
      <div className="flex items-center mb-3">
        <div className="flex-1 rounded-xl border-2 border-violet-500 bg-violet-500/10 p-3">
          <div className="flex items-center gap-2 text-violet-300 font-medium text-sm mb-2">
            <span className="text-lg">📥</span> Workflow Input
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {run.input && Object.entries(run.input).slice(0, 4).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2 bg-gray-800/50 rounded-lg p-2">
                {typeof value === 'string' && value.startsWith('http') ? (
                  <img src={value} alt={key} className="w-8 h-8 rounded object-cover" />
                ) : null}
                <div className="truncate">
                  <div className="text-gray-400 text-[10px]">{key}</div>
                  <div className="text-gray-200 truncate max-w-[100px]">
                    {typeof value === 'string' && value.startsWith('http') 
                      ? 'Image' 
                      : String(value).substring(0, 20)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Connector Arrow */}
      <div className="flex justify-center -my-1">
        <div className="w-0.5 h-4 bg-gradient-to-b from-violet-500 to-gray-600"></div>
      </div>
      <div className="flex justify-center -mt-1 mb-2">
        <svg className="w-4 h-4 text-gray-500" viewBox="0 0 16 16" fill="currentColor">
          <path d="M8 12l-4-4h8l-4 4z" />
        </svg>
      </div>

      {/* Nodes */}
      <div className="space-y-3">
        {nodes.map((node: any, idx: number) => {
          const status = getNodeStatus(node.id, idx);
          const nodeUsage = getNodeUsage(node.id);
          const nodeOutputs = getNodeOutputs(node.id);
          const [expandedInputs, setExpandedInputs] = React.useState<Record<string, boolean>>({});
          const [expandedOutputs, setExpandedOutputs] = React.useState<Record<string, boolean>>({});
          
          // Resolve all inputs with their actual values and types
          const getResolvedInputs = () => {
            const resolved: Array<{key: string; type: 'image' | 'text' | 'prompt' | 'other'; value: any; source: string}> = [];
            if (node.inputs) {
              Object.entries(node.inputs).forEach(([key, expr]) => {
                let value: any = null;
                let source = String(expr);
                let type: 'image' | 'text' | 'prompt' | 'other' = 'other';

                if (typeof expr === 'string') {
                  if (expr.startsWith('$input.')) {
                    const inputKey = expr.slice('$input.'.length);
                    value = run.input?.[inputKey];
                    source = `input.${inputKey}`;
                  } else if (expr.includes('.')) {
                    const [nodeId, outKey] = expr.split('.');
                    // Check if it's from a text output
                    const textOutput = outputs.find(o => o.nodeId === nodeId && o.kind === 'text');
                    if (textOutput) {
                      value = textOutput.url;
                    } else {
                      const prevOutput = outputs.find(o => o.nodeId === nodeId);
                      if (prevOutput?.url) {
                        value = prevOutput.url;
                      }
                    }
                    source = `${nodeId}.${outKey}`;
                  }
                }

                // Determine type
                if (key.toLowerCase().includes('image') || key.toLowerCase().includes('url') || key.toLowerCase().includes('frame')) {
                  if (typeof value === 'string' && value.startsWith('http')) {
                    type = 'image';
                  }
                }
                if (key.toLowerCase().includes('prompt') || key.toLowerCase() === 'analysis') {
                  type = 'prompt';
                }
                if (['duration', 'aspectRatio', 'resolution', 'roomType', 'angleDirection'].includes(key)) {
                  type = 'text';
                }

                resolved.push({ key, type, value, source });
              });
            }
            return resolved;
          };

          // Get all outputs with types
          const getResolvedOutputs = () => {
            const resolved: Array<{key: string; type: 'image' | 'video' | 'text'; value: any}> = [];
            nodeOutputs.forEach((o, oIdx) => {
              resolved.push({
                key: o.kind === 'text' ? 'prompt' : o.kind,
                type: o.kind as 'image' | 'video' | 'text',
                value: o.url,
              });
            });
            // Add pending output indicator for prompt nodes
            if (['prompt-builder', 'gemini-image-analyzer'].includes(node.type) && !nodeOutputs.some(o => o.kind === 'text')) {
              resolved.push({ key: 'prompt', type: 'text', value: null });
            }
            return resolved;
          };

          const resolvedInputs = getResolvedInputs();
          const resolvedOutputs = getResolvedOutputs();
          
          // Get input icon based on type
          const getInputIcon = (type: string) => {
            switch (type) {
              case 'image': return '🖼️';
              case 'prompt': return '✨';
              case 'text': return '📝';
              default: return '📎';
            }
          };

          // Get output icon based on type
          const getOutputIcon = (type: string) => {
            switch (type) {
              case 'video': return '🎬';
              case 'image': return '🖼️';
              case 'text': return '✨';
              default: return '📤';
            }
          };
          
          return (
            <React.Fragment key={node.id}>
              {/* Node Card - Clean Design */}
              <div className={`relative rounded-xl border-2 transition-all ${getStatusStyles(status)}`}>
                <div className="relative z-10 p-4">
                  
                  {/* TOP ROW: Input Pills */}
                  {resolvedInputs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {resolvedInputs.map((input, iIdx) => (
                        <div key={iIdx} className="relative">
                          <button
                            onClick={() => setExpandedInputs(prev => ({ ...prev, [input.key]: !prev[input.key] }))}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium transition-all
                              ${input.type === 'image' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30' :
                                input.type === 'prompt' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30' :
                                'bg-gray-700/50 text-gray-300 border border-gray-600 hover:bg-gray-700'}`}
                          >
                            <span>{getInputIcon(input.type)}</span>
                            <span>{input.key}</span>
                            {input.value && (
                              <svg className={`w-3 h-3 transition-transform ${expandedInputs[input.key] ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            )}
                          </button>
                          
                          {/* Expanded Input Value */}
                          {expandedInputs[input.key] && input.value && (
                            <div className="absolute left-0 top-full mt-1 z-20 w-64 bg-gray-800 border border-gray-600 rounded-lg p-2 shadow-xl">
                              {input.type === 'image' && typeof input.value === 'string' && input.value.startsWith('http') ? (
                                <img src={input.value} alt={input.key} className="w-full h-32 object-cover rounded" />
                              ) : (
                                <p className="text-xs text-gray-200 break-words">
                                  {typeof input.value === 'string' ? input.value : JSON.stringify(input.value)}
                                </p>
                              )}
                              <p className="text-[10px] text-gray-500 mt-1">from: {input.source}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* CENTER: Node Info */}
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl bg-gray-800/80 backdrop-blur flex items-center justify-center shadow-lg">
                      <span className="text-2xl">{getNodeIcon(node.type)}</span>
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-white text-base">{node.id}</div>
                      <div className="text-sm text-gray-400">{node.type}</div>
                      {nodeUsage.length > 0 && (
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-yellow-400 font-mono">{nodeUsage[0].provider}</span>
                          <span className="text-xs text-gray-500">•</span>
                          <span className="text-xs text-gray-400">{nodeUsage[0].model}</span>
                          {nodeUsage[0].estimatedUsd && (
                            <span className="text-xs text-emerald-400 ml-auto">${nodeUsage[0].estimatedUsd.toFixed(4)}</span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="relative">
                      <div className={`w-4 h-4 rounded-full ${getStatusDot(status)} shadow-lg`}></div>
                      {status === 'running' && (
                        <div className="absolute inset-0 w-4 h-4 rounded-full bg-blue-500 animate-ping"></div>
                      )}
                    </div>
                  </div>

                  {/* BOTTOM ROW: Output Pills */}
                  {resolvedOutputs.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 justify-end">
                      {resolvedOutputs.map((output, oIdx) => (
                        <div key={oIdx} className="relative">
                          <button
                            onClick={() => output.value && setExpandedOutputs(prev => ({ ...prev, [`${output.key}-${oIdx}`]: !prev[`${output.key}-${oIdx}`] }))}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium transition-all
                              ${output.type === 'video' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 hover:bg-purple-500/30' :
                                output.type === 'image' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30' :
                                output.type === 'text' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30' :
                                'bg-gray-700/50 text-gray-300 border border-gray-600'}`}
                          >
                            <span>{getOutputIcon(output.type)}</span>
                            <span>{output.key}</span>
                            {output.value ? (
                              <svg className={`w-3 h-3 transition-transform ${expandedOutputs[`${output.key}-${oIdx}`] ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            ) : (
                              <span className="text-gray-500">→</span>
                            )}
                          </button>
                          
                          {/* Expanded Output Value */}
                          {expandedOutputs[`${output.key}-${oIdx}`] && output.value && (
                            <div className="absolute right-0 top-full mt-1 z-20 w-72 bg-gray-800 border border-gray-600 rounded-lg p-2 shadow-xl">
                              {output.type === 'video' ? (
                                <video src={output.value} className="w-full h-40 object-cover rounded" autoPlay loop muted playsInline />
                              ) : output.type === 'image' ? (
                                <img src={output.value} alt="output" className="w-full h-32 object-cover rounded" />
                              ) : (
                                <p className="text-xs text-gray-200 italic leading-relaxed max-h-32 overflow-y-auto">
                                  "{output.value}"
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Connector between nodes */}
              {idx < nodes.length - 1 && (
                <div className="flex justify-center -my-1">
                  <div className={`w-0.5 h-6 ${
                    getNodeStatus(node.id, idx) === 'completed' 
                      ? 'bg-gradient-to-b from-emerald-500 to-gray-600' 
                      : 'bg-gray-700'
                  }`}></div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Final Output */}
      {run.status === 'completed' && outputs.length > 0 && (
        <>
          <div className="flex justify-center -my-1 mt-2">
            <div className="w-0.5 h-4 bg-gradient-to-b from-gray-600 to-emerald-500"></div>
          </div>
          <div className="flex justify-center -mt-1 mb-2">
            <svg className="w-4 h-4 text-emerald-500" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 12l-4-4h8l-4 4z" />
            </svg>
          </div>
          <div className="rounded-xl border-2 border-emerald-500 bg-emerald-500/10 p-3 mt-2">
            <div className="flex items-center gap-2 text-emerald-300 font-medium text-sm">
              <span className="text-lg">✅</span> Workflow Complete
            </div>
            <div className="mt-2 flex gap-2">
              {outputs.slice(-2).map((o, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-gray-800/50 rounded-lg p-2">
                  {o.kind === 'video' ? (
                    <video src={o.url} className="w-16 h-10 rounded object-cover" muted autoPlay loop playsInline />
                  ) : (
                    <img src={o.url} alt="output" className="w-10 h-10 rounded object-cover" />
                  )}
                  <span className="text-xs text-gray-300">{o.kind}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function RunLogs({ 
  run, 
  runGroup, 
  outputs, 
  usageRecords,
  workflow 
}: { 
  run: Run; 
  runGroup: Run[]; 
  outputs: GenerationOutput[];
  usageRecords: UsageRecord[];
  workflow: any;
}) {
  const allRuns = runGroup && runGroup.length ? runGroup : [run];
  const totalCost = usageRecords.reduce((sum, u) => sum + (u.estimatedUsd || 0), 0);

  return (
    <div className="flex gap-6">
      {/* Left Panel: JSON Logs - Narrow column */}
      <div className="w-80 flex-shrink-0 pr-4 border-r border-gray-700 overflow-y-auto">
        <div className="space-y-3">
          {/* Header */}
          <div className="border-b border-gray-700 pb-2">
            <div className="text-green-400 font-bold text-sm">Execution Logs</div>
            <div className="text-gray-400 mt-1">
              {allRuns.length} run{allRuns.length !== 1 ? 's' : ''} in group • 
              Total cost: ${totalCost.toFixed(4)}
            </div>
          </div>

          {/* Individual Runs */}
          {allRuns.map((r, idx) => {
            const runOutputs = outputs.filter(o => o.runId === r.runId);
            const runUsage = usageRecords.filter(u => u.runId === r.runId);
            const runCost = runUsage.reduce((sum, u) => sum + (u.estimatedUsd || 0), 0);

            return (
              <div key={r.runId} className="border-l-2 border-blue-600 pl-3 space-y-2">
                {/* Run header */}
                <div className="space-y-0.5">
                  <div className="text-yellow-400 font-semibold">
                    Run #{idx + 1} {idx === 0 && '(Primary)'}
                  </div>
                  <div className="text-green-400">ID: {r.runId}</div>
                  {r.parentRunId && <div className="text-gray-400">Parent: {r.parentRunId}</div>}
                  <div>Status: <span className={
                    r.status === 'completed' ? 'text-green-400' : 
                    r.status === 'failed' ? 'text-red-400' : 
                    r.status === 'running' ? 'text-blue-400' : 'text-gray-400'
                  }>{r.status}</span></div>
                  <div>Workflow: {workflow?.meta?.label || r.workflowId}</div>
                  <div>Created: {new Date(r.createdAt).toLocaleString()}</div>
                  {r.completedAt && <div>Completed: {new Date(r.completedAt).toLocaleString()}</div>}
                  {typeof r.currentNodeIndex === 'number' && r.totalNodes && (
                    <div>Progress: {r.currentNodeIndex + 1}/{r.totalNodes}</div>
                  )}
                  {r.currentNodeId && <div>Current Node: {r.currentNodeId}</div>}
                  {r.errorMessage && (
                    <div className="text-red-400 mt-1">Error: {r.errorMessage}</div>
                  )}
                  {r.errorNodeId && (
                    <div className="text-red-400">Failed at: {r.errorNodeId}</div>
                  )}
                  <div className="text-purple-400">Cost: ${runCost.toFixed(4)}</div>
                </div>

                {/* Input data */}
                {r.input && Object.keys(r.input).length > 0 && (
                  <div className="space-y-1">
                    <div className="text-cyan-400 font-semibold">Input Data:</div>
                    {Object.entries(r.input).map(([key, value]) => {
                      // Check if it's an image URL
                      if (typeof value === 'string' && (
                        key.toLowerCase().includes('image') || 
                        key.toLowerCase().includes('frame') ||
                        value.startsWith('http')
                      )) {
                        return (
                          <div key={key} className="space-y-0.5">
                            <div className="text-gray-400">{key}:</div>
                            <div className="pl-2 text-blue-300 break-all">{String(value).substring(0, 100)}...</div>
                            {value && typeof value === 'string' && value.startsWith('http') && (
                              <div className="pl-2 mt-1">
                                <img 
                                  src={value} 
                                  alt={key} 
                                  className="w-16 h-16 object-cover rounded border border-gray-600"
                                />
                              </div>
                            )}
                          </div>
                        );
                      }
                      return (
                        <div key={key} className="text-gray-300">
                          <span className="text-gray-400">{key}:</span> {JSON.stringify(value)}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Usage/Provider Calls */}
                {runUsage.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-cyan-400 font-semibold">Provider Calls:</div>
                    {runUsage.map((u, uIdx) => (
                      <div key={u._id || uIdx} className="pl-2 space-y-0.5 border-l border-gray-700">
                        <div className="text-yellow-300">
                          {u.provider} • {u.model || 'N/A'} • {u.endpoint}
                        </div>
                        <div className="text-gray-400">Node: {u.nodeId}</div>
                        {u.inputChars && <div>Input chars: {u.inputChars}</div>}
                        {u.inputTokens && <div>Input tokens: {u.inputTokens}</div>}
                        {u.outputTokens && <div>Output tokens: {u.outputTokens}</div>}
                        {u.outputDurationSeconds && <div>Duration: {u.outputDurationSeconds}s</div>}
                        {u.outputResolution && <div>Resolution: {u.outputResolution}</div>}
                        {u.estimatedUsd && (
                          <div className="text-purple-400">Cost: ${u.estimatedUsd.toFixed(4)}</div>
                        )}
                        <div className="text-gray-500">{new Date(u.createdAt).toLocaleString()}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Outputs */}
                {runOutputs.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-cyan-400 font-semibold">Outputs:</div>
                    {runOutputs.map((o, oIdx) => (
                      <div key={o._id || oIdx} className="pl-2 space-y-0.5">
                        <div className="text-yellow-300">
                          {o.kind} • {o.nodeId}
                        </div>
                        <div className="text-blue-300 break-all">{o.url.substring(0, 80)}...</div>
                        {o.thumbnailUrl && (
                          <div>Thumbnail: {o.thumbnailUrl.substring(0, 60)}...</div>
                        )}
                        {o.meta && Object.keys(o.meta).length > 0 && (
                          <div className="text-gray-400">
                            Meta: {JSON.stringify(o.meta, null, 2)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Panel: Visual Workflow Diagram */}
      <div className="flex-1 pl-2">
        <WorkflowDiagram 
          workflow={workflow} 
          run={run} 
          usageRecords={usageRecords} 
          outputs={outputs} 
        />
      </div>
    </div>
  );
}

function OutputThumbnail({ 
  output, 
  isFullWidth = false,
  isPortrait = false,
  onRecreate,
  onShowLogs,
  onDelete,
  onUseAsInput,
  deleting = false,
  workflowLabel,
}: { 
  output: GenerationOutput;
  isFullWidth?: boolean;
  isPortrait?: boolean;
  onRecreate?: () => void;
  onShowLogs?: () => void;
  onDelete?: () => void;
  onUseAsInput?: (url: string, kind: 'video' | 'image') => void;
  deleting?: boolean;
  workflowLabel?: string;
}) {
  const [isHovered, setIsHovered] = React.useState(false);
  const [isLiked, setIsLiked] = React.useState(!!output.likedAt);
  const [detailModalOpen, setDetailModalOpen] = React.useState(false);

  const toggleHeart = (e: React.MouseEvent) => {
    e.stopPropagation();
    const method = isLiked ? 'outputs.unheart' : 'outputs.heart';
    Meteor.call(method, output._id);
    setIsLiked(!isLiked);
  };

  // For Luma videos, check if we should show progress video or final video
  const isLumaVideo = output.kind === 'video' && output.meta?.provider === 'luma';
  const progressVideoUrl = output.meta?.progressVideoUrl;
  const finalVideoUrl = output.meta?.videoUrl; // This is assets.video from Luma
  const isCompleted = !!finalVideoUrl; // Complete when assets.video is not null
  
  // Use progress video while generating, switch to final video when ready
  const videoUrl = isLumaVideo && progressVideoUrl && !isCompleted 
    ? progressVideoUrl 
    : (finalVideoUrl || output.url); // Prefer final video, fallback to output.url

  // Get aspect ratio from output metadata, default to 16:9
  const aspectRatio = output.meta?.aspectRatio || '16:9';
  // Convert "16:9" format to "16/9" for CSS
  const cssAspectRatio = aspectRatio.replace(':', '/');

  // Determine container classes based on layout context
  const getContainerClasses = () => {
    if (isPortrait) {
      // Portrait: fixed height, auto width
      return 'h-[400px] w-auto flex-shrink-0';
    }
    // Landscape videos: always 50% width so 2 fit perfectly with no layout shift
    // The grid-cols-2 parent handles the 50/50 split
    return 'w-full max-h-[400px]';
  };

  return (
    <div className={getContainerClasses()} style={{ aspectRatio: cssAspectRatio }}>
      <div
        className="flex relative group isolate h-full"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div 
          className="transition-opacity duration-200 focus-ring !opacity-100 w-full h-full rounded-lg overflow-hidden bg-gray-100 relative cursor-pointer"
          onClick={() => setDetailModalOpen(true)}
        >
          <div className="relative w-auto h-full">
            {output.thumbnailUrl && (
              <img
                src={output.thumbnailUrl}
                alt="Preview"
                className="absolute inset-0 w-full h-full object-cover select-none blur-xl"
              />
            )}
            {output.kind === 'video' ? (
              <video
                key={videoUrl}
                src={videoUrl}
                className="relative select-none object-contain w-auto h-full max-w-full"
                autoPlay
                loop
                playsInline
                muted
              />
            ) : (
              <img
                src={output.url}
                alt="Preview"
                className="relative select-none object-contain w-auto h-full max-w-full"
              />
            )}
            {/* Show generating indicator for Luma progress videos */}
            {isLumaVideo && progressVideoUrl && !isCompleted && (
              <div className="absolute top-2 left-2 px-2 py-1 bg-blue-500/90 text-white text-xs rounded-md font-medium">
                Generating...
              </div>
            )}
          </div>
        </div>
        
        {/* Top-right actions (heart, download, delete) */}
        <div
          className={`pointer-events-none absolute inset-x-1.5 top-1.5 flex justify-between gap-1.5 transition-opacity duration-200 z-20 ${
            isHovered || isLiked ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="flex gap-1.5">
            <button
              onClick={toggleHeart}
              aria-label={isLiked ? "Remove from favorites" : "Add to favorites"}
              className={`relative inline-flex items-center justify-center whitespace-nowrap font-medium transition-colors duration-75 focus-ring rounded-md text-xs p-0 h-6 w-6 shadow-sm pointer-events-auto backdrop-blur-md ${
                isLiked 
                  ? 'bg-pink-500 text-white hover:bg-pink-600' 
                  : 'bg-white/90 hover:bg-pink-50 hover:text-pink-500'
              }`}
            >
              <svg 
                xmlns="http://www.w3.org/2000/svg" 
                width="14" 
                height="14" 
                viewBox="0 0 24 24" 
                fill={isLiked ? "currentColor" : "none"}
                stroke="currentColor" 
                strokeWidth="2" 
                strokeLinecap="round" 
                strokeLinejoin="round"
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
            </button>
            {onUseAsInput && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  // Use the best available URL for this output
                  const urlToUse = output.kind === 'video' 
                    ? (output.meta?.videoUrl || output.url) 
                    : output.url;
                  onUseAsInput(urlToUse, output.kind as 'video' | 'image');
                }}
                aria-label="Use as input for new run"
                title="Use as input for new run"
                className="relative inline-flex items-center justify-center whitespace-nowrap font-medium transition-colors duration-75 focus-ring rounded-md text-xs p-0 h-6 w-6 shadow-sm pointer-events-auto backdrop-blur-md bg-white/90 hover:bg-indigo-50 hover:text-indigo-600"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3 h-3"
                >
                  <path d="M12 5v14"></path>
                  <path d="M5 12h14"></path>
                </svg>
              </button>
            )}
          </div>
          {onDelete && (
            <button
              onClick={onDelete}
              disabled={deleting}
              aria-label="Delete"
              className="relative inline-flex items-center justify-center whitespace-nowrap font-medium transition-colors duration-75 focus-ring rounded-md text-xs p-0 h-6 w-6 shadow-sm pointer-events-auto backdrop-blur-md bg-white/90 hover:bg-red-50 hover:text-red-600"
            >
              {deleting ? (
                <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3 h-3">
                  <path d="M3 6h18"></path>
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                </svg>
              )}
            </button>
          )}
        </div>

        {/* Bottom action bar */}
        {(onRecreate || onShowLogs) && (
          <div
            className={`absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 p-2 bg-gradient-to-t from-black/70 to-transparent transition-opacity duration-200 z-20 rounded-b-lg ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {onRecreate && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRecreate();
                }}
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-white/90 hover:bg-white text-gray-800 font-medium shadow-sm backdrop-blur-sm transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
                  <path d="M16 16h5v5"/>
                </svg>
                Recreate
              </button>
            )}
            {onShowLogs && (
              <button
                onClick={onShowLogs}
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-white/20 hover:bg-white/30 text-white font-medium backdrop-blur-sm transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                  <polyline points="10 9 9 9 8 9"/>
                </svg>
                Logs
              </button>
            )}
          </div>
        )}
      </div>

      {/* Full-screen Detail Modal */}
      {detailModalOpen && (
        <div 
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailModalOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setDetailModalOpen(false);
          }}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-6xl h-[90vh] bg-gray-900 rounded-2xl border border-gray-700 shadow-2xl flex overflow-hidden">
            {/* Close button */}
            <button
              onClick={() => setDetailModalOpen(false)}
              className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              aria-label="Close"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>

            {/* Main content - Large preview */}
            <div className="flex-1 flex items-center justify-center p-8 bg-black/30">
              {output.kind === 'video' ? (
                <video
                  key={`modal-${videoUrl}`}
                  src={videoUrl}
                  className="max-w-full max-h-full rounded-lg shadow-2xl"
                  autoPlay
                  loop
                  playsInline
                  controls
                />
              ) : (
                <img
                  src={output.url}
                  alt="Generated output"
                  className="max-w-full max-h-full rounded-lg shadow-2xl object-contain"
                />
              )}
            </div>

            {/* Sidebar - Details */}
            <div className="w-80 flex-shrink-0 bg-gray-900 border-l border-gray-700 flex flex-col">
              {/* Header */}
              <div className="p-6 border-b border-gray-700">
                <h2 className="text-lg font-semibold text-white mb-1">
                  {workflowLabel || 'Generated Output'}
                </h2>
                <p className="text-sm text-gray-400">
                  {output.kind === 'video' ? 'Video' : 'Image'} • {aspectRatio}
                </p>
              </div>

              {/* Details */}
              <div className="flex-1 p-6 overflow-y-auto space-y-6">
                {/* Metadata */}
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Details</h3>
                  
                  {output.meta?.provider && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Provider</span>
                      <span className="text-white capitalize">{output.meta.provider}</span>
                    </div>
                  )}
                  
                  {output.meta?.model && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Model</span>
                      <span className="text-white font-mono text-xs">{output.meta.model}</span>
                    </div>
                  )}
                  
                  {output.meta?.resolution && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Resolution</span>
                      <span className="text-white">{output.meta.resolution}</span>
                    </div>
                  )}
                  
                  {output.meta?.duration && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Duration</span>
                      <span className="text-white">{output.meta.duration}s</span>
                    </div>
                  )}

                  {output.createdAt && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Created</span>
                      <span className="text-white">
                        {new Date(output.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  )}
                </div>

                {/* Prompt if available */}
                {output.meta?.prompt && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Prompt</h3>
                    <p className="text-sm text-gray-300 bg-gray-800/50 rounded-lg p-3 leading-relaxed">
                      {output.meta.prompt}
                    </p>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="p-6 border-t border-gray-700 space-y-3">
                {/* Primary actions */}
                <div className="grid grid-cols-2 gap-3">
                  {onRecreate && (
                    <button
                      onClick={() => {
                        setDetailModalOpen(false);
                        onRecreate();
                      }}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                        <path d="M3 3v5h5"/>
                        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
                        <path d="M16 16h5v5"/>
                      </svg>
                      Recreate
                    </button>
                  )}
                  
                  <a
                    href={output.kind === 'video' ? videoUrl : output.url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" x2="12" y1="15" y2="3"/>
                    </svg>
                    Download
                  </a>
                </div>

                {/* Secondary actions */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleHeart(e);
                    }}
                    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isLiked 
                        ? 'bg-pink-600 hover:bg-pink-700 text-white' 
                        : 'bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white'
                    }`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill={isLiked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                    </svg>
                    {isLiked ? 'Favorited' : 'Favorite'}
                  </button>

                  {output.kind === 'video' && (
                    <button
                      onClick={() => {
                        // TODO: Implement trim video feature
                        alert('Trim Video feature coming soon!');
                      }}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white text-sm font-medium transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="6" cy="6" r="3"/>
                        <circle cx="6" cy="18" r="3"/>
                        <line x1="20" y1="4" x2="8.12" y2="15.88"/>
                        <line x1="14.47" y1="14.48" x2="20" y2="20"/>
                        <line x1="8.12" y1="8.12" x2="12" y2="12"/>
                      </svg>
                      Trim Video
                    </button>
                  )}
                </div>

                {/* Use as Input button */}
                {onUseAsInput && (
                  <button
                    onClick={() => {
                      setDetailModalOpen(false);
                      const urlToUse = output.kind === 'video' 
                        ? (output.meta?.videoUrl || output.url) 
                        : output.url;
                      onUseAsInput(urlToUse, output.kind as 'video' | 'image');
                    }}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 5v14"/>
                      <path d="M5 12h14"/>
                    </svg>
                    Use as Input for New Run
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type ComposerProps = {
  ui: any;
  workflow: any;
  workflows: any[];
  workflowId: string;
  onWorkflowChange: (id: string) => void;
  formValues: Record<string, string>;
  onChangeField: (n: string, v: string) => void;
  primaryImages: string[];
  imagePreview: string | null;
  openCropper: () => void;
  openPhotoSelector: (frameIndex: number) => void;
  run: () => void;
  running: boolean;
  activeRun?: Run;
  aspectOptions: RatioLabel[];
  onRemoveImage?: (idx: number) => void;
};

function GenerationComposer({
  ui,
  workflow,
  workflows,
  workflowId,
  onWorkflowChange,
  formValues,
  onChangeField,
  primaryImages,
  imagePreview,
  openCropper,
  openPhotoSelector,
  run,
  running,
  activeRun,
  aspectOptions,
  onRemoveImage,
}: ComposerProps) {
  // Check if we're in "default" (no workflow selected) or "active" state
  const isDefaultState = !workflowId || !workflow;

  const fields = ui?.fields || [];
  const promptField = fields.find((f: any) => f.name === 'prompt');
  const aspectField = fields.find((f: any) => f.name === 'aspectRatio');
  const resolutionField = fields.find((f: any) => f.name === 'resolution');
  const durationField = fields.find((f: any) => f.name === 'duration');

  const promptValue =
    (promptField && (formValues[promptField.name] ?? '')) || '';

  const aspectValue =
    (formValues['aspectRatio'] as RatioLabel) ||
    (aspectField?.default as RatioLabel) ||
    aspectOptions?.[0] ||
    '16:9';

  const aspectChoices = Array.from(
    new Set<RatioLabel>(
      (
        (aspectField?.options as RatioLabel[]) ||
        aspectOptions ||
        []
      ).filter(Boolean) as RatioLabel[]
    )
  );

  const resolutionChoices = (resolutionField?.options as string[]) || [];
  const resolutionValue =
    (resolutionField && (formValues[resolutionField.name] ?? resolutionField.default ?? '')) || '';

  const durationChoices =
    (durationField?.options as (string | number)[]) || [2, 3, 4, 5, 6, 8, 10];
  const durationValue =
    (durationField && (formValues[durationField.name] ?? durationField.default ?? '')) || '';

  const otherFields = fields.filter(
    (f: any) => !['prompt', 'aspectRatio', 'duration', 'resolution', 'roomType', 'propertyType', 'styleHint'].includes(f.name)
  );

  const previews = primaryImages.length ? primaryImages : [null, null];
  const workflowLabel = workflow?.meta?.label || workflow?.id || '';
  
  // Get number of frame inputs from workflow config
  const frameInputs = (ui as any)?.primaryMediaInputs?.length || 1;

  const removeFrameImage = (idx: number) => {
    setPrimaryImages(prev => {
      const next = [...prev];
      next[idx] = '';
      // Trim trailing empties so we don't keep ghost slots
      while (next.length && !next[next.length - 1]) {
        next.pop();
      }
      const first = next.find(Boolean) || null;
      setImagePreview(first);
      return next;
    });
  };

  // DEFAULT STATE: Clean slate, no workflow selected
  // But we might have images if user clicked "plus" button
  if (isDefaultState) {
    const hasImages = primaryImages.length > 0 && primaryImages.filter(Boolean).length > 0;
    
    return (
      <div className="space-y-1.5">
        <div className="mx-auto overflow-visible rounded-2xl border border-gray-200 bg-white max-w-[544px]">
          <div className="flex flex-col gap-3 p-4">
            
            {/* Show images if any were added via plus button */}
            {hasImages && (
              <div className="flex items-start gap-2">
                {primaryImages.filter(Boolean).map((imgUrl, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-200 group">
                    <img 
                      src={imgUrl} 
                      alt="Selected" 
                      className="w-full h-full object-cover"
                    />
                    {onRemoveImage && (
                      <button
                        onClick={() => onRemoveImage(idx)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M18 6L6 18M6 6l12 12"/>
                        </svg>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Placeholder prompt area */}
            <div className="w-full">
              <textarea
                disabled
                placeholder={hasImages 
                  ? "Now select a model below to continue..." 
                  : "Select a model to continue..."}
                rows={2}
                className="w-full resize-none bg-gray-50 px-3 py-2 text-sm font-medium text-slate-400 outline-none rounded-lg border border-gray-100 cursor-not-allowed"
              />
            </div>

            {/* Footer with Browse Workflows as primary CTA */}
            <div className="flex w-full items-center justify-between gap-2 pt-0.5">
              <WorkflowBrowseButton
                workflows={workflows}
                workflowId={workflowId}
                onWorkflowChange={onWorkflowChange}
              />

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Generate"
                  disabled
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-300 text-white shadow-sm cursor-not-allowed"
                >
                  <Icon.ArrowUp className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE STATE: Workflow selected, show full UI
  return (
    <div className="space-y-1.5">
      <div className="mx-auto overflow-visible rounded-2xl border border-gray-200 bg-white max-w-[544px]">
        <div className="flex flex-col gap-2 p-3">
          {/* Image frame inputs */}
          <div className="flex items-start gap-2">
            {Array.from({ length: frameInputs }, (_, idx) => (
              <ImageRefsCard 
                key={idx}
                aspect={aspectValue} 
                onClick={() => {
                  // If frame has no image, open photo selector; otherwise open cropper
                  if (!primaryImages[idx]) {
                    openPhotoSelector(idx);
                  } else {
                    openCropper();
                  }
                }}
                label={frameInputs > 1 ? `Frame ${idx + 1}` : 'Frame cropper'}
                hasImage={!!primaryImages[idx]}
                imageUrl={primaryImages[idx] || undefined}
                onDelete={() => removeFrameImage(idx)}
              />
            ))}
          </div>

          {/* Prompt textarea - only if workflow has a prompt field */}
          {promptField && (
            <PromptTextarea
              value={promptValue}
              onChange={v => onChangeField(promptField.name, v)}
              placeholder={promptField.placeholder || "Describe your generation..."}
            />
          )}

          {/* Other custom fields */}
          {otherFields.length > 0 && (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {otherFields.map((f: any) => (
                <FieldControl
                  key={f.name}
                  field={f}
                  value={formValues[f.name] ?? f.default ?? ''}
                  onChange={v => onChangeField(f.name, v)}
                />
              ))}
            </div>
          )}

          <ComposerFooter
            aspect={aspectValue}
            aspectOptions={aspectChoices}
            onAspectChange={val => onChangeField('aspectRatio', val)}
            duration={String(durationValue)}
            durationOptions={durationChoices}
            onDurationChange={durationField ? (val => onChangeField(durationField.name, val)) : undefined}
            resolution={String(resolutionValue)}
            resolutionOptions={resolutionChoices}
            onResolutionChange={resolutionField ? (val => onChangeField(resolutionField.name, val)) : undefined}
            workflows={workflows}
            workflowId={workflowId}
            onWorkflowChange={onWorkflowChange}
            workflowLabel={workflowLabel}
            onRun={run}
            running={running}
            isActive={true}
          />
        </div>
      </div>
    </div>
  );
}

function FieldControl({
  field,
  value,
  onChange,
}: {
  field: any;
  value: string | number;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-0.5 text-xs">
      <label className="block text-slate-700">{field.label}</label>
      {field.type === 'select' ? (
        <select
          className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-slate-700"
          value={value}
          onChange={e => onChange(e.target.value)}
        >
          {(field.options || []).map((opt: string) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea
          className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-slate-700"
          rows={2}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      ) : (
        <input
          className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-slate-700"
          type={field.type === 'number' ? 'number' : 'text'}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

function ImageRefsCard({ 
  aspect = '16:9', 
  onClick, 
  label = 'Frame cropper',
  hasImage = false,
  imageUrl,
  onDelete,
}: { 
  aspect?: string; 
  onClick: () => void;
  label?: string;
  hasImage?: boolean;
  imageUrl?: string;
  onDelete?: () => void;
}) {
  const [width, height] = String(aspect || '16:9')
    .split(':')
    .map(Number);
  const ratio = height ? width / height : 1;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      style={{ aspectRatio: `${width}/${height}`, height: 59, width: 59 * ratio }}
      className={`group relative flex flex-none items-center justify-center gap-1.5 overflow-hidden rounded-xl border px-2 text-xs font-medium transition-colors cursor-pointer ${
        hasImage 
          ? 'border-solid border-green-300 bg-green-50 text-green-700 hover:border-green-400 hover:bg-green-100' 
          : 'border-dashed border-gray-200 bg-gray-50 text-slate-500 hover:border-gray-300 hover:bg-gray-100'
      }`}
    >
      {imageUrl ? (
        <>
          <img
            src={imageUrl}
            alt={label}
            className="absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
          <div className="absolute inset-0 bg-black/20 opacity-0 transition-opacity group-hover:opacity-100" />
          {onDelete && (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                e.preventDefault();
                onDelete();
              }}
              className="absolute z-20 top-1 right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-gray-700 shadow hover:bg-white opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
              aria-label="Remove image"
            >
              ×
            </button>
          )}
        </>
      ) : null}
      {!imageUrl && (
        <>
          <Icon.Layers className="h-4 w-4 text-gray-400 group-hover:text-gray-600" />
          <span className="whitespace-nowrap text-slate-600">{label}</span>
        </>
      )}
    </div>
  );
}

function PromptTextarea({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="w-full">
      <textarea
        id="image-video-prompt-box"
        placeholder={placeholder}
        maxLength={2000}
        rows={2}
        className="w-full resize-none bg-transparent px-1 text-xs font-medium text-slate-700 outline-none placeholder:text-slate-400"
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  );
}

function BlurPlaceholder({ 
  loading, 
  imageUrl,
  aspectRatio = '16:9',
  isPortrait = false
}: { 
  loading: boolean; 
  imageUrl?: string | null;
  aspectRatio?: string;
  isPortrait?: boolean;
}) {
  const dataUrl = useBlurHashDataUrl(imageUrl);
  // Convert "16:9" format to "16/9" for CSS
  const cssAspectRatio = aspectRatio.replace(':', '/');
  
  // Match OutputThumbnail sizing logic
  const getContainerClasses = () => {
    if (isPortrait) {
      return 'h-[400px] w-auto flex-shrink-0';
    }
    return 'w-full max-h-[500px]';
  };

  return (
    <div
      className={`${getContainerClasses()} rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center text-xs text-gray-400 overflow-hidden`}
      style={{ aspectRatio: cssAspectRatio }}
    >
      {dataUrl ? (
        <img src={dataUrl} alt="placeholder" className="w-full h-full object-cover" />
      ) : (
        <span>{loading ? 'Loading...' : 'No outputs'}</span>
      )}
    </div>
  );
}

type AspectOption = RatioLabel | `${number}:${number}`;

function ComposerFooter({
  aspect,
  aspectOptions,
  onAspectChange,
  duration,
  durationOptions,
  onDurationChange,
  resolution,
  resolutionOptions,
  onResolutionChange,
  workflows,
  workflowId,
  onWorkflowChange,
  workflowLabel,
  onRun,
  running,
  isActive = false,
}: {
  aspect: AspectOption;
  aspectOptions: AspectOption[];
  onAspectChange: (value: AspectOption) => void;
  duration: string;
  durationOptions: (string | number)[];
  onDurationChange?: (value: string) => void;
  resolution: string;
  resolutionOptions: string[];
  onResolutionChange?: (value: string) => void;
  workflows: any[];
  workflowId: string;
  onWorkflowChange: (id: string) => void;
  workflowLabel: string;
  onRun: () => void;
  running: boolean;
  isActive?: boolean;
}) {
  return (
    <div className="flex w-full items-center justify-between gap-2 pt-0.5">
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
        <WorkflowInfoButton
          workflows={workflows}
          workflowId={workflowId}
          onWorkflowChange={onWorkflowChange}
          title={workflowLabel}
        />
        {/* Only show model-specific options when active */}
        {isActive && (
          <>
            {aspectOptions.length > 0 && (
              <AspectRatioSelect value={aspect} onChange={onAspectChange} options={aspectOptions} />
            )}
            {onDurationChange && durationOptions.length > 0 && (
              <DurationSelect
                value={duration}
                onChange={onDurationChange}
                options={durationOptions.map(d => `${d}`)}
              />
            )}
            {onResolutionChange && resolutionOptions?.length > 0 && (
              <ResolutionSelect
                value={resolution}
                options={resolutionOptions}
                onChange={onResolutionChange}
              />
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Generate"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white shadow-sm transition-colors hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={onRun}
          disabled={running || !isActive}
        >
          <Icon.ArrowUp className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

function ResolutionSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <select
        className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-gray-300"
        value={value}
        onChange={e => onChange(e.target.value)}
      >
        {options.map(opt => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

function ComposerNotice() {
  return (
    <div className="flex items-center justify-center bg-slate-950 px-3 py-2 text-center text-[11px] font-medium text-slate-400 md:bg-transparent">
      <p>
        Generations won&apos;t be shared to Explore for other users to download.{' '}
        <button
          type="button"
          className="inline-flex items-center rounded-[10px] px-1 text-[11px] font-semibold text-slate-50 underline-offset-2 hover:underline"
        >
          Enable
        </button>
      </p>
    </div>
  );
}

function ProgressBox({ activeRun }: { activeRun?: Run }) {
  if (!activeRun) return null;
  return (
    <div className="space-y-1 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
      <div className="font-semibold">Progress</div>
      <div>Status: {activeRun.status}</div>
      {activeRun.status === 'failed' && activeRun.errorMessage && (
        <div className="text-rose-400">Error: {activeRun.errorMessage}</div>
      )}
      {typeof activeRun.currentNodeIndex === 'number' &&
        typeof activeRun.totalNodes === 'number' && (
          <div>
            Step {Math.min(activeRun.currentNodeIndex + 1, activeRun.totalNodes)} / {activeRun.totalNodes}{' '}
            {activeRun.currentNodeId && `(${activeRun.currentNodeId})`}
          </div>
        )}
      {activeRun.completedAt && (
        <div className="text-slate-400">
          Finished at {new Date(activeRun.completedAt).toLocaleTimeString()}
        </div>
      )}
    </div>
  );
}

function ChatDock({ children }: { children: React.ReactNode }) {
  return (
    <div className="pointer-events-none fixed left-0 right-0 bottom-0 z-50 flex justify-center px-3 pb-5">
      <div className="pointer-events-auto w-full max-w-[980px]">{children}</div>
    </div>
  );
}

function SelectChip({ icon, label }: { icon?: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-gray-100 border border-gray-200 shadow-sm"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function usePopoverAnimation() {
  const [open, setOpen] = React.useState(false);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setVisible(true);
      return;
    }

    if (visible) {
      const timeout = setTimeout(() => {
        setVisible(false);
      }, 150);

      return () => clearTimeout(timeout);
    }
  }, [open, visible]);

  return { open, setOpen, visible };
}

function AspectRatioSelect({
  value,
  onChange,
  options,
}: {
  value: AspectOption;
  onChange: (value: AspectOption) => void;
  options: AspectOption[];
}) {
  const { open, setOpen, visible } = usePopoverAnimation();
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [setOpen]);

  const list = options?.length ? options : ['21:9', '16:9', '9:16', '1:1', '4:5'];

  const handleSelect = (option: AspectOption) => {
    onChange(option);
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-gray-100 border border-gray-200 shadow-sm"
        onClick={() => setOpen(prev => !prev)}
      >
        <AspectBadgeVisual />
        <span>{value}</span>
      </button>

      {visible && (
        <div
          className={`absolute left-0 bottom-full mb-1 z-[9999] w-36 overflow-hidden rounded-xl border border-gray-200 bg-white text-sm shadow-lg transition duration-150 ${
            open ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-1 scale-95 opacity-0'
          }`}
        >
          {list.map(option => (
            <button
              key={option}
              type="button"
              className={`flex w-full items-center justify-between px-3 py-1.5 text-left transition-colors hover:bg-gray-50 ${
                option === value ? 'bg-gray-50 font-semibold' : ''
              }`}
              onClick={() => handleSelect(option)}
            >
              <span>{option}</span>
              {option === value && <span className="text-[11px] text-slate-400">Current</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DurationSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  const { open, setOpen, visible } = usePopoverAnimation();
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [setOpen]);

  const normalized = options.length ? options : ['1', '2', '3', '4', '5', '6', '8', '10'];

  const handleSelect = (option: string) => {
    onChange(option.replace('s', ''));
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-gray-100 border border-gray-200 shadow-sm"
        onClick={() => setOpen(prev => !prev)}
      >
        <Icon.Video className="h-4 w-4 text-slate-500" />
        <span>{value ? `${value}s` : 'Duration'}</span>
      </button>

      {visible && (
        <div
          className={`absolute left-0 bottom-full mb-1 z-[9999] w-36 overflow-hidden rounded-xl border border-gray-200 bg-white text-sm shadow-lg transition duration-150 ${
            open ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-1 scale-95 opacity-0'
          }`}
        >
          {normalized.map(option => (
            <button
              key={option}
              type="button"
              className={`flex w-full items-center justify-between px-3 py-1.5 hover:bg-gray-50 ${
                option === value ? 'bg-gray-50 font-semibold' : ''
              }`}
              onClick={() => handleSelect(option)}
            >
              <span>{option}s</span>
              {option === value && <span className="text-[11px] text-slate-400">Current</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AspectBadgeVisual() {
  return (
    <div className="-ml-1 flex h-4 w-4 items-center justify-center text-slate-500">
      <div className="h-[65%] w-auto min-h-[10%] min-w-[10%] rounded-[1px] outline outline-[1.5px] outline-current" />
    </div>
  );
}

// Primary CTA button for browsing workflows when no workflow is selected
function WorkflowBrowseButton({
  workflows,
  workflowId,
  onWorkflowChange,
}: {
  workflows: any[];
  workflowId: string;
  onWorkflowChange: (id: string) => void;
}) {
  const { open, setOpen, visible } = usePopoverAnimation();
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [setOpen]);

  const handleSelect = (id: string) => {
    onWorkflowChange(id);
    setOpen(false);
  };

  // Get selected workflow's label if one is selected
  const selectedWorkflow = workflowId ? workflows.find(w => w.id === workflowId) : null;
  const buttonLabel = selectedWorkflow?.meta?.label || 'Browse workflows';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="inline-flex h-9 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 shadow-sm"
        onClick={() => setOpen(prev => !prev)}
      >
        <Icon.Layers className="h-4 w-4" />
        <span className="max-w-[180px] truncate">{buttonLabel}</span>
        <svg className="h-3 w-3 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {visible && (
        <div
          className={`absolute left-0 bottom-full mb-2 z-[9999] w-72 rounded-xl border border-gray-200 bg-white shadow-xl transition duration-150 overflow-hidden ${
            open ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-1 scale-95 opacity-0'
          }`}
        >
          <div className="px-3 py-2 border-b border-gray-100">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Select a workflow</p>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {workflows.map((w) => (
              <button
                key={w._id || w.id}
                type="button"
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-gray-50 ${
                  w.id === workflowId ? 'bg-gray-50' : ''
                }`}
                onClick={() => handleSelect(w.id)}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Icon.Layers className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-slate-900 truncate">{w.meta?.label || w.id}</span>
                  {w.meta?.description && (
                    <span className="block text-xs text-slate-500 truncate">{w.meta.description}</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function WorkflowInfoButton({
  workflows,
  workflowId,
  onWorkflowChange,
  title,
}: {
  workflows: any[];
  workflowId: string;
  onWorkflowChange: (id: string) => void;
  title: string;
}) {
  const { open, setOpen, visible } = usePopoverAnimation();
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [setOpen]);

  const handleSelect = (id: string) => {
    onWorkflowChange(id);
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-gray-100 border border-gray-200 shadow-sm max-w-[180px]"
        onClick={() => setOpen(prev => !prev)}
      >
        <Icon.Layers className="h-4 w-4 flex-shrink-0 text-slate-500" />
        <span className="truncate">{title}</span>
        <svg className="h-3 w-3 opacity-40 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {visible && (
        <div
          className={`absolute left-0 bottom-full mb-2 z-[9999] w-72 rounded-xl border border-gray-200 bg-white shadow-xl transition duration-150 overflow-hidden ${
            open ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-1 scale-95 opacity-0'
          }`}
        >
          <div className="px-3 py-2 border-b border-gray-100">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Select a workflow</p>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {workflows.map((w) => (
              <button
                key={w._id || w.id}
                type="button"
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-gray-50 ${
                  w.id === workflowId ? 'bg-gray-50' : ''
                }`}
                onClick={() => handleSelect(w.id)}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 flex-shrink-0">
                  <Icon.Layers className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900 truncate">{w.meta?.label || w.id}</span>
                    {w.id === workflowId && (
                      <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-medium flex-shrink-0">Current</span>
                    )}
                  </div>
                  {w.meta?.description && (
                    <span className="block text-xs text-slate-500 truncate">{w.meta.description}</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
