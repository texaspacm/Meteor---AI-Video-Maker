import { realEstateImageToVideo } from './realEstateImageToVideo';
import { realEstateImageToVideoRunway } from './realEstateImageToVideoRunway';
import { imageToAngles } from './imageToAngles';
import { closetStageAndAnimate } from './closetStageAndAnimate';
import { smartRealEstateVideo } from './smartRealEstateVideo';
import { geminiRealEstateVideo } from './geminiRealEstateVideo';
import { fillTheCloset } from './fillTheCloset';

export const workflowsById: Record<string, any> = {
  [realEstateImageToVideo.id]: realEstateImageToVideo,
  [realEstateImageToVideoRunway.id]: realEstateImageToVideoRunway,
  [imageToAngles.id]: imageToAngles,
  [closetStageAndAnimate.id]: closetStageAndAnimate,
  [smartRealEstateVideo.id]: smartRealEstateVideo,
  [geminiRealEstateVideo.id]: geminiRealEstateVideo,
  [fillTheCloset.id]: fillTheCloset,
};
