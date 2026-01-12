import { realEstateImageToVideo } from './realEstateImageToVideo';
import { realEstateImageToVideoRunway } from './realEstateImageToVideoRunway';
import { realEstateImageToVideoRunwayGen4 } from './realEstateImageToVideoRunwayGen4';
import { imageToAngles } from './imageToAngles';
import { closetStageAndAnimate } from './closetStageAndAnimate';
import { smartRealEstateVideo } from './smartRealEstateVideo';
import { geminiRealEstateVideo } from './geminiRealEstateVideo';
import { fillTheCloset } from './fillTheCloset';
import { geminiImageEdit } from './geminiImageEdit';

export const workflowsById: Record<string, any> = {
  [realEstateImageToVideo.id]: realEstateImageToVideo,
  [realEstateImageToVideoRunway.id]: realEstateImageToVideoRunway,
  [realEstateImageToVideoRunwayGen4.id]: realEstateImageToVideoRunwayGen4,
  [imageToAngles.id]: imageToAngles,
  [closetStageAndAnimate.id]: closetStageAndAnimate,
  [smartRealEstateVideo.id]: smartRealEstateVideo,
  [geminiRealEstateVideo.id]: geminiRealEstateVideo,
  [fillTheCloset.id]: fillTheCloset,
  [geminiImageEdit.id]: geminiImageEdit,
};
