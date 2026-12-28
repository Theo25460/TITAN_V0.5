/* F24's place in the end of a session. The result screen hands this moment to the conductor (core/web/grande-scene.js) with the beacon and the
   character: one big scene at most, the rest one line each. Null while the flag is closed, and nothing changes. A small change has its line and no
   `Scene`: it never takes the big one. The website asks the same thing of `titanHameau()` (js/app/moment.js). */
export { useMomentHameau, type MomentHameau } from "../screens/hameau/moment";
