import React, { useEffect, useMemo, useState } from 'react';
import { Meteor } from 'meteor/meteor';
import { useSubscribe, useFind } from 'meteor/react-meteor-data';
import {
  Providers,
  ProviderConfig,
  ProviderModelConfig,
} from '/imports/api/collections/Providers';

type ProviderMap = Record<string, ProviderConfig>;

function toList(value?: string[] | null): string {
  return (value || []).join(', ');
}

function parseList(value: string): string[] {
  return value
    .split(',')
    .map(v => v.trim())
    .filter(Boolean);
}

export const ProviderAdmin: React.FC = () => {
  const ready = useSubscribe('providers.adminAll');
  const providers = useFind(
    () => Providers.find({}, { sort: { provider: 1 } }),
    []
  ) as ProviderConfig[];

  const [localConfigs, setLocalConfigs] = useState<ProviderMap>({});
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [syncingProvider, setSyncingProvider] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    // Sync local state whenever backend data changes
    if (providers.length) {
      setLocalConfigs(prev => {
        const next: ProviderMap = { ...prev };
        providers.forEach(p => {
          next[p.provider] = next[p.provider] || { ...p };
        });
        return next;
      });
    }
  }, [providers]);

  const hasProviders = ready && providers.length > 0;

  const onChangeProvider = (
    providerId: string,
    field: keyof ProviderConfig,
    value: any
  ) => {
    setLocalConfigs(prev => ({
      ...prev,
      [providerId]: {
        ...(prev[providerId] || {}),
        ...providers.find(p => p.provider === providerId),
        [field]: value,
      },
    }));
  };

  const onChangeModel = (
    providerId: string,
    modelId: string,
    field: keyof ProviderModelConfig,
    value: any
  ) => {
    const current = localConfigs[providerId] || providers.find(p => p.provider === providerId);
    if (!current) return;

    const updatedModels = (current.models || []).map(m =>
      m.id === modelId ? { ...m, [field]: value } : m
    );

    setLocalConfigs(prev => ({
      ...prev,
      [providerId]: {
        ...current,
        models: updatedModels,
      },
    }));
  };

  const saveProvider = (providerId: string) => {
    const config = localConfigs[providerId] || providers.find(p => p.provider === providerId);
    if (!config) return;

    setSavingProvider(providerId);
    setError(null);
    setSuccess(null);

    Meteor.call('providers.upsert', config, (err: any) => {
      setSavingProvider(null);
      if (err) {
        setError(err.message || 'Failed to save provider');
        return;
      }
      setSuccess(`${providerId} saved`);
    });
  };

  const syncModels = (providerId: string) => {
    setSyncingProvider(providerId);
    setError(null);
    setSuccess(null);

    Meteor.call('providers.syncModels', providerId, (err: any, result: any) => {
      setSyncingProvider(null);
      if (err) {
        setError(err.message || 'Failed to sync models');
        return;
      }
      setSuccess(`${providerId} models synced (${result.modelCount} models)`);
    });
  };

  const content = useMemo(() => {
    if (!ready) return <div>Loading providers…</div>;
    if (!hasProviders) {
      return (
        <div className="text-sm text-slate-400">
          No providers found or you are not authorized.
        </div>
      );
    }

    return providers.map(p => {
      const cfg = localConfigs[p.provider] || p;
      return (
        <div
          key={p._id || p.provider}
          className="rounded-lg border border-slate-800 bg-slate-900 p-4 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">{cfg.label || cfg.provider}</div>
              <div className="text-xs text-slate-400">{cfg.provider}</div>
            </div>
            <label className="text-xs flex items-center gap-2">
              <input
                type="checkbox"
                checked={cfg.enabled !== false}
                onChange={e => onChangeProvider(cfg.provider, 'enabled', e.target.checked)}
              />
              Enabled
            </label>
          </div>

          <div className="grid md:grid-cols-2 gap-3 text-sm">
            <label className="space-y-1">
              <div className="text-xs text-slate-400">Label</div>
              <input
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2"
                value={cfg.label || ''}
                onChange={e => onChangeProvider(cfg.provider, 'label', e.target.value)}
              />
            </label>
            <label className="space-y-1">
              <div className="text-xs text-slate-400">Base URL</div>
              <input
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2"
                value={cfg.baseUrl || ''}
                onChange={e => onChangeProvider(cfg.provider, 'baseUrl', e.target.value)}
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <div className="text-xs text-slate-400">API Key</div>
              <input
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2"
                type="password"
                value={cfg.apiKey || ''}
                onChange={e => onChangeProvider(cfg.provider, 'apiKey', e.target.value)}
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold">Models</div>
            <div className="space-y-3">
              {(cfg.models || []).map(model => (
                <div
                  key={model.id}
                  className="rounded border border-slate-800 p-3 bg-slate-950 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-medium">{model.label || model.id}</div>
                    <label className="text-xs flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={model.enabled !== false}
                        onChange={e =>
                          onChangeModel(cfg.provider, model.id, 'enabled', e.target.checked)
                        }
                      />
                      Enabled
                    </label>
                  </div>

                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <div className="text-slate-400">Label</div>
                      <input
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5"
                        value={model.label || ''}
                        onChange={e =>
                          onChangeModel(cfg.provider, model.id, 'label', e.target.value)
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="text-slate-400">Default aspect ratio</div>
                      <input
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5"
                        value={model.defaultAspectRatio || ''}
                        onChange={e =>
                          onChangeModel(
                            cfg.provider,
                            model.id,
                            'defaultAspectRatio',
                            e.target.value
                          )
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="text-slate-400">Default resolution</div>
                      <input
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5"
                        value={model.defaultResolution || ''}
                        onChange={e =>
                          onChangeModel(
                            cfg.provider,
                            model.id,
                            'defaultResolution',
                            e.target.value
                          )
                        }
                      />
                    </label>
                    <label className="space-y-1">
                      <div className="text-slate-400">Default duration (s)</div>
                      <input
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5"
                        type="number"
                        value={model.defaultDurationSeconds ?? ''}
                        onChange={e =>
                          onChangeModel(
                            cfg.provider,
                            model.id,
                            'defaultDurationSeconds',
                            Number(e.target.value)
                          )
                        }
                      />
                    </label>
                    <label className="space-y-1 md:col-span-2">
                      <div className="text-slate-400">Aspect ratios (comma separated)</div>
                      <input
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5"
                        value={toList(model.aspectRatios)}
                        onChange={e =>
                          onChangeModel(
                            cfg.provider,
                            model.id,
                            'aspectRatios',
                            parseList(e.target.value)
                          )
                        }
                      />
                    </label>
                    <label className="space-y-1 md:col-span-2">
                      <div className="text-slate-400">Resolutions (comma separated)</div>
                      <input
                        className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1.5"
                        value={toList(model.resolutions)}
                        onChange={e =>
                          onChangeModel(
                            cfg.provider,
                            model.id,
                            'resolutions',
                            parseList(e.target.value)
                          )
                        }
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              className="px-4 py-2 rounded bg-sky-500 text-sm font-semibold disabled:opacity-50"
              onClick={() => saveProvider(cfg.provider)}
              disabled={savingProvider === cfg.provider}
            >
              {savingProvider === cfg.provider ? 'Saving…' : 'Save changes'}
            </button>
            <button
              className="px-4 py-2 rounded bg-purple-500 text-sm font-semibold disabled:opacity-50"
              onClick={() => syncModels(cfg.provider)}
              disabled={syncingProvider === cfg.provider}
              title="Refresh models from code defaults"
            >
              {syncingProvider === cfg.provider ? 'Syncing…' : 'Sync models'}
            </button>
            {success && <span className="text-xs text-emerald-400">{success}</span>}
            {error && <span className="text-xs text-rose-400">{error}</span>}
          </div>
        </div>
      );
    });
  }, [ready, hasProviders, providers, localConfigs, savingProvider, syncingProvider, error, success]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Provider Admin</h2>
        <p className="text-sm text-slate-400">
          Configure provider credentials, endpoints, and model defaults.
        </p>
      </div>
      {content}
    </div>
  );
};

