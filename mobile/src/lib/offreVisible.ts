import { Platform } from "react-native";
import { IOS_BILLING_BUILD } from "./appleBilling";

/** Un iPhone qui ne vend rien ne propose pas l'offre ; un accès déjà actif garde ce qu'il ouvre (D6). */
export const offreVisible = (plus: boolean) => plus || Platform.OS !== "ios" || IOS_BILLING_BUILD;
