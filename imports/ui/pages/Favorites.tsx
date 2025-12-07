import React from 'react';
import { Mongo } from 'meteor/mongo';
import { useSubscribe, useFind } from 'meteor/react-meteor-data';
import { Outputs, GenerationOutput } from '/imports/api/collections/Outputs';
import { OutputCard } from '../components/OutputCard';

export const Favorites: React.FC = () => {
  const sub = useSubscribe('outputs.favorites');
  const outputs = useFind(
    () =>
      Outputs.find(
        { likedAt: { $exists: true, $ne: null }, deletedAt: { $exists: false } },
        { sort: { createdAt: -1 } }
      ) as Mongo.Cursor<GenerationOutput>,
    []
  );

  if (!sub().ready()) {
    return <div>Loading favorites…</div>;
  }

  if (!outputs.length) {
    return <div className="text-sm text-slate-400">No favorites yet.</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {outputs.map(o => (
        <OutputCard key={o._id} output={o} />
      ))}
    </div>
  );
};
