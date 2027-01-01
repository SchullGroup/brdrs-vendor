import afroNight from "./media/afro-night.jpg";
import beachDrums from "./media/beach-drums.jpg";
import blockParty from "./media/block-party.jpg";
import carnivalRoad from "./media/carnival-road.jpg";
import coconuts from "./media/coconuts.jpg";
// Dark loft, gold living, tree villa and white living are stand-ins cropped from other photos until BRDRS has interiors it owns.
import darkLoft from "./media/dark-loft.jpg";
import goldCarnival from "./media/gold-carnival.jpg";
import goldLiving from "./media/gold-living.jpg";
import grillPlate from "./media/grill-plate.jpg";
import hammock from "./media/hammock.jpg";
import palmPool from "./media/palm-pool.jpg";
import roadDay from "./media/road-day.jpg";
import rooftopBar from "./media/rooftop-bar.jpg";
import skewers from "./media/skewers.jpg";
import supper from "./media/supper.jpg";
import traveller from "./media/traveller.jpg";
import treeVilla from "./media/tree-villa.jpg";
import whiteLiving from "./media/white-living.jpg";

/** The website's sample photos, made smaller. */
export const PICS = {
  afroNight: afroNight.src,
  beachDrums: beachDrums.src,
  blockParty: blockParty.src,
  carnivalRoad: carnivalRoad.src,
  coconuts: coconuts.src,
  darkLoft: darkLoft.src,
  goldCarnival: goldCarnival.src,
  goldLiving: goldLiving.src,
  grillPlate: grillPlate.src,
  hammock: hammock.src,
  palmPool: palmPool.src,
  roadDay: roadDay.src,
  rooftopBar: rooftopBar.src,
  skewers: skewers.src,
  supper: supper.src,
  traveller: traveller.src,
  treeVilla: treeVilla.src,
  whiteLiving: whiteLiving.src,
};
export type Pic = keyof typeof PICS;

/** Saved drafts keep a sample photo by name, because its built address changes between releases. */
export const photoSrc = (src: string) => (src.startsWith("pic:") ? PICS[src.slice(4) as Pic] : src);

async function redraw(file: File, widest: number) {
  const bitmap = await createImageBitmap(file), scale = Math.min(1, widest / bitmap.width), canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ink = canvas.getContext("2d");
  if (ink) { ink.fillStyle = "#fff"; ink.fillRect(0, 0, canvas.width, canvas.height); ink.drawImage(bitmap, 0, 0, canvas.width, canvas.height); }
  return { canvas, width: bitmap.width };
}
/** Shrinks a chosen photo so it can be kept in this browser. */
export async function shrink(file: File): Promise<{ src: string; width: number }> {
  const { canvas, width } = await redraw(file, 900);
  return { src: canvas.toDataURL("image/jpeg", 0.7), width };
}
/** A photo ready to upload. Phones hide where it was taken inside the file; drawing it again leaves that out. */
export async function forUpload(file: File): Promise<{ file: File; width: number }> {
  const { canvas } = await redraw(file, 2400), blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  if (!blob) throw new Error("Couldn’t draw it");
  return { file: new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }), width: canvas.width };
}
