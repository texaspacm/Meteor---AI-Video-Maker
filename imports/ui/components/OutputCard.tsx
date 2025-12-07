import React, { useState } from 'react';
import { Meteor } from 'meteor/meteor';
import type { GenerationOutput } from '/imports/api/collections/Outputs';

export const OutputCard: React.FC<{ output: GenerationOutput }> = ({ output }) => {
  const [liked, setLiked] = useState(!!output.likedAt);

  const toggleHeart = () => {
    const method = liked ? 'outputs.unheart' : 'outputs.heart';
    Meteor.call(method, output._id);
    setLiked(!liked);
  };

  const deleteOutput = () => {
    Meteor.call('outputs.delete', output._id);
  };

  return (
    <div className="border border-slate-800 rounded-2xl p-3 space-y-2">
      {output.kind === 'image' ? (
        <img src={output.url} className="w-full rounded-xl" />
      ) : (
        <video src={output.url} className="w-full rounded-xl" controls />
      )}
      <div className="flex items-center justify-between text-sm">
        <button onClick={toggleHeart}>{liked ? '💖 Liked' : '🤍 Like'}</button>
        <button onClick={deleteOutput} className="text-red-400">
          Delete
        </button>
      </div>
    </div>
  );
};
