/* Preview only: the browser has no file system of a phone. « Choisir un fichier » gives the carnet of ../carnet.ts. */
import { fichierChoisi } from "../carnet";
export * from "expo-file-system/legacy";
export const readAsStringAsync = () => fichierChoisi();
export const getDocumentAsync = async () => ({ canceled: false, assets: [{ uri: "apercu", name: "carnet-titan-2026-12-28.json", size: 1000 }] });
