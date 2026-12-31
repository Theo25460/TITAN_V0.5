import { Platform } from "react-native";
import { IOS_BILLING_BUILD } from "./appleBilling";
import { BILLING_BUILD } from "./playBilling";

/** Un iPhone qui ne vend rien ne propose pas l'offre ; un accès déjà actif garde ce qu'il ouvre (D6). */
export const offreVisible = (plus: boolean) => plus || Platform.OS !== "ios" || IOS_BILLING_BUILD;
/** Cette version vend-elle TITAN+ ? Une publicité pour une offre qu'on ne peut pas prendre ici ne se montre pas. */
export const offreVendue = Platform.OS === "ios" ? IOS_BILLING_BUILD : BILLING_BUILD;
