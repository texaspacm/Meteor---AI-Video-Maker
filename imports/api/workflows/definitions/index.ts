import { realEstateImageToVideo } from './realEstateImageToVideo';
import { imageToAngles } from './imageToAngles';
import { closetStageAndAnimate } from './closetStageAndAnimate';

export const workflowsById: Record<string, any> = {
  [realEstateImageToVideo.id]: realEstateImageToVideo,
  [imageToAngles.id]: imageToAngles,
  [closetStageAndAnimate.id]: closetStageAndAnimate,
};
