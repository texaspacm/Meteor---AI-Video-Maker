import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Meteor } from 'meteor/meteor';
import algoliasearch from 'algoliasearch/lite';
import {
  InstantSearch,
  useHits,
  useSearchBox,
  Configure,
} from 'react-instantsearch';
import Cropper from 'react-easy-crop';

// Note: Using algoliasearch v4 for Meteor compatibility (v5 has Vercel dependencies)

// -------------------------------- Types ------------------------------------

export type RatioLabel = `${number}:${number}` | '4:5' | '1:1' | '9:16' | '16:9';

export interface AlgoliaHit {
  objectID: string;
  accountId?: string;
  accountName?: string;
  address?: string;
  assetSource: string;
  assetType?: string;
  city?: string;
  divisionName?: string;
  filename?: string;
  groupName?: string;
  mimeType?: string;
  state?: string;
  status?: string;
  _tags?: string[];
  customTags?: string[];
  tagPrimary?: string;
  alt?: string;
  predictions?: Array<{ value: number; name: string }>;
}

export interface PhotoSelectorResult {
  sourceUrl: string;
  croppedUrl: string | null;
  thumbUrl: string | null;
  hit: AlgoliaHit;
}

interface PhotoSelectorModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (result: PhotoSelectorResult) => void;
  aspectRatio?: RatioLabel;
  cdnBase?: string;
  cropWidth?: number;
  thumbnailWidth?: number;
}

// -------------------------------- Constants --------------------------------

const RECENT_KEY = 'dam_recent_photos';
const MAX_RECENT = 10;

// -------------------------------- Utils ------------------------------------

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

function parseAspect(r: RatioLabel): number {
  if (r === '1:1') return 1;
  if (r === '4:5') return 4 / 5;
  if (r === '9:16') return 9 / 16;
  if (r === '16:9') return 16 / 9;
  const [w, h] = String(r).split(':').map((x) => Number(x));
  const val = Number(w) / Number(h);
  return Number.isFinite(val) && val > 0 ? val : 16 / 9;
}

function extractUuidFromAssetSource(assetSource: string): string | null {
  // assetSource format: "https://cdn.lineups.io/UUID/"
  if (!assetSource) return null;
  const parts = assetSource.split('/').filter(Boolean);
  const uuid = parts[parts.length - 1];
  // UUID pattern: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
  if (/^[a-f0-9-]{32,}$/i.test(uuid)) {
    return uuid;
  }
  return null;
}

function getThumbnailUrl(hit: AlgoliaHit, size = 320): string {
  const uuid = extractUuidFromAssetSource(hit.assetSource);
  if (uuid) {
    return `https://cdn.lineups.io/${uuid}/-/resize/${size}x/-/format/png/`;
  }
  // Fallback to assetSource with filename
  return hit.assetSource + (hit.filename || '');
}

function getFullSizeUrl(hit: AlgoliaHit): string {
  const uuid = extractUuidFromAssetSource(hit.assetSource);
  if (uuid) {
    return `https://cdn.lineups.io/${uuid}/`;
  }
  return hit.assetSource + (hit.filename || '');
}

// The preview image width used in the cropper
const PREVIEW_WIDTH = 1600;

function buildCroppedUrl(
  uuid: string,
  areaPx: { x: number; y: number; width: number; height: number },
  natural: { width: number; height: number },
  widthPx: number,
  cdnBase = 'https://cdn.lineups.io/'
): string {
  let { x, y, width: w, height: h } = areaPx;
  x = Math.max(0, Math.round(x));
  y = Math.max(0, Math.round(y));
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  w = Math.min(w, Math.max(1, natural.width));
  h = Math.min(h, Math.max(1, natural.height));
  x = clamp(x, 0, Math.max(0, natural.width - 1));
  y = clamp(y, 0, Math.max(0, natural.height - 1));
  if (x + w > natural.width) w = Math.max(1, natural.width - x);
  if (y + h > natural.height) h = Math.max(1, natural.height - y);

  // Important: We first resize to PREVIEW_WIDTH to match the cropper preview,
  // then apply crop coordinates (which are from the resized preview),
  // then resize to final output width
  const chain = `-/autorotate/yes/-/resize/${PREVIEW_WIDTH}x/-/crop/${w}x${h}/${x},${y}/-/resize/${widthPx}x/-/format/auto/-/quality/smart/`;
  return `${cdnBase}${uuid}/${chain}`;
}

// -------------------------------- localStorage -----------------------------

function getRecentPhotos(): AlgoliaHit[] {
  try {
    const stored = localStorage.getItem(RECENT_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function addToRecent(hit: AlgoliaHit): void {
  try {
    const recent = getRecentPhotos();
    const filtered = recent.filter((r) => r.objectID !== hit.objectID);
    const updated = [hit, ...filtered].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to save recent photo:', e);
  }
}

// -------------------------------- Icons ------------------------------------

const SearchIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <circle cx="11" cy="11" r="7" strokeWidth="2" />
    <line x1="16.65" y1="16.65" x2="21" y2="21" strokeWidth="2" />
  </svg>
);

const CloseIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path d="M18 6L6 18M6 6l12 12" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const ClockIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <circle cx="12" cy="12" r="9" strokeWidth="2" />
    <path d="M12 6v6l4 2" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const ArrowLeftIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path d="M19 12H5M12 19l-7-7 7-7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CheckIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
    <path d="M20 6L9 17l-5-5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// -------------------------------- Photo Card -------------------------------

interface PhotoCardProps {
  hit: AlgoliaHit;
  onClick: () => void;
  size?: 'small' | 'medium';
  isSelected?: boolean;
}

function PhotoCard({ hit, onClick, size = 'medium', isSelected = false }: PhotoCardProps) {
  const [loaded, setLoaded] = useState(false);
  const thumbSize = size === 'small' ? 160 : 320;
  const thumbUrl = getThumbnailUrl(hit, thumbSize);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        group relative overflow-hidden rounded-lg bg-gray-100 transition-all duration-200
        hover:ring-2 hover:ring-indigo-400 hover:ring-offset-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2
        ${size === 'small' ? 'h-20 w-20 flex-shrink-0' : 'aspect-square w-full'}
        ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2' : ''}
      `}
    >
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-gray-200 to-gray-300" />
      )}
      <img
        src={thumbUrl}
        alt={hit.alt || hit.tagPrimary || 'Photo'}
        className={`h-full w-full object-cover transition-all duration-300 group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
      <div className="absolute bottom-0 left-0 right-0 p-2 opacity-0 transition-opacity group-hover:opacity-100">
        <p className="truncate text-xs font-medium text-white drop-shadow-lg">
          {hit.tagPrimary || hit.groupName || 'Untitled'}
        </p>
      </div>
      {isSelected && (
        <div className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500 text-white">
          <CheckIcon className="h-4 w-4" />
        </div>
      )}
    </button>
  );
}

// -------------------------------- Hits Grid --------------------------------

interface HitsGridProps {
  onSelect: (hit: AlgoliaHit) => void;
  selectedHit?: AlgoliaHit | null;
  singleColumn?: boolean;
}

function HitsGrid({ onSelect, selectedHit, singleColumn = false }: HitsGridProps) {
  const { hits } = useHits<AlgoliaHit>();

  if (hits.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-500">
        <SearchIcon className="mb-3 h-12 w-12 opacity-40" />
        <p className="text-sm">No photos found</p>
        <p className="mt-1 text-xs text-gray-400">Try adjusting your search</p>
      </div>
    );
  }

  return (
    <div
      className={`grid gap-3 ${
        singleColumn
          ? 'grid-cols-1'
          : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
      }`}
    >
      {hits.map((hit) => (
        <PhotoCard
          key={hit.objectID}
          hit={hit}
          onClick={() => onSelect(hit)}
          size={singleColumn ? 'small' : 'medium'}
          isSelected={selectedHit?.objectID === hit.objectID}
        />
      ))}
    </div>
  );
}

// -------------------------------- Custom SearchBox -------------------------

function CustomSearchBox() {
  const { query, refine } = useSearchBox();

  return (
    <div className="relative">
      <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
      <input
        type="search"
        value={query}
        onChange={(e) => refine(e.target.value)}
        placeholder="Search photos by tag, location, property..."
        className="h-12 w-full rounded-xl border border-gray-200 bg-white pl-12 pr-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
      />
    </div>
  );
}

// -------------------------------- Recent Photos ----------------------------

interface RecentPhotosRowProps {
  recentPhotos: AlgoliaHit[];
  onSelect: (hit: AlgoliaHit) => void;
}

function RecentPhotosRow({ recentPhotos, onSelect }: RecentPhotosRowProps) {
  if (recentPhotos.length === 0) return null;

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-600">
        <ClockIcon className="h-4 w-4" />
        Recent
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent">
        {recentPhotos.map((hit) => (
          <PhotoCard
            key={hit.objectID}
            hit={hit}
            onClick={() => onSelect(hit)}
            size="small"
          />
        ))}
      </div>
    </div>
  );
}

// -------------------------------- Cropper Panel ----------------------------

interface CropperPanelProps {
  hit: AlgoliaHit;
  aspectRatio: number;
  cdnBase: string;
  cropWidth: number;
  thumbnailWidth: number;
  onApply: (result: { croppedUrl: string; thumbUrl: string }) => void;
  onBack: () => void;
}

function CropperPanel({
  hit,
  aspectRatio,
  cdnBase,
  cropWidth,
  thumbnailWidth,
  onApply,
  onBack,
}: CropperPanelProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaPx, setAreaPx] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);

  const imageUrl = useMemo(() => {
    // Use a medium-res version for cropping - must match PREVIEW_WIDTH used in buildCroppedUrl
    const uuid = extractUuidFromAssetSource(hit.assetSource);
    if (uuid) {
      return `https://cdn.lineups.io/${uuid}/-/resize/${PREVIEW_WIDTH}x/-/format/auto/`;
    }
    return hit.assetSource + (hit.filename || '');
  }, [hit]);

  const onCropComplete = useCallback(
    (_: any, croppedAreaPixels: { x: number; y: number; width: number; height: number }) => {
      setAreaPx(croppedAreaPixels);
    },
    []
  );

  const onMediaLoaded = useCallback(
    (mediaSize: { naturalWidth: number; naturalHeight: number }) => {
      setNatural({ width: mediaSize.naturalWidth, height: mediaSize.naturalHeight });
      setImageLoaded(true);
    },
    []
  );

  const handleApply = useCallback(() => {
    if (!areaPx || !natural) return;

    const uuid = extractUuidFromAssetSource(hit.assetSource);
    if (!uuid) return;

    const croppedUrl = buildCroppedUrl(uuid, areaPx, natural, cropWidth, cdnBase);
    const thumbUrl = buildCroppedUrl(uuid, areaPx, natural, thumbnailWidth, cdnBase);

    onApply({ croppedUrl, thumbUrl });
  }, [areaPx, natural, hit, cropWidth, thumbnailWidth, cdnBase, onApply]);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back to search
        </button>
        <button
          type="button"
          onClick={handleApply}
          disabled={!imageLoaded}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckIcon className="h-4 w-4" />
          Apply Crop
        </button>
      </div>

      {/* Cropper */}
      <div className="relative flex-1 bg-gray-900">
        {!imageLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white border-t-transparent" />
          </div>
        )}
        <Cropper
          image={imageUrl}
          crop={crop}
          zoom={zoom}
          aspect={aspectRatio}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={onCropComplete}
          onMediaLoaded={onMediaLoaded}
          objectFit="contain"
        />
      </div>

      {/* Zoom slider */}
      <div className="flex items-center gap-4 border-t border-gray-200 bg-white px-4 py-3">
        <span className="text-xs font-medium text-gray-500">Zoom</span>
        <input
          type="range"
          min={1}
          max={3}
          step={0.1}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-gray-200 accent-indigo-600"
        />
        <span className="w-8 text-right text-xs text-gray-500">{zoom.toFixed(1)}×</span>
      </div>
    </div>
  );
}

// -------------------------------- Main Modal -------------------------------

export default function PhotoSelectorModal({
  open,
  onClose,
  onSelect,
  aspectRatio = '16:9',
  cdnBase = 'https://cdn.lineups.io/',
  cropWidth = 1280,
  thumbnailWidth = 320,
}: PhotoSelectorModalProps) {
  const [selectedHit, setSelectedHit] = useState<AlgoliaHit | null>(null);
  const [recentPhotos, setRecentPhotos] = useState<AlgoliaHit[]>([]);

  // Load recent photos on mount
  useEffect(() => {
    if (open) {
      setRecentPhotos(getRecentPhotos());
      setSelectedHit(null);
    }
  }, [open]);

  // Get Algolia config from Meteor settings
  const algoliaConfig = useMemo(() => {
    const settings = Meteor.settings?.public?.algolia;
    return {
      appId: settings?.appId || 'BA1HDCT262',
      searchKey: settings?.searchKey || '',
      indexName: settings?.indexName || 'staging_DAM',
    };
  }, []);

  const searchClient = useMemo(() => {
    if (!algoliaConfig.searchKey) {
      console.warn('Algolia search key not configured in settings.json');
      return null;
    }
    return algoliasearch(algoliaConfig.appId, algoliaConfig.searchKey);
  }, [algoliaConfig]);

  const aspectNumeric = useMemo(() => parseAspect(aspectRatio), [aspectRatio]);

  const handlePhotoSelect = useCallback((hit: AlgoliaHit) => {
    setSelectedHit(hit);
    addToRecent(hit);
    setRecentPhotos(getRecentPhotos());
  }, []);

  const handleCropApply = useCallback(
    (result: { croppedUrl: string; thumbUrl: string }) => {
      if (!selectedHit) return;

      const fullResult: PhotoSelectorResult = {
        sourceUrl: getFullSizeUrl(selectedHit),
        croppedUrl: result.croppedUrl,
        thumbUrl: result.thumbUrl,
        hit: selectedHit,
      };

      onSelect(fullResult);
      onClose();
    },
    [selectedHit, onSelect, onClose]
  );

  const handleBack = useCallback(() => {
    setSelectedHit(null);
  }, []);

  if (!open) return null;

  if (!searchClient) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="rounded-xl bg-white p-8 text-center shadow-2xl">
          <p className="text-lg font-medium text-gray-900">Configuration Error</p>
          <p className="mt-2 text-sm text-gray-600">
            Algolia search key not configured. Please add it to settings.json
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-4 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div
        className="relative flex h-[90vh] w-full max-w-6xl overflow-hidden rounded-2xl bg-white shadow-2xl"
        style={{
          display: 'grid',
          gridTemplateColumns: selectedHit ? '340px 1fr' : '1fr',
          transition: 'grid-template-columns 300ms ease-out',
        }}
      >
        {/* Left Panel - Search Results */}
        <div
          className={`flex flex-col overflow-hidden border-r border-gray-100 ${
            selectedHit ? 'bg-gray-50' : 'bg-white'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
            <h2 className="text-lg font-semibold text-gray-900">
              {selectedHit ? 'Photos' : 'Select a Photo'}
            </h2>
            {!selectedHit && (
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                aria-label="Close"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Search Content */}
          <div className="flex-1 overflow-y-auto p-4">
            <InstantSearch searchClient={searchClient} indexName={algoliaConfig.indexName}>
              <Configure 
                hitsPerPage={selectedHit ? 20 : 40} 
                filters="assetType:Photo"
              />

              {!selectedHit && (
                <RecentPhotosRow recentPhotos={recentPhotos} onSelect={handlePhotoSelect} />
              )}

              <div className="mb-4">
                <CustomSearchBox />
              </div>

              <HitsGrid
                onSelect={handlePhotoSelect}
                selectedHit={selectedHit}
                singleColumn={!!selectedHit}
              />
            </InstantSearch>
          </div>
        </div>

        {/* Right Panel - Cropper (only when photo selected) */}
        {selectedHit && (
          <div className="flex flex-col overflow-hidden bg-white">
            <CropperPanel
              hit={selectedHit}
              aspectRatio={aspectNumeric}
              cdnBase={cdnBase}
              cropWidth={cropWidth}
              thumbnailWidth={thumbnailWidth}
              onApply={handleCropApply}
              onBack={handleBack}
            />
          </div>
        )}

        {/* Close button when in cropper mode */}
        {selectedHit && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}

