import React, { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import { Area } from 'react-easy-crop/types';

interface Props {
  aspectRatio: number;
  onImageReady: (file: File, previewUrl: string) => void;
}

export const ImageCropUploader: React.FC<Props> = ({ aspectRatio, onImageReady }) => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImageSrc(url);
  };

  const onCropComplete = useCallback((_area: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const finalize = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    const img = await loadImage(imageSrc);
    const canvas = document.createElement('canvas');
    canvas.width = croppedAreaPixels.width;
    canvas.height = croppedAreaPixels.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(
      img,
      croppedAreaPixels.x,
      croppedAreaPixels.y,
      croppedAreaPixels.width,
      croppedAreaPixels.height,
      0,
      0,
      croppedAreaPixels.width,
      croppedAreaPixels.height
    );

    const blob: Blob = await new Promise(resolve =>
      canvas.toBlob(b => resolve(b as Blob), 'image/jpeg', 0.9)
    );
    const file = new File([blob], 'cropped.jpg', { type: 'image/jpeg' });
    const previewUrl = URL.createObjectURL(file);
    onImageReady(file, previewUrl);
  };

  return (
    <div className="space-y-3">
      <input type="file" accept="image/*" onChange={onFileChange} />
      {imageSrc && (
        <>
          <div className="relative w-full h-80 bg-black rounded-xl overflow-hidden">
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              aspect={aspectRatio}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </div>
          <button className="px-3 py-1 border rounded-xl text-sm" onClick={finalize}>
            Use Cropped Image
          </button>
        </>
      )}
    </div>
  );
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}
